import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  DocumentStatus,
  DocumentCategory,
  UserRole,
  AuditAction,
} from '@certischolar/shared';
import { academicCalculationService } from '../services/academic-calculation.service.js';
import { DocumentModel } from '../models/document.model.js';
import { ExtractionResultModel } from '../models/extraction-result.model.js';
import { OcrResultModel } from '../models/ocr-result.model.js';
import { AcademicCalculationModel } from '../models/academic-calculation.model.js';
import { User } from '../models/user.model.js';
import { auditService } from '../services/audit.service.js';

describe('Module M6: Academic Calculation & Consistency Engine', () => {
  const mockStudentId = '507f1f77bcf86cd799439001';
  const mockOtherStudentId = '507f1f77bcf86cd799439002';
  const mockOfficerId = '507f1f77bcf86cd799439003';
  const validDocId = '507f1f77bcf86cd799439090';

  const mockDocument = {
    _id: validDocId,
    publicId: 'doc_pub_academic_90',
    owner: mockStudentId,
    originalFilename: 'class_xii_marksheet.pdf',
    documentType: 'marksheet',
    status: DocumentStatus.REVIEWED,
    detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
    save: vi.fn().mockResolvedValue(true),
  };

  const mockExtractionResult = {
    _id: '507f1f77bcf86cd799439091',
    documentId: validDocId,
    publicDocumentId: 'doc_pub_academic_90',
    detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
    fields: [
      {
        fieldName: 'candidate_name',
        label: 'Candidate Name',
        value: 'ROHAN VERMA',
        rawValue: 'ROHAN VERMA',
        dataType: 'string',
        confidence: 0.98,
        validationStatus: 'valid',
      },
      {
        fieldName: 'total_marks_obtained',
        label: 'Total Marks Obtained',
        value: 400,
        rawValue: '400',
        dataType: 'number',
        confidence: 0.99,
        validationStatus: 'valid',
      },
      {
        fieldName: 'maximum_marks',
        label: 'Maximum Marks',
        value: 500,
        rawValue: '500',
        dataType: 'number',
        confidence: 0.99,
        validationStatus: 'valid',
      },
      {
        fieldName: 'percentage',
        label: 'Declared Percentage',
        value: 92.5,
        rawValue: '92.5%',
        dataType: 'percentage',
        confidence: 0.95,
        validationStatus: 'invalid',
      },
      {
        fieldName: 'institution_name',
        label: 'Board Name',
        value: 'CENTRAL BOARD OF SECONDARY EDUCATION',
        rawValue: 'CBSE',
        dataType: 'string',
        confidence: 0.95,
      },
      {
        fieldName: 'examination_year',
        label: 'Passing Year',
        value: 2023,
        rawValue: '2023',
        dataType: 'number',
        confidence: 0.99,
      },
    ],
    corrections: [] as any[],
  };

  const mockOcrResult = {
    _id: '507f1f77bcf86cd799439092',
    documentId: validDocId,
    full_text: `CENTRAL BOARD OF SECONDARY EDUCATION
Candidate Name: ROHAN VERMA
Roll No: 88776655
041 Mathematics 95 / 100 A1
042 Physics 80 / 100 A2
043 Chemistry 75 / 100 B1
083 Computer Science 90 / 100 A1
301 English Core 60 / 100 B2
Total Marks Obtained: 400 / 500
Percentage: 92.50%
Division: First Division`,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(auditService, 'createEntry').mockResolvedValue({} as any);
    vi.spyOn(AcademicCalculationModel, 'find').mockReturnValue({
      sort: vi.fn().mockResolvedValue([]),
    } as any);
  });

  it('should accurately compute percentage from obtained and maximum marks with 2 decimal precision', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);
    vi.spyOn(ExtractionResultModel, 'findOne').mockResolvedValue(mockExtractionResult as any);
    vi.spyOn(OcrResultModel, 'findOne').mockResolvedValue(mockOcrResult as any);
    vi.spyOn(AcademicCalculationModel, 'findOne').mockResolvedValue(null);

    const createdDoc = {
      _id: '507f1f77bcf86cd799439093',
      documentId: validDocId,
      publicDocumentId: 'doc_pub_academic_90',
      studentId: mockStudentId,
      institutionName: 'CENTRAL BOARD OF SECONDARY EDUCATION',
      examinationYear: 2023,
      authoritativeInputs: [],
      calculatedValues: {
        totalMarksObtained: 400,
        maximumMarks: 500,
        calculatedPercentage: 80.0,
        declaredPercentage: 92.5,
        percentageDiscrepancy: 12.5,
      },
      subjects: [],
      consistencyChecks: [],
      crossDocumentChecks: [],
      overallStatus: 'discrepancy_detected',
      requiresReview: true,
      disclaimer: 'Calculations reflect internal mathematical consistency.',
      calculatedAt: new Date(),
    };
    vi.spyOn(AcademicCalculationModel, 'create').mockResolvedValue(createdDoc as any);

    const result = await academicCalculationService.calculateForDocument(
      validDocId,
      mockOfficerId,
      UserRole.VERIFICATION_OFFICER
    );

    expect(result).toBeDefined();
    expect(result.calculatedValues.totalMarksObtained).toBe(400);
    expect(result.calculatedValues.maximumMarks).toBe(500);
    expect(result.calculatedValues.calculatedPercentage).toBe(80.0);
    expect(result.calculatedValues.percentageDiscrepancy).toBe(12.5);
    expect(result.overallStatus).toBe('discrepancy_detected');
    expect(result.requiresReview).toBe(true);
  });

  it('should flag arithmetic discrepancy when declared percentage diverges from recomputed marks ratio', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);
    vi.spyOn(ExtractionResultModel, 'findOne').mockResolvedValue(mockExtractionResult as any);
    vi.spyOn(OcrResultModel, 'findOne').mockResolvedValue(mockOcrResult as any);
    vi.spyOn(AcademicCalculationModel, 'findOne').mockResolvedValue(null);

    let savedChecks: any[] = [];
    vi.spyOn(AcademicCalculationModel, 'create').mockImplementation((data: any) => {
      savedChecks = data.consistencyChecks;
      return {
        ...data,
        _id: '507f1f77bcf86cd799439093',
        calculatedAt: new Date(),
      } as any;
    });

    await academicCalculationService.calculateForDocument(
      validDocId,
      mockOfficerId,
      UserRole.VERIFICATION_OFFICER
    );

    const pctCheck = savedChecks.find((c) => c.ruleId === 'MATH_PERCENTAGE_CONSISTENCY');
    expect(pctCheck).toBeDefined();
    expect(pctCheck.status).toBe('FAIL');
    expect(pctCheck.severity).toBe('critical');
    expect(pctCheck.expectedValue).toBe('80%');
    expect(pctCheck.observedValue).toBe('92.5%');
    expect(pctCheck.requiresReview).toBe(true);

    expect(auditService.createEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        action: AuditAction.ACADEMIC_CALCULATION_DISCREPANCY_FLAGGED,
      })
    );
  });

  it('should correctly prioritize M5 human review corrections over M4 extraction results', async () => {
    // Simulate an M5 review where the officer corrected percentage from 92.5 to 80.0
    const extractionWithM5Correction = {
      ...mockExtractionResult,
      corrections: [
        {
          fieldName: 'percentage',
          previousValue: 92.5,
          correctedValue: 80.0,
          justification: 'Discrepancy resolved: Claimed 92.5% corrected to verified 400/500 = 80.00%',
          correctedBy: mockOfficerId,
          correctedAt: new Date(),
        },
      ],
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);
    vi.spyOn(ExtractionResultModel, 'findOne').mockResolvedValue(extractionWithM5Correction as any);
    vi.spyOn(OcrResultModel, 'findOne').mockResolvedValue(mockOcrResult as any);
    vi.spyOn(AcademicCalculationModel, 'findOne').mockResolvedValue(null);

    let savedData: any = null;
    vi.spyOn(AcademicCalculationModel, 'create').mockImplementation((data: any) => {
      savedData = data;
      return {
        ...data,
        _id: '507f1f77bcf86cd799439093',
        calculatedAt: new Date(),
      } as any;
    });

    await academicCalculationService.calculateForDocument(
      validDocId,
      mockOfficerId,
      UserRole.VERIFICATION_OFFICER
    );

    expect(savedData).toBeDefined();
    // Authoritative inputs should reflect M5 correction
    const pctInput = savedData.authoritativeInputs.find((i: any) => i.fieldName === 'percentage');
    expect(pctInput.value).toBe(80.0);
    expect(pctInput.source).toBe('m5_correction');

    // Percentage check should now PASS with 0% discrepancy
    const pctCheck = savedData.consistencyChecks.find((c: any) => c.ruleId === 'MATH_PERCENTAGE_CONSISTENCY');
    expect(pctCheck.status).toBe('PASS');
    expect(savedData.overallStatus).toBe('passed');
  });

  it('should detect invalid marks bounds when obtained marks exceed maximum marks', async () => {
    const invalidMarksExtraction = {
      ...mockExtractionResult,
      fields: mockExtractionResult.fields.map((f) =>
        f.fieldName === 'total_marks_obtained' ? { ...f, value: 550 } : f
      ),
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);
    vi.spyOn(ExtractionResultModel, 'findOne').mockResolvedValue(invalidMarksExtraction as any);
    vi.spyOn(OcrResultModel, 'findOne').mockResolvedValue(mockOcrResult as any);
    vi.spyOn(AcademicCalculationModel, 'findOne').mockResolvedValue(null);

    let savedData: any = null;
    vi.spyOn(AcademicCalculationModel, 'create').mockImplementation((data: any) => {
      savedData = data;
      return { ...data, _id: '507f1f77bcf86cd799439093', calculatedAt: new Date() } as any;
    });

    await academicCalculationService.calculateForDocument(
      validDocId,
      mockOfficerId,
      UserRole.VERIFICATION_OFFICER
    );

    const boundsCheck = savedData.consistencyChecks.find((c: any) => c.ruleId === 'MATH_OBTAINED_LTE_MAX');
    expect(boundsCheck).toBeDefined();
    expect(boundsCheck.status).toBe('FAIL');
    expect(boundsCheck.observedValue).toBe('550');
    expect(boundsCheck.expectedValue).toBe('<= 500');
  });

  it('should compute credit-weighted SGPA when credits and grade points are provided', async () => {
    const semesterTranscriptOcr = {
      _id: '507f1f77bcf86cd799439094',
      documentId: validDocId,
      full_text: `UNIVERSITY OF TECHNOLOGY
Candidate Name: ROHAN VERMA
Semester III Grade Card
CS301 Data Structures Credits: 4 Grade Point: 9
CS302 Computer Networks Credits: 4 Grade Point: 8
CS303 Discrete Mathematics Credits: 3 Grade Point: 7
CS304 Operating Systems Credits: 4 Grade Point: 8
CS305 Web Technologies Credits: 3 Grade Point: 10`,
    };

    const semesterExtraction = {
      _id: '507f1f77bcf86cd799439095',
      documentId: validDocId,
      detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
      fields: [
        { fieldName: 'candidate_name', value: 'ROHAN VERMA', confidence: 0.99 },
        { fieldName: 'institution_name', value: 'UNIVERSITY OF TECHNOLOGY', confidence: 0.95 },
      ],
      corrections: [],
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);
    vi.spyOn(ExtractionResultModel, 'findOne').mockResolvedValue(semesterExtraction as any);
    vi.spyOn(OcrResultModel, 'findOne').mockResolvedValue(semesterTranscriptOcr as any);
    vi.spyOn(AcademicCalculationModel, 'findOne').mockResolvedValue(null);

    let savedData: any = null;
    vi.spyOn(AcademicCalculationModel, 'create').mockImplementation((data: any) => {
      savedData = data;
      return { ...data, _id: '507f1f77bcf86cd799439093', calculatedAt: new Date() } as any;
    });

    await academicCalculationService.calculateForDocument(
      validDocId,
      mockOfficerId,
      UserRole.VERIFICATION_OFFICER
    );

    // Sum Credits: 4 + 4 + 3 + 4 + 3 = 18
    // Weighted Points: (4*9) + (4*8) + (3*7) + (4*8) + (3*10) = 36 + 32 + 21 + 32 + 30 = 151
    // SGPA: 151 / 18 = 8.3888... -> 8.39
    expect(savedData.subjects.length).toBe(5);
    expect(savedData.calculatedValues.sgpa).toBe(8.39);
  });

  it('should perform cross-document timeline and candidate name verification for a student', async () => {
    const studentUser = {
      _id: mockStudentId,
      firstName: 'Rohan',
      lastName: 'Verma',
      email: 'rohan@student.edu',
    };
    vi.spyOn(User, 'findById').mockResolvedValue(studentUser as any);

    const docA = {
      _id: '507f1f77bcf86cd799439090',
      publicId: 'doc_class_x',
      owner: mockStudentId,
      originalFilename: 'class_x_marksheet.pdf',
      detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
    };
    const docB = {
      _id: '507f1f77bcf86cd799439099',
      publicId: 'doc_class_xii',
      owner: mockStudentId,
      originalFilename: 'class_xii_marksheet.pdf',
      detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
    };

    vi.spyOn(DocumentModel, 'find').mockReturnValue({
      sort: vi.fn().mockResolvedValue([docA, docB]),
    } as any);

    const calcA = {
      documentId: docA._id,
      institutionName: 'CBSE',
      examinationYear: 2021,
      calculatedValues: { calculatedPercentage: 85.0 },
      overallStatus: 'passed',
    };
    const calcB = {
      documentId: docB._id,
      institutionName: 'CBSE',
      examinationYear: 2023,
      calculatedValues: { calculatedPercentage: 80.0 },
      overallStatus: 'passed',
    };

    vi.spyOn(AcademicCalculationModel, 'find').mockResolvedValue([calcA, calcB] as any);

    const summary = await academicCalculationService.getStudentAcademicSummary(
      mockStudentId,
      mockOfficerId,
      UserRole.VERIFICATION_OFFICER
    );

    expect(summary.totalAcademicDocuments).toBe(2);
    expect(summary.progressionChecks.length).toBeGreaterThan(0);
    const timelineCheck = summary.progressionChecks.find((c) => c.ruleId === 'CROSS_DOC_YEAR_SEQUENCE');
    expect(timelineCheck?.status).toBe('PASS');
    expect(summary.overallAcademicStatus).toBe('passed');
  });

  it('should reject unauthorized students attempting to access other students academic calculations', async () => {
    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);

    await expect(
      academicCalculationService.getCalculation(validDocId, mockOtherStudentId, UserRole.STUDENT)
    ).rejects.toThrow(/You are not authorized to view academic calculations/);
  });

  it('should parse multi-page university transcripts and ignore eligibility rule % noise in fallback', async () => {
    const multiPageTranscriptOcr = {
      _id: '507f1f77bcf86cd799439098',
      documentId: validDocId,
      full_text: 'UNIVERSITY TRANSCRIPT Minimum 33% attendance required',
      pages: [
        {
          page_number: 1,
          width: 800,
          height: 1120,
          text: 'SEMESTER I',
          lines: [
            {
              text: 'COURSE TITLE CR GRADE',
              confidence: 0.99,
              bbox: { x: 0.1, y: 0.2, width: 0.8, height: 0.02 },
              words: [
                { text: 'CR', confidence: 0.99, bbox: { x: 0.6, y: 0.2, width: 0.05, height: 0.02 } },
                { text: 'GRADE', confidence: 0.99, bbox: { x: 0.78, y: 0.2, width: 0.08, height: 0.02 } },
              ],
            },
            {
              text: 'CSE101 Programming 4 O',
              confidence: 0.98,
              bbox: { x: 0.1, y: 0.3, width: 0.75, height: 0.02 },
              words: [
                { text: 'CSE101', confidence: 0.98, bbox: { x: 0.1, y: 0.3, width: 0.1, height: 0.02 } },
                { text: 'Programming', confidence: 0.98, bbox: { x: 0.22, y: 0.3, width: 0.2, height: 0.02 } },
                { text: '4', confidence: 0.98, bbox: { x: 0.6, y: 0.3, width: 0.03, height: 0.02 } },
                { text: 'O', confidence: 0.98, bbox: { x: 0.79, y: 0.3, width: 0.03, height: 0.02 } },
              ],
            },
            {
              text: 'CSE102 Data Structures 3 A+',
              confidence: 0.98,
              bbox: { x: 0.1, y: 0.35, width: 0.75, height: 0.02 },
              words: [
                { text: 'CSE102', confidence: 0.98, bbox: { x: 0.1, y: 0.35, width: 0.1, height: 0.02 } },
                { text: 'Data Structures', confidence: 0.98, bbox: { x: 0.22, y: 0.35, width: 0.25, height: 0.02 } },
                { text: '3', confidence: 0.98, bbox: { x: 0.6, y: 0.35, width: 0.03, height: 0.02 } },
                { text: 'A+', confidence: 0.98, bbox: { x: 0.79, y: 0.35, width: 0.04, height: 0.02 } },
              ],
            },
          ],
        },
        {
          page_number: 2,
          width: 800,
          height: 1120,
          text: 'SEMESTER II',
          lines: [
            {
              text: 'MTH201 Discrete Math 3 A',
              confidence: 0.98,
              bbox: { x: 0.1, y: 0.3, width: 0.75, height: 0.02 },
              words: [
                { text: 'MTH201', confidence: 0.98, bbox: { x: 0.1, y: 0.3, width: 0.1, height: 0.02 } },
                { text: 'Discrete Math', confidence: 0.98, bbox: { x: 0.22, y: 0.3, width: 0.22, height: 0.02 } },
                { text: '3', confidence: 0.98, bbox: { x: 0.6, y: 0.3, width: 0.03, height: 0.02 } },
                { text: 'A', confidence: 0.98, bbox: { x: 0.79, y: 0.3, width: 0.03, height: 0.02 } },
              ],
            },
          ],
        },
      ],
    };

    const uniExtraction = {
      _id: '507f1f77bcf86cd799439099',
      documentId: validDocId,
      detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
      fields: [{ fieldName: 'candidate_name', value: 'ROHAN VERMA', confidence: 0.99 }],
      corrections: [],
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);
    vi.spyOn(ExtractionResultModel, 'findOne').mockResolvedValue(uniExtraction as any);
    vi.spyOn(OcrResultModel, 'findOne').mockResolvedValue(multiPageTranscriptOcr as any);
    vi.spyOn(AcademicCalculationModel, 'findOne').mockResolvedValue(null);

    let savedData: any = null;
    vi.spyOn(AcademicCalculationModel, 'create').mockImplementation((data: any) => {
      savedData = data;
      return { ...data, _id: '507f1f77bcf86cd799439093', calculatedAt: new Date() } as any;
    });

    await academicCalculationService.calculateForDocument(
      validDocId,
      mockOfficerId,
      UserRole.VERIFICATION_OFFICER
    );

    expect(savedData.subjects).toHaveLength(3);
    // (4*10 + 3*9 + 3*8) / 10 = 91 / 10 = 9.10
    expect(savedData.calculatedValues.sgpa).toBe(9.1);
    expect(savedData.calculatedValues.declaredPercentage).toBeUndefined();
  });

  it('should preserve decimal precision for equivalent percentage transcripts without false rounding warnings', async () => {
    const lpuExtraction = {
      _id: '507f1f77bcf86cd799439100',
      documentId: validDocId,
      detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
      fields: [
        { fieldName: 'candidate_name', value: 'VAIBHAVTYAGI', confidence: 0.99 },
        { fieldName: 'institution_name', value: 'LOVELY PROFESSIONAL UNIVERSITY', confidence: 0.99 },
        { fieldName: 'examination_year', value: 2024, confidence: 0.96 },
        { fieldName: 'total_marks_obtained', value: 96.2, rawValue: '96.20', confidence: 0.99 },
        { fieldName: 'maximum_marks', value: 100, rawValue: '100', confidence: 0.99 },
        { fieldName: 'percentage', value: 96.2, rawValue: '96.20', confidence: 0.99 },
        { fieldName: 'division_or_grade', value: 'FIRST DIVISION WITH DISTINCTION', confidence: 0.9 },
      ],
      corrections: [],
    };
    const lpuOcr = {
      _id: '507f1f77bcf86cd799439101',
      documentId: validDocId,
      full_text: 'LOVELY PROFESSIONAL UNIVERSITY\nTGPA: 9.62\nEquivalent percentage: 96.20%',
      pages: [],
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);
    vi.spyOn(ExtractionResultModel, 'findOne').mockResolvedValue(lpuExtraction as any);
    vi.spyOn(OcrResultModel, 'findOne').mockResolvedValue(lpuOcr as any);
    vi.spyOn(AcademicCalculationModel, 'findOne').mockResolvedValue(null);

    let savedData: any = null;
    vi.spyOn(AcademicCalculationModel, 'create').mockImplementation((data: any) => {
      savedData = data;
      return { ...data, _id: '507f1f77bcf86cd799439102', calculatedAt: new Date() } as any;
    });

    await academicCalculationService.calculateForDocument(
      validDocId,
      mockOfficerId,
      UserRole.VERIFICATION_OFFICER
    );

    expect(savedData.calculatedValues.totalMarksObtained).toBe(96.2);
    expect(savedData.calculatedValues.maximumMarks).toBe(100);
    expect(savedData.calculatedValues.calculatedPercentage).toBe(96.2);
    expect(savedData.calculatedValues.declaredPercentage).toBe(96.2);
    expect(savedData.calculatedValues.percentageDiscrepancy).toBe(0);
    const pctCheck = savedData.consistencyChecks.find(
      (c: any) => c.ruleId === 'MATH_PERCENTAGE_CONSISTENCY'
    );
    expect(pctCheck?.status).toBe('PASS');
    expect(savedData.overallStatus).toBe('passed');
    expect(savedData.requiresReview).toBe(false);
  });

  it('should not round fallback totalMarksObtained when marks fields are absent on declared percentage transcripts', async () => {
    const pctOnlyExtraction = {
      _id: '507f1f77bcf86cd799439103',
      documentId: validDocId,
      detectedCategory: DocumentCategory.ACADEMIC_MARKSHEET,
      fields: [
        { fieldName: 'candidate_name', value: 'VAIBHAV TYAGI', confidence: 0.99 },
        { fieldName: 'institution_name', value: 'LOVELY PROFESSIONAL UNIVERSITY', confidence: 0.99 },
        { fieldName: 'percentage', value: 96.2, rawValue: '96.20', confidence: 0.99 },
      ],
      corrections: [],
    };
    const pctOnlyOcr = {
      _id: '507f1f77bcf86cd799439104',
      documentId: validDocId,
      full_text: 'LOVELY PROFESSIONAL UNIVERSITY\nEquivalent percentage: 96.20%',
      pages: [],
    };

    vi.spyOn(DocumentModel, 'findById').mockResolvedValue(mockDocument as any);
    vi.spyOn(ExtractionResultModel, 'findOne').mockResolvedValue(pctOnlyExtraction as any);
    vi.spyOn(OcrResultModel, 'findOne').mockResolvedValue(pctOnlyOcr as any);
    vi.spyOn(AcademicCalculationModel, 'findOne').mockResolvedValue(null);

    let savedData: any = null;
    vi.spyOn(AcademicCalculationModel, 'create').mockImplementation((data: any) => {
      savedData = data;
      return { ...data, _id: '507f1f77bcf86cd799439105', calculatedAt: new Date() } as any;
    });

    await academicCalculationService.calculateForDocument(
      validDocId,
      mockOfficerId,
      UserRole.VERIFICATION_OFFICER
    );

    expect(savedData.calculatedValues.totalMarksObtained).toBe(96.2);
    expect(savedData.calculatedValues.maximumMarks).toBe(100);
    expect(savedData.calculatedValues.calculatedPercentage).toBe(96.2);
    expect(savedData.calculatedValues.percentageDiscrepancy).toBe(0);
    expect(savedData.overallStatus).toBe('passed');
  });
});
