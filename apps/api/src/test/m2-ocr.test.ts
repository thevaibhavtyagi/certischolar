import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DocumentStatus, DocumentType, UserRole } from '@certischolar/shared';
import { ocrService } from '../services/ocr.service.js';
import { DocumentModel } from '../models/document.model.js';
import { OcrResultModel } from '../models/ocr-result.model.js';

// Mock BullMQ Queue
vi.mock('bullmq', () => {
  const QueueMock = vi.fn().mockImplementation(() => ({
    add: vi.fn().mockResolvedValue({ id: 'ocr-job-retry-1' }),
    close: vi.fn().mockResolvedValue(undefined),
  }));
  return {
    Queue: QueueMock,
  };
});

describe('Module M2: OCR Service & API logic', () => {
  const mockOwnerId = '507f1f77bcf86cd799439001';
  const mockOtherId = '507f1f77bcf86cd799439002';
  const validDocId = '507f1f77bcf86cd799439050';

  const mockDocument = {
    _id: validDocId,
    publicId: 'doc_pub_ocr_50',
    owner: mockOwnerId,
    storageKey: 'documents/valid_doc.pdf',
    documentType: DocumentType.MARKSHEET,
    mimeType: 'application/pdf',
    checksum: 'hash_50',
    originalFilename: 'cert.pdf',
    status: DocumentStatus.OCR_COMPLETE,
    processingHistory: [] as any[],
    save: vi.fn().mockResolvedValue(true),
  };

  const mockOcrResult = {
    _id: '507f1f77bcf86cd799439099',
    documentId: validDocId,
    publicDocumentId: 'doc_pub_ocr_50',
    provider: 'tesseract-pdf',
    executionTimeMs: 145,
    total_pages: 1,
    full_text: 'SECONDARY SCHOOL EXAMINATION MARKSHEET\nSTUDENT: ANANYA\nTOTAL: 485/500',
    average_confidence: 0.98,
    pages: [
      {
        page_number: 1,
        width: 612,
        height: 792,
        text: 'SECONDARY SCHOOL EXAMINATION MARKSHEET\nSTUDENT: ANANYA\nTOTAL: 485/500',
        lines: [
          {
            text: 'SECONDARY SCHOOL EXAMINATION MARKSHEET',
            confidence: 0.98,
            bbox: { x: 0.1, y: 0.1, width: 0.8, height: 0.05 },
            words: [],
          },
        ],
      },
    ],
    createdAt: new Date(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return structured OCR data for authorized document owner', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);
    vi.spyOn(OcrResultModel, 'findOne').mockResolvedValue(mockOcrResult as any);

    const result = await ocrService.getOcrResult(validDocId, mockOwnerId, UserRole.STUDENT);

    expect(result.publicId).toBe('doc_pub_ocr_50');
    expect(result.provider).toBe('tesseract-pdf');
    expect(result.total_pages).toBe(1);
    expect(result.full_text).toContain('SECONDARY SCHOOL EXAMINATION');
    expect(result.average_confidence).toBe(0.98);
  });

  it('should reject access when a student attempts to view another student OCR result', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);

    await expect(
      ocrService.getOcrResult(validDocId, mockOtherId, UserRole.STUDENT)
    ).rejects.toThrow(/You are not authorized to access this document/);
  });

  it('should allow verification officer to view OCR result regardless of ownership', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);
    vi.spyOn(OcrResultModel, 'findOne').mockResolvedValue(mockOcrResult as any);

    const result = await ocrService.getOcrResult(
      validDocId,
      'officer_id_99',
      UserRole.VERIFICATION_OFFICER
    );

    expect(result.publicId).toBe('doc_pub_ocr_50');
    expect(result.full_text).toContain('ANANYA');
  });

  it('should return error when document is still in OCR_PROCESSING', async () => {
    const processingDoc = { ...mockDocument, status: DocumentStatus.OCR_PROCESSING };
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(processingDoc as any);
    vi.spyOn(OcrResultModel, 'findOne').mockResolvedValue(null);

    await expect(
      ocrService.getOcrResult(validDocId, mockOwnerId, UserRole.STUDENT)
    ).rejects.toThrow(/OCR extraction is currently in progress/);
  });

  it('should successfully re-enqueue OCR retry for document owner', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);

    const retryResult = await ocrService.retryOcr(validDocId, mockOwnerId, UserRole.STUDENT);

    expect(retryResult.status).toBe(DocumentStatus.READY_FOR_OCR);
    expect(retryResult.documentId).toBe('doc_pub_ocr_50');
    expect(mockDocument.save).toHaveBeenCalled();
  });
});
