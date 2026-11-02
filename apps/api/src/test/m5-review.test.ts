import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  DocumentStatus,
  DocumentCategory,
  UserRole,
  AuditAction,
} from '@certischolar/shared';
import { reviewService } from '../services/review.service.js';
import { DocumentModel } from '../models/document.model.js';
import { OcrResultModel } from '../models/ocr-result.model.js';
import { ClassificationResultModel } from '../models/classification-result.model.js';
import { ExtractionResultModel } from '../models/extraction-result.model.js';
import { ReviewRecordModel } from '../models/review-record.model.js';
import { User } from '../models/user.model.js';
import { auditService } from '../services/audit.service.js';
import { storageService } from '../services/storage.service.js';
import { scanDocumentProducer } from '../queues/scan-document.producer.js';

describe('Module M5: Human Review & Correction Service', () => {
  const mockStudentId = '507f1f77bcf86cd799439001';
  const mockOtherStudentId = '507f1f77bcf86cd799439002';
  const mockOfficerId = '507f1f77bcf86cd799439003';
  const validDocId = '507f1f77bcf86cd799439080';

  const mockDocument = {
    _id: validDocId,
    publicId: 'doc_pub_review_80',
    owner: mockStudentId,
    originalFilename: 'marksheet_with_discrepancy.pdf',
    documentType: 'marksheet',
    status: DocumentStatus.REVIEW_PENDING,
    detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
    extractionProfileId: 'profile_marksheet_standard_v1',
    extractionReviewReason: 'validation_failed',
    storageKey: 'documents/test/doc_pub_review_80.pdf',
    fileSize: 2048,
    createdAt: new Date(),
    updatedAt: new Date(),
    isResubmissionAllowed: false,
    save: vi.fn().mockResolvedValue(true),
  };

  const mockExtractionResult = {
    _id: '507f1f77bcf86cd799439081',
    documentId: validDocId,
    publicDocumentId: 'doc_pub_review_80',
    extractionProfileId: 'profile_marksheet_standard_v1',
    fields: [
      {
        fieldName: 'percentage',
        label: 'Percentage Scored',
        value: 92.5,
        rawValue: '92.5%',
        dataType: 'percentage',
        confidence: 0.95,
        isLowConfidence: false,
        confidenceThreshold: 0.85,
        pageNumber: 1,
        validationStatus: 'invalid',
        validationMessage: 'Discrepancy: calculated percentage is 80.00%',
      },
      {
        fieldName: 'total_marks_obtained',
        label: 'Total Marks Obtained',
        value: 400,
        rawValue: '400',
        dataType: 'number',
        confidence: 0.92,
        isLowConfidence: false,
        confidenceThreshold: 0.85,
        pageNumber: 1,
        validationStatus: 'valid',
      },
    ],
    validationWarnings: [
      {
        fieldName: 'percentage',
        ruleName: 'MARKS_PERCENTAGE_MATCH',
        message: 'Calculated percentage 80.00% differs from claimed 92.50%',
        severity: 'error',
      },
    ],
    corrections: [] as any[],
    requiresReview: true,
    save: vi.fn().mockResolvedValue(true),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(auditService, 'createEntry').mockResolvedValue({} as any);
  });

  it('should list review queue with priority computation', async () => {
    const mockFind = {
      populate: vi.fn().mockReturnThis(),
      sort: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([
        {
          ...mockDocument,
          owner: { firstName: 'Rohan', lastName: 'Verma', email: 'rohan@student.edu' },
        },
      ]),
    };
    vi.spyOn(DocumentModel, 'find').mockReturnValue(mockFind as any);
    vi.spyOn(DocumentModel, 'countDocuments').mockResolvedValue(1);

    const result = await reviewService.getReviewQueue({
      page: 1,
      limit: 10,
      status: 'review_pending',
      priority: 'all',
    });

    expect(result.items.length).toBe(1);
    expect(result.items[0]!.priority).toBe('critical'); // arithmetic discrepancy
    expect(result.items[0]!.originalFilename).toBe('marksheet_with_discrepancy.pdf');
    expect(result.pagination.total).toBe(1);
  });

  it('should retrieve full review dossier and transition status to REVIEW_IN_PROGRESS', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);
    vi.spyOn(User, 'findById').mockReturnValue({
      select: vi.fn().mockResolvedValue({
        email: 'rohan@student.edu',
        firstName: 'Rohan',
        lastName: 'Verma',
      }),
    } as any);
    vi.spyOn(OcrResultModel, 'findOne').mockResolvedValue({
      full_text: 'Sample OCR text',
      pages: [],
      total_pages: 1,
    } as any);
    vi.spyOn(ClassificationResultModel, 'findOne').mockResolvedValue({
      detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
      confidence: 0.98,
      matchedSignals: [],
    } as any);
    vi.spyOn(ExtractionResultModel, 'findOne').mockResolvedValue(mockExtractionResult as any);
    vi.spyOn(ReviewRecordModel, 'find').mockReturnValue({
      sort: vi.fn().mockResolvedValue([]),
    } as any);
    vi.spyOn(storageService, 'getSignedUrl').mockResolvedValue('http://localhost:4000/signed-url');

    const dossier = await reviewService.getReviewDossier(
      validDocId,
      mockOfficerId,
      UserRole.VERIFICATION_OFFICER
    );

    expect(dossier.document.status).toBe(DocumentStatus.REVIEW_IN_PROGRESS);
    expect(dossier.extraction?.fields.length).toBe(2);
    expect(dossier.document.storageUrl).toBe('http://localhost:4000/signed-url');
    expect(auditService.createEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        action: AuditAction.DOCUMENT_REVIEW_STARTED,
        actorRole: UserRole.VERIFICATION_OFFICER,
      })
    );
  });

  it('should allow officer to perform inline field correction with mandatory justification and audit logging', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);
    vi.spyOn(ExtractionResultModel, 'findOne').mockResolvedValue(mockExtractionResult as any);

    const result = await reviewService.correctField(
      validDocId,
      {
        fieldName: 'percentage',
        correctedValue: 80.0,
        justification: 'Corrected claimed 92.5% to actual marks ratio (400/500 = 80%)',
      },
      mockOfficerId,
      UserRole.VERIFICATION_OFFICER
    );

    expect(result.success).toBe(true);
    expect(result.field.value).toBe(80.0);
    expect(result.field.validationStatus).toBe('valid');
    expect(mockExtractionResult.corrections.length).toBe(1);
    expect(mockExtractionResult.corrections[0]!.previousValue).toBe(92.5);
    expect(mockExtractionResult.corrections[0]!.correctedValue).toBe(80.0);

    expect(auditService.createEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        action: AuditAction.DOCUMENT_FIELD_CORRECTED,
        metadata: expect.objectContaining({
          fieldName: 'percentage',
          previousValue: 92.5,
          correctedValue: 80.0,
        }),
      })
    );
  });

  it('should allow officer to submit approval decision and transition document to REVIEWED', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);
    vi.spyOn(ExtractionResultModel, 'findOne').mockResolvedValue(mockExtractionResult as any);
    vi.spyOn(ReviewRecordModel, 'create').mockResolvedValue({
      _id: '507f1f77bcf86cd799439099',
    } as any);

    const result = await reviewService.submitReviewDecision(
      validDocId,
      {
        decision: 'approved',
        remarks: 'All marks verified against official CBSE tabulation register',
      },
      mockOfficerId,
      UserRole.VERIFICATION_OFFICER
    );

    expect(result.success).toBe(true);
    expect(result.documentStatus).toBe(DocumentStatus.REVIEWED);
    expect(mockDocument.status).toBe(DocumentStatus.REVIEWED);

    expect(auditService.createEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        action: AuditAction.DOCUMENT_REVIEW_APPROVED,
      })
    );
  });

  it('should allow officer to return document for correction with mandatory instructions', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);
    vi.spyOn(ExtractionResultModel, 'findOne').mockResolvedValue(mockExtractionResult as any);
    vi.spyOn(ReviewRecordModel, 'create').mockResolvedValue({
      _id: '507f1f77bcf86cd799439098',
    } as any);

    const result = await reviewService.submitReviewDecision(
      validDocId,
      {
        decision: 'returned_for_correction',
        returnInstructions: 'Please upload the final consolidated marksheet instead of the provisional slip.',
      },
      mockOfficerId,
      UserRole.VERIFICATION_OFFICER
    );

    expect(result.success).toBe(true);
    expect(result.documentStatus).toBe(DocumentStatus.RETURNED_FOR_CORRECTION);
    expect(mockDocument.status).toBe(DocumentStatus.RETURNED_FOR_CORRECTION);
    expect((mockDocument as any).isResubmissionAllowed).toBe(true);

    expect(auditService.createEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        action: AuditAction.DOCUMENT_REVIEW_RETURNED,
      })
    );
  });

  it('should allow student owner to resubmit a returned document and re-trigger scan queue', async () => {
    const returnedDoc = {
      ...mockDocument,
      status: DocumentStatus.RETURNED_FOR_CORRECTION,
      isResubmissionAllowed: true,
      save: vi.fn().mockResolvedValue(true),
    };
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(returnedDoc as any);
    vi.spyOn(storageService, 'uploadToQuarantine').mockResolvedValue();
    vi.spyOn(scanDocumentProducer, 'enqueueScanJob').mockResolvedValue({} as any);

    const mockFile: Express.Multer.File = {
      buffer: Buffer.from('%PDF-1.4 test replacement file'),
      originalname: 'consolidated_marksheet.pdf',
      mimetype: 'application/pdf',
      size: 512,
      fieldname: 'document',
      encoding: '7bit',
      destination: '',
      filename: '',
      path: '',
      stream: null as any,
    };

    const mockStudentUser = {
      _id: mockStudentId,
      role: UserRole.STUDENT,
    };

    const result = await reviewService.resubmitDocument(
      validDocId,
      mockFile,
      mockStudentUser as any
    );

    expect(result.success).toBe(true);
    expect(result.status).toBe(DocumentStatus.UPLOADED);
    expect(returnedDoc.status).toBe(DocumentStatus.UPLOADED);
    expect(storageService.uploadToQuarantine).toHaveBeenCalled();
    expect(scanDocumentProducer.enqueueScanJob).toHaveBeenCalled();
    expect(auditService.createEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        action: AuditAction.DOCUMENT_RESUBMITTED,
      })
    );
  });

  it('should reject resubmission attempt by non-owner student (403 Forbidden)', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);

    const mockFile = { buffer: Buffer.from('test') } as any;
    const mockAttackerStudent = {
      _id: mockOtherStudentId,
      role: UserRole.STUDENT,
    };

    await expect(
      reviewService.resubmitDocument(validDocId, mockFile, mockAttackerStudent as any)
    ).rejects.toThrow('You can only resubmit your own returned documents');
  });
});
