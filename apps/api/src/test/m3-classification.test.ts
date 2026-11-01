import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  DocumentStatus,
  DocumentType,
  DocumentCategory,
  UserRole,
} from '@certischolar/shared';
import { classificationService } from '../services/classification.service.js';
import { DocumentModel } from '../models/document.model.js';
import { ClassificationResultModel } from '../models/classification-result.model.js';
import { OcrResultModel } from '../models/ocr-result.model.js';
import { AuditEntryModel } from '../models/audit-entry.model.js';

// Mock BullMQ Queue
vi.mock('bullmq', () => {
  const QueueMock = vi.fn().mockImplementation(() => ({
    add: vi.fn().mockResolvedValue({ id: 'extraction-job-override-1' }),
    close: vi.fn().mockResolvedValue(undefined),
  }));
  return {
    Queue: QueueMock,
  };
});

describe('Module M3: Classification Service & API logic', () => {
  const mockOwnerId = '507f1f77bcf86cd799439001';
  const mockOtherStudentId = '507f1f77bcf86cd799439002';
  const mockOfficerId = '507f1f77bcf86cd799439003';
  const validDocId = '507f1f77bcf86cd799439060';

  const mockDocument = {
    _id: validDocId,
    publicId: 'doc_pub_class_60',
    owner: mockOwnerId,
    storageKey: 'documents/valid_doc.pdf',
    documentType: DocumentType.MARKSHEET,
    mimeType: 'application/pdf',
    checksum: 'hash_60',
    originalFilename: 'marksheet.pdf',
    status: DocumentStatus.CLASSIFIED,
    detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
    extractionProfileId: 'profile_marksheet_standard_v1',
    processingHistory: [] as any[],
    save: vi.fn().mockResolvedValue(true),
  };

  const mockClassificationResult = {
    _id: '507f1f77bcf86cd799439098',
    documentId: validDocId,
    publicDocumentId: 'doc_pub_class_60',
    ocrResultId: '507f1f77bcf86cd799439090',
    detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
    detectedSubcategory: 'Secondary School (Class X)',
    declaredCategory: DocumentType.MARKSHEET,
    confidence: 0.94,
    mismatchDetected: false,
    requiresReview: false,
    extractionProfileId: 'profile_marksheet_standard_v1',
    matchedSignals: [
      { term: 'Statement of Marks', weight: 30, page: 1, zone: 'header' },
      { term: 'Roll No', weight: 22, page: 1, zone: 'body' },
    ],
    alternativePredictions: [],
    classifierVersion: '1.0.0',
    manualOverride: undefined as any,
    createdAt: new Date(),
    updatedAt: new Date(),
    save: vi.fn().mockResolvedValue(true),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(AuditEntryModel, 'create').mockResolvedValue({} as any);
  });

  it('should return classification data for authorized document owner', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);
    vi.spyOn(ClassificationResultModel, 'findOne').mockResolvedValue(mockClassificationResult as any);

    const result = await classificationService.getClassificationResult(
      validDocId,
      mockOwnerId,
      UserRole.STUDENT
    );

    expect(result).toBeDefined();
    expect(result.detectedCategory).toBe(DocumentCategory.ACADEMIC_MARKSHEET);
    expect(result.confidence).toBe(0.94);
    expect(result.extractionProfileId).toBe('profile_marksheet_standard_v1');
    expect(result.matchedSignals.length).toBe(2);
  });

  it('should forbid access when a student attempts to view another student classification result', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);

    await expect(
      classificationService.getClassificationResult(validDocId, mockOtherStudentId, UserRole.STUDENT)
    ).rejects.toThrow(/You are not authorized to access this document/);
  });

  it('should allow verification officer to view any student document classification result', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);
    vi.spyOn(ClassificationResultModel, 'findOne').mockResolvedValue(mockClassificationResult as any);

    const result = await classificationService.getClassificationResult(
      validDocId,
      mockOfficerId,
      UserRole.VERIFICATION_OFFICER
    );

    expect(result.detectedCategory).toBe(DocumentCategory.ACADEMIC_MARKSHEET);
    expect(result.confidence).toBe(0.94);
  });

  it('should throw CLASSIFICATION_IN_PROGRESS if document is currently in CLASSIFYING state', async () => {
    const classifyingDoc = {
      ...mockDocument,
      status: DocumentStatus.CLASSIFYING,
    };
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(classifyingDoc as any);
    vi.spyOn(ClassificationResultModel, 'findOne').mockResolvedValue(null);

    await expect(
      classificationService.getClassificationResult(validDocId, mockOwnerId, UserRole.STUDENT)
    ).rejects.toThrow(/classification is currently in progress/);
  });

  it('should forbid student from overriding document classification', async () => {
    await expect(
      classificationService.overrideClassification(
        validDocId,
        DocumentCategory.INCOME_CERTIFICATE,
        'Changed my mind',
        mockOwnerId,
        UserRole.STUDENT
      )
    ).rejects.toThrow(/Only Verification Officers and Administrators can override/);
  });

  it('should allow verification officer to override classification, update profile, and record audit', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);
    vi.spyOn(ClassificationResultModel, 'findOne').mockResolvedValue(mockClassificationResult as any);
    vi.spyOn(OcrResultModel, 'findOne').mockResolvedValue({ _id: '507f1f77bcf86cd799439090' } as any);

    const result = await classificationService.overrideClassification(
      validDocId,
      DocumentCategory.INCOME_CERTIFICATE,
      'Document was mistakenly categorized as marksheet',
      mockOfficerId,
      UserRole.VERIFICATION_OFFICER
    );

    expect(result.status).toBe(DocumentStatus.CLASSIFIED);
    expect(result.previousCategory).toBe(DocumentCategory.ACADEMIC_MARKSHEET);
    expect(result.newCategory).toBe(DocumentCategory.INCOME_CERTIFICATE);
    expect(result.extractionProfileId).toBe('profile_income_certificate_v1');

    expect(mockClassificationResult.detectedCategory).toBe(DocumentCategory.INCOME_CERTIFICATE);
    expect(mockClassificationResult.manualOverride).toBeDefined();
    expect(mockClassificationResult.save).toHaveBeenCalled();

    expect(mockDocument.detectedCategory).toBe(DocumentCategory.INCOME_CERTIFICATE);
    expect(mockDocument.extractionProfileId).toBe('profile_income_certificate_v1');
    expect(mockDocument.save).toHaveBeenCalled();

    expect(AuditEntryModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        action: expect.stringMatching(/overridden/i),
        actorRole: UserRole.VERIFICATION_OFFICER,
      })
    );
  });
});
