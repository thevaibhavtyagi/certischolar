import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { DocumentStatus, DocumentCategory, AuditAction, ExtractionReviewReason } from '@certischolar/shared';
import {
  processExtractDocumentJob,
  setReadyForReviewQueue,
} from './extract-document.processor.js';
import { DocumentModel } from '../models/document.model.js';
import { OcrResultModel } from '../models/ocr-result.model.js';
import { ClassificationResultModel } from '../models/classification-result.model.js';
import { ExtractionResultModel } from '../models/extraction-result.model.js';
import { AuditEntryModel } from '../models/audit-entry.model.js';

describe('processExtractDocumentJob', () => {
  const mockReviewQueue = {
    add: vi.fn(),
    close: vi.fn(),
  };

  const sampleMarksheetText = `
    CENTRAL BOARD OF SECONDARY EDUCATION
    SENIOR SCHOOL CERTIFICATE EXAMINATION 2023
    Roll No: 12654321
    Candidate Name: AARAV SHARMA
    Passing Year: 2023
    Total Marks Obtained: 450
    Maximum Marks: 500
    Percentage: 90.00%
    Result: PASS
  `;

  beforeEach(() => {
    vi.clearAllMocks();
    setReadyForReviewQueue(mockReviewQueue as any);
    vi.spyOn(AuditEntryModel, 'create').mockResolvedValue({} as any);
  });

  afterEach(() => {
    setReadyForReviewQueue(null);
    vi.restoreAllMocks();
  });

  it('should skip extraction if document is already in EXTRACTED state (idempotency)', async () => {
    const validId = '507f1f77bcf86cd799439040';
    const mockDoc = {
      _id: validId,
      publicId: 'doc_extract_idemp',
      status: DocumentStatus.EXTRACTED,
      save: vi.fn(),
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDoc as any);

    const mockJob = {
      id: 'job-extract-1',
      data: {
        version: '1.0',
        documentId: validId,
        ocrResultId: '507f1f77bcf86cd799439041',
        detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
        extractionProfileId: 'profile_marksheet_standard_v1',
        confidence: 0.95,
        storageKey: 'documents/clean.pdf',
        mimeType: 'application/pdf',
        classifiedAt: new Date().toISOString(),
      },
      attemptsMade: 0,
      opts: { attempts: 3 },
    } as any;

    const result = await processExtractDocumentJob(mockJob);

    expect(result.skipped).toBe(true);
    expect(result.status).toBe(DocumentStatus.EXTRACTED);
    expect(mockDoc.save).not.toHaveBeenCalled();
    expect(mockReviewQueue.add).not.toHaveBeenCalled();
  });

  it('should cleanly extract marksheet fields, save extraction result, set EXTRACTED status, and publish downstream handoff', async () => {
    const validDocId = '507f1f77bcf86cd799439042';
    const validOcrId = '507f1f77bcf86cd799439043';
    const validClassId = '507f1f77bcf86cd799439044';
    const validExtractId = '507f1f77bcf86cd799439045';

    const mockDoc = {
      _id: validDocId,
      publicId: 'doc_clean_extract',
      status: DocumentStatus.CLASSIFIED,
      processingHistory: [] as any[],
      extractionResultId: null as any,
      extractionReviewReason: null as any,
      save: vi.fn().mockResolvedValue(true),
    };

    const mockOcrResult = {
      _id: validOcrId,
      documentId: validDocId,
      full_text: sampleMarksheetText,
      pages: [
        {
          page_number: 1,
          width: 800,
          height: 1100,
          text: sampleMarksheetText,
          lines: [
            {
              text: 'Candidate Name: AARAV SHARMA',
              confidence: 0.95,
              bbox: { x: 0.1, y: 0.2, width: 0.5, height: 0.03 },
              words: [],
            },
          ],
        },
      ],
    };

    const mockClassificationResult = {
      _id: validClassId,
      documentId: validDocId,
      detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
    };

    const mockExtractionResult = {
      _id: validExtractId,
      documentId: validDocId,
      publicDocumentId: 'doc_clean_extract',
      detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
      overallConfidence: 0.92,
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDoc as any);
    vi.spyOn(OcrResultModel, 'findById').mockResolvedValue(mockOcrResult as any);
    vi.spyOn(ClassificationResultModel, 'findById').mockResolvedValue(mockClassificationResult as any);
    vi.spyOn(ExtractionResultModel, 'findOneAndUpdate').mockResolvedValue(mockExtractionResult as any);

    const mockJob = {
      id: 'job-extract-2',
      data: {
        version: '1.0',
        documentId: validDocId,
        ocrResultId: validOcrId,
        classificationResultId: validClassId,
        detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
        extractionProfileId: 'profile_marksheet_standard_v1',
        confidence: 0.95,
        storageKey: 'documents/clean.pdf',
        mimeType: 'application/pdf',
        classifiedAt: new Date().toISOString(),
      },
      attemptsMade: 0,
      opts: { attempts: 3 },
    } as any;

    const result = await processExtractDocumentJob(mockJob);

    expect(result.success).toBe(true);
    expect(result.status).toBe(DocumentStatus.EXTRACTED);
    expect(result.requiresReview).toBe(false);
    expect(mockDoc.status).toBe(DocumentStatus.EXTRACTED);
    expect(mockDoc.extractionResultId).toBe(validExtractId);

    // Verify Audit Entries
    expect(AuditEntryModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        action: AuditAction.DOCUMENT_EXTRACTION_STARTED,
      })
    );
    expect(AuditEntryModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        action: AuditAction.DOCUMENT_EXTRACTION_COMPLETED,
      })
    );

    // Verify downstream M4-to-M5 handoff queue add
    expect(mockReviewQueue.add).toHaveBeenCalledWith(
      'ready-for-review',
      expect.objectContaining({
        version: '1.0',
        documentId: validDocId,
        extractionResultId: validExtractId,
        detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
        requiresReview: false,
      }),
      expect.objectContaining({
        jobId: expect.stringMatching(new RegExp(`^m4-handshake-${validDocId}`)),
      })
    );
  });

  it('should flag REVIEW_PENDING when field validation fails (e.g. marks discrepancy)', async () => {
    const validDocId = '507f1f77bcf86cd799439046';
    const validOcrId = '507f1f77bcf86cd799439047';
    const validExtractId = '507f1f77bcf86cd799439048';

    const textWithDiscrepancy = `
      CENTRAL BOARD OF SECONDARY EDUCATION
      Roll No: 12654321
      Candidate Name: AARAV SHARMA
      Passing Year: 2023
      Total Marks Obtained: 400
      Maximum Marks: 500
      Percentage: 95.00%
    `;

    const mockDoc = {
      _id: validDocId,
      publicId: 'doc_discrepancy_extract',
      status: DocumentStatus.CLASSIFIED,
      processingHistory: [] as any[],
      extractionResultId: null as any,
      extractionReviewReason: null as any,
      save: vi.fn().mockResolvedValue(true),
    };

    const mockOcrResult = {
      _id: validOcrId,
      documentId: validDocId,
      full_text: textWithDiscrepancy,
      pages: [],
    };

    const mockExtractionResult = {
      _id: validExtractId,
      documentId: validDocId,
      publicDocumentId: 'doc_discrepancy_extract',
      detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
      overallConfidence: 0.88,
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDoc as any);
    vi.spyOn(OcrResultModel, 'findById').mockResolvedValue(mockOcrResult as any);
    vi.spyOn(ClassificationResultModel, 'findById').mockResolvedValue(null);
    vi.spyOn(ClassificationResultModel, 'findOne').mockResolvedValue(null);
    vi.spyOn(ExtractionResultModel, 'findOneAndUpdate').mockResolvedValue(mockExtractionResult as any);

    const mockJob = {
      id: 'job-extract-3',
      data: {
        version: '1.0',
        documentId: validDocId,
        ocrResultId: validOcrId,
        detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
        extractionProfileId: 'profile_marksheet_standard_v1',
        confidence: 0.90,
        storageKey: 'documents/clean.pdf',
        mimeType: 'application/pdf',
        classifiedAt: new Date().toISOString(),
      },
      attemptsMade: 0,
      opts: { attempts: 3 },
    } as any;

    const result = await processExtractDocumentJob(mockJob);

    expect(result.success).toBe(true);
    expect(result.status).toBe(DocumentStatus.REVIEW_PENDING);
    expect(result.requiresReview).toBe(true);
    expect(result.reviewReason).toBe(ExtractionReviewReason.VALIDATION_FAILED);

    expect(mockDoc.status).toBe(DocumentStatus.REVIEW_PENDING);
    expect(mockDoc.extractionReviewReason).toBe(ExtractionReviewReason.VALIDATION_FAILED);

    // Verify Review Flagged Audit Entry
    expect(AuditEntryModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        action: AuditAction.DOCUMENT_EXTRACTION_REVIEW_FLAGGED,
      })
    );
  });
});
