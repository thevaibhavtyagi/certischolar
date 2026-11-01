import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  DocumentStatus,
  DocumentType,
  DocumentCategory,
  ClassificationReviewReason,
} from '@certischolar/shared';
import {
  processClassifyDocumentJob,
  setReadyForExtractionQueue,
} from './classify-document.processor.js';
import { DocumentModel } from '../models/document.model.js';
import { OcrResultModel } from '../models/ocr-result.model.js';
import { ClassificationResultModel } from '../models/classification-result.model.js';
import { AuditEntryModel } from '../models/audit-entry.model.js';

describe('processClassifyDocumentJob', () => {
  const mockExtractionQueue = {
    add: vi.fn(),
    close: vi.fn(),
  };

  const sampleMarksheetText = `
    CENTRAL BOARD OF SECONDARY EDUCATION
    STATEMENT OF MARKS
    SECONDARY SCHOOL EXAMINATION 2024
    ROLL NO: 1245890
    CANDIDATE NAME: PRIYA SHARMA
    TOTAL MARKS: 470/500
    PERCENTAGE: 94.0%
    CONTROLLER OF EXAMINATIONS
  `;

  const sampleIncomeText = `
    GOVERNMENT OF UTTAR PRADESH
    OFFICE OF THE TAHSILDAR, LUCKNOW
    INCOME CERTIFICATE
    ANNUAL INCOME: RS 1,20,000 PER ANNUM
    REVENUE DEPARTMENT
    TAHSILDAR
  `;

  beforeEach(() => {
    vi.clearAllMocks();
    setReadyForExtractionQueue(mockExtractionQueue as any);
    vi.spyOn(AuditEntryModel, 'create').mockResolvedValue({} as any);
  });

  afterEach(() => {
    setReadyForExtractionQueue(null);
    vi.restoreAllMocks();
  });

  it('should skip classification if document is already in CLASSIFIED state (idempotency)', async () => {
    const validId = '507f1f77bcf86cd799439030';
    const mockDoc = {
      _id: validId,
      publicId: 'doc_class_idemp',
      status: DocumentStatus.CLASSIFIED,
      save: vi.fn(),
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDoc as any);
    vi.spyOn(DocumentModel, 'findOne').mockResolvedValue(mockDoc as any);

    const job = {
      id: 'class-job-1',
      attemptsMade: 0,
      data: {
        documentId: validId,
        ocrResultId: '507f1f77bcf86cd799439099',
        requestedType: DocumentType.MARKSHEET,
        storageKey: 'documents/marksheet.pdf',
        mimeType: 'application/pdf',
        pageCount: 1,
        extractedAt: new Date().toISOString(),
      },
    } as any;

    const result = await processClassifyDocumentJob(job);
    expect(result.skipped).toBe(true);
    expect(result.status).toBe(DocumentStatus.CLASSIFIED);
    expect(mockExtractionQueue.add).not.toHaveBeenCalled();
  });

  it('should classify clean marksheet, update status to CLASSIFIED, and publish to document.ready-for-extraction', async () => {
    const validId = '507f1f77bcf86cd799439031';
    const mockDoc = {
      _id: validId,
      publicId: 'doc_class_marksheet',
      status: DocumentStatus.OCR_COMPLETE,
      documentType: DocumentType.MARKSHEET,
      detectedCategory: undefined as any,
      extractionProfileId: undefined as any,
      processingHistory: [] as any[],
      save: vi.fn().mockResolvedValue(true),
    };

    const mockOcrResult = {
      _id: '507f1f77bcf86cd799439091',
      documentId: validId,
      full_text: sampleMarksheetText,
      pages: [
        {
          page_number: 1,
          lines: [
            { text: 'CENTRAL BOARD OF SECONDARY EDUCATION', bbox: { x: 0.1, y: 0.05, width: 0.8, height: 0.05 } },
            { text: 'STATEMENT OF MARKS', bbox: { x: 0.1, y: 0.12, width: 0.8, height: 0.04 } },
            { text: 'ROLL NO: 1245890', bbox: { x: 0.1, y: 0.25, width: 0.4, height: 0.03 } },
          ],
        },
      ],
    };

    const mockClassificationResult = {
      _id: '507f1f77bcf86cd799439088',
      documentId: validId,
      detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDoc as any);
    vi.spyOn(OcrResultModel, 'findById').mockResolvedValue(mockOcrResult as any);
    vi.spyOn(ClassificationResultModel, 'findOneAndUpdate').mockResolvedValue(mockClassificationResult as any);

    const job = {
      id: 'class-job-success',
      attemptsMade: 0,
      data: {
        documentId: validId,
        ocrResultId: '507f1f77bcf86cd799439091',
        requestedType: DocumentType.MARKSHEET,
        storageKey: 'documents/clean_marksheet.pdf',
        mimeType: 'application/pdf',
        pageCount: 1,
        extractedAt: new Date().toISOString(),
      },
    } as any;

    const result = await processClassifyDocumentJob(job);

    expect(result.success).toBe(true);
    expect(result.status).toBe(DocumentStatus.CLASSIFIED);
    expect(result.detectedCategory).toBe(DocumentCategory.ACADEMIC_MARKSHEET);
    expect(result.requiresReview).toBe(false);
    expect(mockDoc.status).toBe(DocumentStatus.CLASSIFIED);
    expect(mockDoc.detectedCategory).toBe(DocumentCategory.ACADEMIC_MARKSHEET);
    expect(mockDoc.extractionProfileId).toBe('profile_marksheet_standard_v1');
    expect(mockDoc.save).toHaveBeenCalled();

    // Verify downstream M3-to-M4 handoff message was published
    expect(mockExtractionQueue.add).toHaveBeenCalledWith(
      'ready-for-extraction',
      expect.objectContaining({
        version: '1.0',
        documentId: validId,
        detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
        extractionProfileId: 'profile_marksheet_standard_v1',
      }),
      expect.any(Object)
    );
  });

  it('should flag TYPE_MISMATCH and route to REVIEW_PENDING when declared type conflicts with detected type', async () => {
    const validId = '507f1f77bcf86cd799439032';
    const mockDoc = {
      _id: validId,
      publicId: 'doc_class_mismatch',
      status: DocumentStatus.OCR_COMPLETE,
      documentType: DocumentType.MARKSHEET, // Declared Marksheet but file is Income Cert!
      detectedCategory: undefined as any,
      extractionProfileId: undefined as any,
      classificationReviewReason: undefined as any,
      processingHistory: [] as any[],
      save: vi.fn().mockResolvedValue(true),
    };

    const mockOcrResult = {
      _id: '507f1f77bcf86cd799439092',
      documentId: validId,
      full_text: sampleIncomeText,
      pages: [],
    };

    const mockClassificationResult = {
      _id: '507f1f77bcf86cd799439089',
      documentId: validId,
      detectedCategory: DocumentCategory.INCOME_CERTIFICATE,
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDoc as any);
    vi.spyOn(OcrResultModel, 'findById').mockResolvedValue(mockOcrResult as any);
    vi.spyOn(ClassificationResultModel, 'findOneAndUpdate').mockResolvedValue(mockClassificationResult as any);

    const job = {
      id: 'class-job-mismatch',
      attemptsMade: 0,
      data: {
        documentId: validId,
        ocrResultId: '507f1f77bcf86cd799439092',
        requestedType: DocumentType.MARKSHEET,
        storageKey: 'documents/income_mismatch.pdf',
        mimeType: 'application/pdf',
        pageCount: 1,
        extractedAt: new Date().toISOString(),
      },
    } as any;

    const result = await processClassifyDocumentJob(job);

    expect(result.success).toBe(true);
    expect(result.status).toBe(DocumentStatus.REVIEW_PENDING);
    expect(result.requiresReview).toBe(true);
    expect(result.reviewReason).toBe(ClassificationReviewReason.TYPE_MISMATCH);
    expect(mockDoc.status).toBe(DocumentStatus.REVIEW_PENDING);
    expect(mockDoc.classificationReviewReason).toBe(ClassificationReviewReason.TYPE_MISMATCH);

    // Downstream extraction queue MUST NOT be called for review-flagged documents
    expect(mockExtractionQueue.add).not.toHaveBeenCalled();
  });

  it('should mark CLASSIFICATION_FAILED on final failure and keep CLASSIFYING on intermediate retry', async () => {
    const validId = '507f1f77bcf86cd799439033';
    const mockDoc = {
      _id: validId,
      publicId: 'doc_class_fail',
      status: DocumentStatus.OCR_COMPLETE,
      documentType: DocumentType.MARKSHEET,
      processingHistory: [] as any[],
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDoc as any);
    // Simulate OCR result missing
    vi.spyOn(OcrResultModel, 'findById').mockResolvedValue(null);
    vi.spyOn(OcrResultModel, 'findOne').mockResolvedValue(null);

    // Intermediate attempt (0 of 3)
    const intermediateJob = {
      id: 'class-job-err-1',
      attemptsMade: 0,
      opts: { attempts: 3 },
      data: {
        documentId: validId,
        ocrResultId: 'missing_ocr_id',
        requestedType: DocumentType.MARKSHEET,
        storageKey: 'documents/err.pdf',
        mimeType: 'application/pdf',
        pageCount: 1,
        extractedAt: new Date().toISOString(),
      },
    } as any;

    await expect(processClassifyDocumentJob(intermediateJob)).rejects.toThrow(/OCR result not found/);
    expect(mockDoc.status).toBe(DocumentStatus.CLASSIFYING); // Retains CLASSIFYING while retrying

    // Final attempt (2 of 3)
    const finalJob = {
      id: 'class-job-err-final',
      attemptsMade: 2,
      opts: { attempts: 3 },
      data: {
        documentId: validId,
        ocrResultId: 'missing_ocr_id',
        requestedType: DocumentType.MARKSHEET,
        storageKey: 'documents/err.pdf',
        mimeType: 'application/pdf',
        pageCount: 1,
        extractedAt: new Date().toISOString(),
      },
    } as any;

    await expect(processClassifyDocumentJob(finalJob)).rejects.toThrow(/OCR result not found/);
    expect(mockDoc.status).toBe(DocumentStatus.CLASSIFICATION_FAILED);
    expect(AuditEntryModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining({ final: true }),
      })
    );
  });
});
