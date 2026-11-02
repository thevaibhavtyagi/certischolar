import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  DocumentStatus,
  DocumentCategory,
  UserRole,
} from '@certischolar/shared';
import { extractionService } from '../services/extraction.service.js';
import { DocumentModel } from '../models/document.model.js';
import { ExtractionResultModel } from '../models/extraction-result.model.js';

describe('Module M4: Extraction Service & API logic', () => {
  const mockOwnerId = '507f1f77bcf86cd799439001';
  const mockOtherStudentId = '507f1f77bcf86cd799439002';
  const mockOfficerId = '507f1f77bcf86cd799439003';
  const validDocId = '507f1f77bcf86cd799439070';
  const validExtractId = '507f1f77bcf86cd799439071';

  const mockDocument = {
    _id: validDocId,
    publicId: 'doc_pub_extract_70',
    owner: mockOwnerId,
    status: DocumentStatus.EXTRACTED,
    detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
    extractionProfileId: 'profile_marksheet_standard_v1',
  };

  const mockExtractionResult = {
    _id: validExtractId,
    documentId: validDocId,
    publicDocumentId: 'doc_pub_extract_70',
    detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
    extractionProfileId: 'profile_marksheet_standard_v1',
    overallConfidence: 0.94,
    fields: [
      {
        fieldName: 'candidate_name',
        label: 'Candidate Name',
        value: 'AARAV SHARMA',
        rawValue: 'AARAV SHARMA',
        dataType: 'string',
        confidence: 0.95,
        isLowConfidence: false,
        confidenceThreshold: 0.85,
        pageNumber: 1,
        bbox: { x: 0.1, y: 0.2, width: 0.5, height: 0.03 },
        validationStatus: 'valid',
      },
      {
        fieldName: 'total_marks_obtained',
        label: 'Total Marks Obtained',
        value: 450,
        rawValue: '450',
        dataType: 'number',
        confidence: 0.92,
        isLowConfidence: false,
        confidenceThreshold: 0.85,
        pageNumber: 1,
        bbox: { x: 0.1, y: 0.4, width: 0.2, height: 0.03 },
        validationStatus: 'valid',
      },
    ],
    requiresReview: false,
    lowConfidenceCount: 0,
    missingRequiredCount: 0,
    validationWarnings: [],
    extractorVersion: '1.0.0',
    disclaimer:
      'OCR and internal consistency checks do not prove document authenticity. Authenticity can only come from an authorised issuing authority or trusted credential source.',
    createdAt: new Date('2026-11-01T10:00:00.000Z'),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should allow document owner (student) to retrieve extracted fields and verify disclaimer', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);
    vi.spyOn(ExtractionResultModel, 'findOne').mockResolvedValue(mockExtractionResult as any);

    const result = await extractionService.getExtractedFields(
      validDocId,
      mockOwnerId,
      UserRole.STUDENT
    );

    expect(result).toBeDefined();
    expect(result.publicId).toBe('doc_pub_extract_70');
    expect(result.detectedCategory).toBe(DocumentCategory.ACADEMIC_MARKSHEET);
    expect(result.overallConfidence).toBe(0.94);
    expect(result.fields).toHaveLength(2);
    expect(result.requiresReview).toBe(false);

    // Verify Core Authenticity Rule
    expect(result.disclaimer).toContain('OCR and internal consistency checks do not prove document authenticity');
  });

  it('should allow verification officer to view extracted fields for any student document', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);
    vi.spyOn(ExtractionResultModel, 'findOne').mockResolvedValue(mockExtractionResult as any);

    const result = await extractionService.getExtractedFields(
      validDocId,
      mockOfficerId,
      UserRole.VERIFICATION_OFFICER
    );

    expect(result).toBeDefined();
    expect(result.fields).toHaveLength(2);
  });

  it('should forbid a different student from accessing another user documents', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);

    await expect(
      extractionService.getExtractedFields(
        validDocId,
        mockOtherStudentId,
        UserRole.STUDENT
      )
    ).rejects.toThrow('You are not authorized to access this document');
  });

  it('should reject with EXTRACTION_NOT_STARTED if document has not reached extraction phase', async () => {
    const unextractedDoc = {
      ...mockDocument,
      status: DocumentStatus.OCR_COMPLETE,
    };
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(unextractedDoc as any);
    vi.spyOn(ExtractionResultModel, 'findOne').mockResolvedValue(null);

    await expect(
      extractionService.getExtractedFields(
        validDocId,
        mockOwnerId,
        UserRole.STUDENT
      )
    ).rejects.toThrow('Document has not yet reached field extraction phase');
  });

  it('should reject with EXTRACTION_IN_PROGRESS if document is currently extracting', async () => {
    const extractingDoc = {
      ...mockDocument,
      status: DocumentStatus.EXTRACTING,
    };
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(extractingDoc as any);
    vi.spyOn(ExtractionResultModel, 'findOne').mockResolvedValue(null);

    await expect(
      extractionService.getExtractedFields(
        validDocId,
        mockOwnerId,
        UserRole.STUDENT
      )
    ).rejects.toThrow('Document field extraction is currently in progress');
  });

  it('should throw 404 DOCUMENT_NOT_FOUND when document identifier does not exist', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(null);
    vi.spyOn(DocumentModel, 'findOne').mockResolvedValue(null);

    await expect(
      extractionService.getExtractedFields(
        'non_existent_id',
        mockOwnerId,
        UserRole.STUDENT
      )
    ).rejects.toThrow('Document not found');
  });
});
