import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DocumentStatus, DocumentType } from '@certischolar/shared';
import { processScanDocumentJob } from './scan-document.processor.js';
import { DocumentModel } from '../models/document.model.js';
import * as storageService from '../services/storage.service.js';
import * as scannerService from '../services/scanner.service.js';
import { auditService } from '../services/audit.service.js';

vi.mock('bullmq', () => {
  const QueueMock = vi.fn().mockImplementation(() => ({
    add: vi.fn().mockResolvedValue({ id: 'ocr-job-1' }),
    close: vi.fn().mockResolvedValue(undefined),
  }));
  return {
    Queue: QueueMock,
    Worker: vi.fn(),
  };
});

describe('processScanDocumentJob', () => {
  const mockStorage = {
    get: vi.fn(),
    upload: vi.fn(),
    delete: vi.fn(),
    exists: vi.fn(),
    move: vi.fn(),
    getSignedUrl: vi.fn(),
  };

  const mockScanner = {
    scan: vi.fn(),
    isAvailable: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(storageService, 'getStorageProvider').mockReturnValue(mockStorage as any);
    vi.spyOn(scannerService, 'getScannerProvider').mockReturnValue(mockScanner as any);
    vi.spyOn(auditService, 'recordScanStarted').mockResolvedValue(null);
    vi.spyOn(auditService, 'recordScanCompleted').mockResolvedValue(null);
    vi.spyOn(auditService, 'recordScanInfected').mockResolvedValue(null);
    vi.spyOn(auditService, 'recordScanFailed').mockResolvedValue(null);
    vi.spyOn(auditService, 'recordDocumentStored').mockResolvedValue(null);
  });

  it('should skip processing if document is already in READY_FOR_OCR (idempotent)', async () => {
    const validId = '507f1f77bcf86cd799439010';
    const mockDoc = {
      _id: validId,
      publicId: 'doc_pub_123',
      status: DocumentStatus.READY_FOR_OCR,
      save: vi.fn(),
    };
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDoc as any);
    vi.spyOn(DocumentModel, 'findOne').mockResolvedValue(mockDoc as any);

    const job = {
      id: 'job-1',
      attemptsMade: 0,
      data: {
        documentId: validId,
        quarantineKey: 'quarantine/sample.pdf',
        filename: 'sample.pdf',
        correlationId: 'corr-123',
      },
    } as any;

    const result = await processScanDocumentJob(job);

    expect(result.skipped).toBe(true);
    expect(result.status).toBe(DocumentStatus.READY_FOR_OCR);
    expect(mockStorage.get).not.toHaveBeenCalled();
    expect(mockScanner.scan).not.toHaveBeenCalled();
  });

  it('should process clean file, move to permanent, transition states and enqueue to OCR queue', async () => {
    const validId = '507f1f77bcf86cd799439011';
    const mockDoc = {
      _id: validId,
      publicId: 'doc_pub_123',
      owner: '507f1f77bcf86cd799439099',
      originalFilename: 'transcript.pdf',
      mimeType: 'application/pdf',
      checksum: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      documentType: DocumentType.MARKSHEET,
      status: DocumentStatus.QUARANTINED,
      processingHistory: [] as any[],
      createdAt: new Date(),
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDoc as any);
    vi.spyOn(DocumentModel, 'findOne').mockResolvedValue(mockDoc as any);
    mockStorage.get.mockResolvedValue(Buffer.from('pdf content'));
    mockScanner.scan.mockResolvedValue({
      clean: true,
      infected: false,
      provider: 'mock-scanner',
      scannedAt: new Date(),
    });
    mockStorage.move.mockResolvedValue(undefined);

    const job = {
      id: 'job-clean',
      attemptsMade: 0,
      data: {
        documentId: validId,
        quarantineKey: 'quarantine/upload_abc.pdf',
        filename: 'transcript.pdf',
        correlationId: 'corr-clean-1',
      },
    } as any;

    const result = await processScanDocumentJob(job);

    expect(result.success).toBe(true);
    expect(result.status).toBe(DocumentStatus.READY_FOR_OCR);
    expect(mockStorage.move).toHaveBeenCalled();
    expect(auditService.recordScanCompleted).toHaveBeenCalled();
    expect(auditService.recordDocumentStored).toHaveBeenCalled();
  });

  it('should mark infected document, create audit, and keep in quarantine without enqueuing OCR', async () => {
    const validId = '507f1f77bcf86cd799439012';
    const mockDoc = {
      _id: validId,
      publicId: 'doc_pub_inf',
      owner: '507f1f77bcf86cd799439099',
      originalFilename: 'malware.pdf',
      mimeType: 'application/pdf',
      checksum: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      documentType: DocumentType.MARKSHEET,
      status: DocumentStatus.QUARANTINED,
      processingHistory: [] as any[],
      createdAt: new Date(),
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDoc as any);
    vi.spyOn(DocumentModel, 'findOne').mockResolvedValue(mockDoc as any);
    mockStorage.get.mockResolvedValue(Buffer.from('infected payload'));
    mockScanner.scan.mockResolvedValue({
      clean: false,
      infected: true,
      virusName: 'Eicar-Test-Signature',
      provider: 'mock-scanner',
      scannedAt: new Date(),
    });

    const job = {
      id: 'job-infected',
      attemptsMade: 0,
      data: {
        documentId: validId,
        quarantineKey: 'quarantine/upload_inf.pdf',
        filename: 'malware.pdf',
        correlationId: 'corr-inf-1',
      },
    } as any;

    const result = await processScanDocumentJob(job);

    expect(result.success).toBe(false);
    expect(result.status).toBe(DocumentStatus.SCAN_INFECTED);
    expect(result.virusName).toBe('Eicar-Test-Signature');
    expect(mockStorage.move).not.toHaveBeenCalled();
    expect(auditService.recordScanInfected).toHaveBeenCalled();
  });

  it('should fail closed, mark SCAN_FAILED, record audit, and throw to retry on scanner error', async () => {
    const validId = '507f1f77bcf86cd799439013';
    const mockDoc = {
      _id: validId,
      publicId: 'doc_pub_err',
      owner: '507f1f77bcf86cd799439099',
      originalFilename: 'doc.pdf',
      mimeType: 'application/pdf',
      checksum: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      documentType: DocumentType.MARKSHEET,
      status: DocumentStatus.QUARANTINED,
      processingHistory: [] as any[],
      createdAt: new Date(),
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDoc as any);
    vi.spyOn(DocumentModel, 'findOne').mockResolvedValue(mockDoc as any);
    mockStorage.get.mockResolvedValue(Buffer.from('file content'));
    mockScanner.scan.mockResolvedValue({
      clean: false,
      infected: false,
      error: 'Daemon connection refused',
      provider: 'clamav',
      scannedAt: new Date(),
    });

    const job = {
      id: 'job-err',
      attemptsMade: 0,
      data: {
        documentId: validId,
        quarantineKey: 'quarantine/upload_err.pdf',
        filename: 'doc.pdf',
        correlationId: 'corr-err-1',
      },
    } as any;

    await expect(processScanDocumentJob(job)).rejects.toThrow(/Daemon connection refused/);
    expect(mockStorage.move).not.toHaveBeenCalled();
    expect(auditService.recordScanFailed).toHaveBeenCalled();
  });
});
