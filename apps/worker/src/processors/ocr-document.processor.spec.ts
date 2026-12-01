import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { DocumentStatus, DocumentType } from '@certischolar/shared';
import {
  processOcrDocumentJob,
  setReadyForClassificationQueue,
} from './ocr-document.processor.js';
import { DocumentModel } from '../models/document.model.js';
import { OcrResultModel } from '../models/ocr-result.model.js';
import { AuditEntryModel } from '../models/audit-entry.model.js';
import * as storageService from '../services/storage.service.js';

describe('processOcrDocumentJob', () => {
  const mockStorage = {
    get: vi.fn(),
    upload: vi.fn(),
    delete: vi.fn(),
    exists: vi.fn(),
    move: vi.fn(),
    getSignedUrl: vi.fn(),
  };

  const mockClassificationQueue = {
    add: vi.fn(),
    close: vi.fn(),
  };

  const sampleOcrResponse = {
    success: true,
    document_id: '507f1f77bcf86cd799439020',
    provider: 'tesseract-pdf',
    execution_time_ms: 120,
    total_pages: 1,
    full_text: 'STATE BOARD OF EDUCATION\nROLL: 1092\nMARKS: 95',
    average_confidence: 0.95,
    pages: [
      {
        page_number: 1,
        width: 612,
        height: 792,
        text: 'STATE BOARD OF EDUCATION\nROLL: 1092\nMARKS: 95',
        lines: [
          {
            text: 'STATE BOARD OF EDUCATION',
            confidence: 0.95,
            bbox: { x: 0.1, y: 0.1, width: 0.8, height: 0.05 },
            words: [
              {
                text: 'STATE',
                confidence: 0.95,
                bbox: { x: 0.1, y: 0.1, width: 0.2, height: 0.05 },
              },
            ],
          },
        ],
      },
    ],
    metadata: { format: 'pdf' },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    setReadyForClassificationQueue(mockClassificationQueue as any);
    vi.spyOn(storageService, 'getStorageProvider').mockReturnValue(mockStorage as any);
    vi.spyOn(AuditEntryModel, 'create').mockResolvedValue({} as any);
  });

  afterEach(() => {
    setReadyForClassificationQueue(null);
    vi.restoreAllMocks();
  });

  it('should skip OCR processing if document is already in OCR_COMPLETE (idempotent)', async () => {
    const validId = '507f1f77bcf86cd799439020';
    const mockDoc = {
      _id: validId,
      publicId: 'doc_ocr_idemp',
      status: DocumentStatus.OCR_COMPLETE,
      save: vi.fn(),
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDoc as any);
    vi.spyOn(DocumentModel, 'findOne').mockResolvedValue(mockDoc as any);

    const job = {
      id: 'ocr-job-1',
      attemptsMade: 0,
      data: {
        documentId: validId,
        storageKey: 'documents/sample.pdf',
        requestedType: DocumentType.MARKSHEET,
        mimeType: 'application/pdf',
        checksum: 'hash123',
        originalFilename: 'sample.pdf',
        uploadedBy: 'user_1',
        uploadedAt: new Date().toISOString(),
      },
    } as any;

    const result = await processOcrDocumentJob(job);

    expect(result.skipped).toBe(true);
    expect(result.status).toBe(DocumentStatus.OCR_COMPLETE);
    expect(mockStorage.get).not.toHaveBeenCalled();
  });

  it('should successfully process document, persist OcrResult, update status to OCR_COMPLETE, and publish M2-to-M3 message', async () => {
    const validId = '507f1f77bcf86cd799439021';
    const mockDoc = {
      _id: validId,
      publicId: 'doc_ocr_clean',
      status: DocumentStatus.READY_FOR_OCR,
      documentType: DocumentType.MARKSHEET,
      mimeType: 'application/pdf',
      originalFilename: 'marksheet.pdf',
      processingHistory: [] as any[],
      save: vi.fn().mockResolvedValue(true),
    };

    const mockOcrResult = {
      _id: '507f1f77bcf86cd799439099',
      documentId: validId,
      publicDocumentId: 'doc_ocr_clean',
      full_text: sampleOcrResponse.full_text,
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDoc as any);
    mockStorage.get.mockResolvedValue(Buffer.from('PDF content stream'));
    vi.spyOn(OcrResultModel, 'findOneAndUpdate').mockResolvedValue(mockOcrResult as any);

    // Mock global fetch for Python OCR service
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue(sampleOcrResponse),
    });
    global.fetch = mockFetch;

    const job = {
      id: 'ocr-job-success',
      attemptsMade: 0,
      data: {
        documentId: validId,
        storageKey: 'documents/clean_marksheet.pdf',
        requestedType: DocumentType.MARKSHEET,
        mimeType: 'application/pdf',
        checksum: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        originalFilename: 'marksheet.pdf',
        uploadedBy: 'user_456',
        uploadedAt: new Date().toISOString(),
        correlationId: 'corr-ocr-clean',
      },
    } as any;

    const result = await processOcrDocumentJob(job);

    expect(result.success).toBe(true);
    expect(result.status).toBe(DocumentStatus.OCR_COMPLETE);
    expect(mockStorage.get).toHaveBeenCalledWith('documents/clean_marksheet.pdf');
    expect(mockFetch).toHaveBeenCalled();
    expect(OcrResultModel.findOneAndUpdate).toHaveBeenCalled();
    expect(mockDoc.status).toBe(DocumentStatus.OCR_COMPLETE);
    expect(mockDoc.save).toHaveBeenCalled();
    expect(mockClassificationQueue.add).toHaveBeenCalledWith(
      'ready-for-classification',
      expect.objectContaining({
        version: '1.0',
        documentId: validId,
        ocrResultId: '507f1f77bcf86cd799439099',
        pageCount: 1,
      }),
      expect.any(Object)
    );
  });

  it('should mark OCR_FAILED, record audit, and re-throw on final failure', async () => {
    const validId = '507f1f77bcf86cd799439022';
    const mockDoc = {
      _id: validId,
      publicId: 'doc_ocr_fail',
      status: DocumentStatus.READY_FOR_OCR,
      documentType: DocumentType.MARKSHEET,
      mimeType: 'application/pdf',
      originalFilename: 'corrupt.pdf',
      processingHistory: [] as any[],
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDoc as any);
    mockStorage.get.mockResolvedValue(Buffer.from('Corrupt content'));

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      text: vi.fn().mockResolvedValue('Internal processing crash in OCR worker'),
    });

    const job = {
      id: 'ocr-job-fail',
      attemptsMade: 2,
      opts: { attempts: 3 },
      data: {
        documentId: validId,
        storageKey: 'documents/corrupt.pdf',
        requestedType: DocumentType.MARKSHEET,
        mimeType: 'application/pdf',
        checksum: 'hash_err',
        originalFilename: 'corrupt.pdf',
        uploadedBy: 'user_456',
        uploadedAt: new Date().toISOString(),
      },
    } as any;

    await expect(processOcrDocumentJob(job)).rejects.toThrow(/Python OCR service returned HTTP 500/);
    expect(mockDoc.status).toBe(DocumentStatus.OCR_FAILED);
    expect(mockDoc.save).toHaveBeenCalled();
    expect(AuditEntryModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining({ final: true }),
      })
    );
    expect(mockClassificationQueue.add).not.toHaveBeenCalled();
  });

  it('should keep status as OCR_PROCESSING on intermediate retry attempt', async () => {
    const validId = '507f1f77bcf86cd799439023';
    const mockDoc = {
      _id: validId,
      publicId: 'doc_ocr_retry',
      status: DocumentStatus.READY_FOR_OCR,
      documentType: DocumentType.MARKSHEET,
      mimeType: 'application/pdf',
      originalFilename: 'corrupt.pdf',
      processingHistory: [] as any[],
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDoc as any);
    mockStorage.get.mockResolvedValue(Buffer.from('Corrupt content'));

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      text: vi.fn().mockResolvedValue('Temporary network blip'),
    });

    const job = {
      id: 'ocr-job-retry-1',
      attemptsMade: 0, // First attempt of 3 -> intermediate
      opts: { attempts: 3 },
      data: {
        documentId: validId,
        storageKey: 'documents/corrupt.pdf',
        requestedType: DocumentType.MARKSHEET,
        mimeType: 'application/pdf',
        checksum: 'hash_err',
        originalFilename: 'corrupt.pdf',
        uploadedBy: 'user_456',
        uploadedAt: new Date().toISOString(),
      },
    } as any;

    await expect(processOcrDocumentJob(job)).rejects.toThrow(/Temporary network blip/);
    // Should NOT be OCR_FAILED; should remain OCR_PROCESSING
    expect(mockDoc.status).toBe(DocumentStatus.OCR_PROCESSING);
    expect(mockDoc.save).toHaveBeenCalled();
    // Audit failure should NOT be emitted on intermediate attempt
    expect(AuditEntryModel.create).not.toHaveBeenCalledWith(
      expect.objectContaining({
        action: expect.stringMatching(/failed/i),
      })
    );
  });

  it('should request rapidocr provider and retry once after waking on transient HTTP 503', async () => {
    const validId = '507f1f77bcf86cd799439024';
    const mockDoc = {
      _id: validId,
      publicId: 'doc_ocr_wake',
      status: DocumentStatus.READY_FOR_OCR,
      documentType: DocumentType.MARKSHEET,
      mimeType: 'application/pdf',
      originalFilename: 'marksheet.pdf',
      processingHistory: [] as any[],
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDoc as any);
    vi.spyOn(OcrResultModel, 'findOneAndUpdate').mockResolvedValue({
      _id: '507f1f77bcf86cd799439098',
      documentId: validId,
    } as any);
    mockStorage.get.mockResolvedValue(Buffer.from('PDF content stream'));

    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        text: vi.fn().mockResolvedValue('Service restarting'),
      })
      .mockResolvedValueOnce({ ok: true, status: 200 }) // /health wake ping
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: vi.fn().mockResolvedValue(sampleOcrResponse),
      });
    global.fetch = mockFetch;

    const job = {
      id: 'ocr-job-wake',
      attemptsMade: 0,
      data: {
        documentId: validId,
        storageKey: 'documents/wake_marksheet.pdf',
        requestedType: DocumentType.MARKSHEET,
        mimeType: 'application/pdf',
        checksum: 'hash_wake',
        originalFilename: 'marksheet.pdf',
        uploadedBy: 'user_789',
        uploadedAt: new Date().toISOString(),
      },
    } as any;

    const result = await processOcrDocumentJob(job);
    expect(result.success).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(3);
    const firstBody = mockFetch.mock.calls[0]?.[1]?.body as FormData;
    expect(firstBody.get('provider')).toBe('rapidocr');
  });
});
