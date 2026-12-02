import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import {
  DocumentCategory,
  DocumentStatus,
  UserRole,
  queryApplicationsSchema,
  queryScholarshipsSchema,
  type ScholarshipCriterion,
  type HypotheticalEvaluationInput,
} from '@certischolar/shared';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import {
  scholarshipRuleEngineService,
  type ResolvedStudentProfile,
} from '../services/scholarship-rule-engine.service.js';
import { applicationService } from '../services/application.service.js';
import { scholarshipService } from '../services/scholarship.service.js';
import { documentService } from '../services/document.service.js';
import { ScholarshipModel } from '../models/scholarship.model.js';
import { ScholarshipApplicationModel } from '../models/scholarship-application.model.js';
import { DocumentModel } from '../models/document.model.js';
import { AcademicCalculationModel } from '../models/academic-calculation.model.js';
import { ExtractionResultModel } from '../models/extraction-result.model.js';
import { ReviewRecordModel } from '../models/review-record.model.js';
import { VerificationResultModel } from '../models/verification-result.model.js';
import { VerificationRequestModel } from '../models/verification-request.model.js';
import { User } from '../models/user.model.js';
import { auditService } from '../services/audit.service.js';
import { Types } from 'mongoose';

describe('Module M8: Scholarship Rule Engine & Eligibility Evaluation', () => {
  const studentId = '507f1f77bcf86cd799439001';
  const otherStudentId = '507f1f77bcf86cd799439002';
  const officerId = '507f1f77bcf86cd799439003';
  const scholarshipId = '507f1f77bcf86cd799439050';

  const mockScholarship: any = {
    _id: new Types.ObjectId(scholarshipId),
    code: 'MERIT-MEANS-2026',
    name: 'Merit-cum-Means National Scholarship',
    description: 'Scholarship for meritorious students from low-income families.',
    fundingOrganization: 'Ministry of Education',
    category: 'Merit-cum-Means',
    grantAmount: 75000,
    academicYear: '2026-2027',
    applicationStartDate: new Date('2026-01-01'),
    applicationEndDate: new Date('2026-12-31'),
    maxRecipients: 100,
    currentAwardedCount: 5,
    isActive: true,
    rulesVersion: 1,
    criteria: [
      {
        criterionId: 'crit_pct',
        category: 'academic',
        name: 'Minimum Percentage',
        fieldPath: 'academic.percentage',
        operator: 'GTE',
        targetValue: 75,
        isMandatory: true,
        weight: 50,
      },
      {
        criterionId: 'crit_income',
        category: 'financial',
        name: 'Maximum Family Income',
        fieldPath: 'financial.annualIncome',
        operator: 'LTE',
        targetValue: 250000,
        isMandatory: true,
        weight: 50,
      },
    ],
    requiredDocumentCategories: [
      DocumentCategory.ACADEMIC_MARKSHEET,
      DocumentCategory.INCOME_CERTIFICATE,
    ],
    save: vi.fn().mockResolvedValue(true),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(auditService, 'createEntry').mockResolvedValue(undefined);
  });

  // =========================================================================
  // 1. Controlled Operator Logic
  // =========================================================================
  describe('Controlled Rule Operators', () => {
    it('evaluates GTE, LTE, GT, and LT numeric operators correctly', () => {
      const gteCriterion: ScholarshipCriterion = {
        criterionId: 'c1',
        category: 'academic',
        name: 'Percentage GTE 75',
        fieldPath: 'academic.percentage',
        operator: 'GTE',
        targetValue: 75,
        isMandatory: true,
      };

      const baseProfile: ResolvedStudentProfile = {
        studentId,
        studentName: 'Aarav Sharma',
        studentEmail: 'aarav@example.com',
        uploadedCategories: new Set([DocumentCategory.ACADEMIC_MARKSHEET]),
        categoryDocumentMap: new Map(),
        academic: { percentage: 80, isPassed: true, source: 'M6' },
        financial: { annualIncome: 200000, source: 'M5', isReviewed: true },
        demographic: { source: 'Profile' },
        verification: { source: 'M7' },
      };

      // GTE passes with 80 >= 75
      const eval1 = scholarshipRuleEngineService.evaluateCriterion(gteCriterion, baseProfile);
      expect(eval1.isSatisfied).toBe(true);
      expect(eval1.status).toBe('PASSED');
      expect(eval1.actualValue).toBe(80);

      // GTE passes boundary with 75 >= 75
      baseProfile.academic.percentage = 75;
      const evalBoundary = scholarshipRuleEngineService.evaluateCriterion(gteCriterion, baseProfile);
      expect(evalBoundary.isSatisfied).toBe(true);

      // GTE fails with 74.9 < 75
      baseProfile.academic.percentage = 74.9;
      const evalFail = scholarshipRuleEngineService.evaluateCriterion(gteCriterion, baseProfile);
      expect(evalFail.isSatisfied).toBe(false);
      expect(evalFail.status).toBe('FAILED');
    });

    it('evaluates IN and NOT_IN membership operators with case-insensitivity', () => {
      const inCriterion: ScholarshipCriterion = {
        criterionId: 'c_cat',
        category: 'demographic',
        name: 'Social Category',
        fieldPath: 'demographic.category',
        operator: 'IN',
        targetValue: ['OBC', 'SC', 'ST'],
        isMandatory: true,
      };

      const profile: ResolvedStudentProfile = {
        studentId,
        studentName: 'Student',
        studentEmail: 'student@example.com',
        uploadedCategories: new Set(),
        categoryDocumentMap: new Map(),
        academic: { source: 'None' },
        financial: { source: 'None', isReviewed: false },
        demographic: { category: 'obc', source: 'M4' },
        verification: { source: 'None' },
      };

      const evalMatch = scholarshipRuleEngineService.evaluateCriterion(inCriterion, profile);
      expect(evalMatch.isSatisfied).toBe(true);
      expect(evalMatch.status).toBe('PASSED');

      profile.demographic.category = 'GENERAL';
      const evalNoMatch = scholarshipRuleEngineService.evaluateCriterion(inCriterion, profile);
      expect(evalNoMatch.isSatisfied).toBe(false);
      expect(evalNoMatch.status).toBe('FAILED');
    });

    it('evaluates BOOLEAN_TRUE and BETWEEN operators', () => {
      const boolCriterion: ScholarshipCriterion = {
        criterionId: 'c_bool',
        category: 'academic',
        name: 'Passed All Subjects',
        fieldPath: 'academic.isPassed',
        operator: 'BOOLEAN_TRUE',
        targetValue: true,
        isMandatory: true,
      };

      const profile: ResolvedStudentProfile = {
        studentId,
        studentName: 'Student',
        studentEmail: 'student@example.com',
        uploadedCategories: new Set(),
        categoryDocumentMap: new Map(),
        academic: { isPassed: true, hasPassedAllSubjects: true, source: 'M6' },
        financial: { source: 'None', isReviewed: false },
        demographic: { source: 'None' },
        verification: { source: 'None' },
      };

      const boolResult = scholarshipRuleEngineService.evaluateCriterion(boolCriterion, profile);
      expect(boolResult.isSatisfied).toBe(true);
      expect(boolResult.status).toBe('PASSED');

      // BETWEEN operator
      const betweenCriterion: ScholarshipCriterion = {
        criterionId: 'c_between',
        category: 'academic',
        name: 'Percentage in 70-85 Range',
        fieldPath: 'academic.percentage',
        operator: 'BETWEEN',
        targetValue: [70, 85],
        isMandatory: true,
      };

      profile.academic.percentage = 78;
      const betweenResult = scholarshipRuleEngineService.evaluateCriterion(betweenCriterion, profile);
      expect(betweenResult.isSatisfied).toBe(true);

      profile.academic.percentage = 90;
      const outsideResult = scholarshipRuleEngineService.evaluateCriterion(betweenCriterion, profile);
      expect(outsideResult.isSatisfied).toBe(false);
    });
  });

  // =========================================================================
  // 2. Data Lineage & Authoritative Resolution
  // =========================================================================
  describe('Authoritative Intelligence & Missing Data Handling', () => {
    it('never defaults missing income to 0; reports MISSING_DATA and INCOMPLETE', () => {
      const profileWithoutIncome: ResolvedStudentProfile = {
        studentId,
        studentName: 'Student',
        studentEmail: 'student@example.com',
        uploadedCategories: new Set([DocumentCategory.ACADEMIC_MARKSHEET]),
        categoryDocumentMap: new Map([
          [DocumentCategory.ACADEMIC_MARKSHEET, { documentId: new Types.ObjectId(), status: DocumentStatus.STORED }],
        ]),
        academic: { percentage: 88, isPassed: true, source: 'M6' },
        financial: { source: 'No records found', isReviewed: false }, // annualIncome is undefined!
        demographic: { source: 'None' },
        verification: { source: 'None' },
      };

      const result = scholarshipRuleEngineService.evaluateScholarship(
        mockScholarship,
        profileWithoutIncome
      );

      // Must NOT evaluate missing income as <= 250000 (which would happen if 0 was used)
      const incomeEval = result.criteriaEvaluations.find((c) => c.criterionId === 'crit_income');
      expect(incomeEval).toBeDefined();
      expect(incomeEval?.status).toBe('MISSING_DATA');
      expect(incomeEval?.isSatisfied).toBe(false);
      expect(incomeEval?.actualValue).toBeNull();

      // Overall status must be INCOMPLETE
      expect(result.overallStatus).toBe('INCOMPLETE');
      expect(result.isAllMandatorySatisfied).toBe(false);
    });

    it('marks criteria as PENDING_REVIEW when marksheet is in M5 human review', () => {
      const profileInReview: ResolvedStudentProfile = {
        studentId,
        studentName: 'Student',
        studentEmail: 'student@example.com',
        uploadedCategories: new Set([DocumentCategory.ACADEMIC_MARKSHEET]),
        categoryDocumentMap: new Map([
          [
            DocumentCategory.ACADEMIC_MARKSHEET,
            { documentId: new Types.ObjectId(), status: DocumentStatus.REVIEW_PENDING },
          ],
        ]),
        academic: { source: 'Pending Review' }, // percentage is undefined while in review
        financial: { annualIncome: 180000, source: 'M4', isReviewed: false },
        demographic: { source: 'None' },
        verification: { source: 'None' },
      };

      const pctCriterion: ScholarshipCriterion = {
        criterionId: 'crit_pct',
        category: 'academic',
        name: 'Percentage',
        fieldPath: 'academic.percentage',
        operator: 'GTE',
        targetValue: 75,
        isMandatory: true,
      };

      const evalResult = scholarshipRuleEngineService.evaluateCriterion(pctCriterion, profileInReview);
      expect(evalResult.status).toBe('PENDING_REVIEW');
      expect(evalResult.explanation).toContain('human review (M5)');
    });

    it('handles monthly income conversion to annual (monthly * 12)', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue({
        firstName: 'Rohan',
        lastName: 'Sharma',
        email: 'rohan@example.com',
      } as any);

      vi.spyOn(DocumentModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          {
            _id: new Types.ObjectId(),
            owner: new Types.ObjectId(studentId),
            documentType: 'income_certificate',
            detectedCategory: DocumentCategory.INCOME_CERTIFICATE,
            status: DocumentStatus.STORED,
          },
        ]),
      } as any);

      vi.spyOn(AcademicCalculationModel, 'findOne').mockReturnValue({
        sort: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue({
            calculatedValues: { calculatedPercentage: 82.5, isPassed: true },
            overallStatus: 'consistent',
          }),
        }),
      } as any);

      vi.spyOn(ReviewRecordModel, 'findOne').mockReturnValue({
        lean: vi.fn().mockResolvedValue({
          fieldCorrections: [
            {
              fieldName: 'monthly_income',
              correctedValue: '15000', // ₹15,000 / month = ₹1,80,000 / year
              justification: 'Verified pay stub',
            },
          ],
        }),
      } as any);

      vi.spyOn(ExtractionResultModel, 'findOne').mockReturnValue({
        lean: vi.fn().mockResolvedValue(null),
      } as any);

      vi.spyOn(VerificationResultModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([]),
      } as any);

      vi.spyOn(VerificationRequestModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([]),
      } as any);

      const resolved = await scholarshipRuleEngineService.resolveStudentProfile(studentId);
      expect(resolved.financial.monthlyIncome).toBe(15000);
      expect(resolved.financial.annualIncome).toBe(180000);
      expect(resolved.financial.isReviewed).toBe(true);
      expect(resolved.financial.source).toContain('M5 Human Review');
    });
  });

  // =========================================================================
  // 3. Complete Scholarship Evaluation & Scoring
  // =========================================================================
  describe('Full Evaluation Workflow & Explainability', () => {
    it('evaluates complete scholarship as ELIGIBLE when all mandatory criteria pass', () => {
      const eligibleProfile: ResolvedStudentProfile = {
        studentId,
        studentName: 'Aarav Sharma',
        studentEmail: 'aarav@example.com',
        uploadedCategories: new Set([
          DocumentCategory.ACADEMIC_MARKSHEET,
          DocumentCategory.INCOME_CERTIFICATE,
        ]),
        categoryDocumentMap: new Map([
          [DocumentCategory.ACADEMIC_MARKSHEET, { documentId: new Types.ObjectId(), status: DocumentStatus.STORED }],
          [DocumentCategory.INCOME_CERTIFICATE, { documentId: new Types.ObjectId(), status: DocumentStatus.STORED }],
        ]),
        academic: { percentage: 85, isPassed: true, source: 'M6 Persisted Math' },
        financial: { annualIncome: 200000, source: 'M5 Human Review', isReviewed: true },
        demographic: { category: 'GENERAL', source: 'Profile' },
        verification: { marksheetVerified: true, incomeCertificateVerified: true, source: 'M7' },
      };

      const result = scholarshipRuleEngineService.evaluateScholarship(mockScholarship, eligibleProfile);

      expect(result.overallStatus).toBe('ELIGIBLE');
      expect(result.isAllMandatorySatisfied).toBe(true);
      expect(result.eligibilityScore).toBe(100);
      expect(result.criteriaEvaluations.length).toBe(4); // 2 explicit criteria + 2 document checks

      // Explainable breakdowns exist for every criterion
      for (const crit of result.criteriaEvaluations) {
        expect(crit.explanation).toBeTruthy();
        expect(crit.dataSource).toBeTruthy();
        expect(crit.status).toBe('PASSED');
      }
    });

    it('evaluates as NOT_ELIGIBLE when academic percentage is below threshold', () => {
      const ineligibleProfile: ResolvedStudentProfile = {
        studentId,
        studentName: 'Student',
        studentEmail: 'student@example.com',
        uploadedCategories: new Set([
          DocumentCategory.ACADEMIC_MARKSHEET,
          DocumentCategory.INCOME_CERTIFICATE,
        ]),
        categoryDocumentMap: new Map([
          [DocumentCategory.ACADEMIC_MARKSHEET, { documentId: new Types.ObjectId(), status: DocumentStatus.STORED }],
          [DocumentCategory.INCOME_CERTIFICATE, { documentId: new Types.ObjectId(), status: DocumentStatus.STORED }],
        ]),
        academic: { percentage: 68, isPassed: true, source: 'M6' }, // Below 75 requirement!
        financial: { annualIncome: 150000, source: 'M5', isReviewed: true },
        demographic: { source: 'Profile' },
        verification: { source: 'M7' },
      };

      const result = scholarshipRuleEngineService.evaluateScholarship(mockScholarship, ineligibleProfile);

      expect(result.overallStatus).toBe('NOT_ELIGIBLE');
      expect(result.isAllMandatorySatisfied).toBe(false);

      const failedCrit = result.criteriaEvaluations.find((c) => c.criterionId === 'crit_pct');
      expect(failedCrit?.status).toBe('FAILED');
      expect(failedCrit?.explanation).toContain('is below the required threshold of 75');
    });

    it('simulates hypothetical applicant in sandbox mode without touching database', () => {
      const hypotheticalInput: HypotheticalEvaluationInput = {
        academicPercentage: 92,
        annualIncome: 180000,
        hasMarksheet: true,
        hasIncomeCert: true,
        isIncomeVerified: true,
      };

      const result = scholarshipRuleEngineService.evaluateHypothetical(
        mockScholarship,
        hypotheticalInput
      );

      expect(result.overallStatus).toBe('ELIGIBLE');
      expect(result.eligibilityScore).toBe(100);
      expect(result.criteriaEvaluations[0]!.actualValue).toBe(92);
      expect(result.criteriaEvaluations[0]!.dataSource).toContain('Hypothetical Sandbox Input');
    });
  });

  // =========================================================================
  // 4. Application Service, Deduplication & Access Control
  // =========================================================================
  describe('Application Lifecycle & Permissions', () => {
    it('prevents duplicate scholarship applications for the same student', async () => {
      vi.spyOn(ScholarshipModel, 'findById').mockResolvedValue(mockScholarship);
      vi.spyOn(ScholarshipApplicationModel, 'findOne').mockResolvedValue({
        applicationNumber: 'APP-20261102-1234',
        scholarshipId: mockScholarship._id,
        studentId: new Types.ObjectId(studentId),
      } as any);

      await expect(
        applicationService.submitApplication(scholarshipId, studentId)
      ).rejects.toThrow(/already submitted an application/i);
    });

    it('enforces student tenant isolation on getApplicationById', async () => {
      const applicationDoc = {
        _id: new Types.ObjectId(),
        applicationNumber: 'APP-123',
        studentId: new Types.ObjectId(studentId),
        populate: vi.fn().mockReturnThis(),
      };

      vi.spyOn(ScholarshipApplicationModel, 'findById').mockReturnValue({
        populate: vi.fn().mockReturnValue({
          populate: vi.fn().mockResolvedValue(applicationDoc),
        }),
      } as any);

      // Student attempting to access other student's application must be forbidden
      await expect(
        applicationService.getApplicationById('some-app-id', otherStudentId, UserRole.STUDENT)
      ).rejects.toThrow(/not authorized to view another student/i);

      // Same student should succeed
      const allowed = await applicationService.getApplicationById(
        'some-app-id',
        studentId,
        UserRole.STUDENT
      );
      expect(allowed).toBeDefined();
    });

    it('serializes populated evaluationResultId into normalized evaluationResult on list and detail queries', async () => {
      const appObjId = new Types.ObjectId();
      const evalObjId = new Types.ObjectId();
      const mockEvalDoc = {
        _id: evalObjId,
        scholarshipId: mockScholarship._id,
        studentId: new Types.ObjectId(studentId),
        rulesVersion: 1,
        overallStatus: 'ELIGIBLE',
        eligibilityScore: 88,
        isAllMandatorySatisfied: true,
        criteriaEvaluations: [
          {
            criterionId: 'crit_pct',
            category: 'academic',
            name: 'Minimum Percentage',
            operator: 'GTE',
            targetValue: 75,
            actualValue: 86.33,
            isSatisfied: true,
            status: 'PASSED',
            dataSource: 'Academic Calculation',
            explanation: 'Percentage 86.33 meets >= 75',
          },
        ],
        evaluatedAt: new Date().toISOString(),
        disclaimer: 'Deterministic rule evaluation disclaimer',
      };

      const rawAppDoc = {
        _id: appObjId,
        applicationNumber: 'APP-20261128-9001',
        scholarshipId: { _id: mockScholarship._id, name: mockScholarship.name, code: mockScholarship.code },
        studentId: new Types.ObjectId(studentId),
        status: 'AWARDED',
        evaluationResultId: mockEvalDoc,
        toObject() {
          return { ...this };
        },
      };

      vi.spyOn(ScholarshipApplicationModel, 'find').mockReturnValue({
        populate: vi.fn().mockReturnValue({
          populate: vi.fn().mockReturnValue({
            sort: vi.fn().mockReturnValue({
              skip: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue([rawAppDoc]),
              }),
            }),
          }),
        }),
      } as any);
      vi.spyOn(ScholarshipApplicationModel, 'countDocuments').mockResolvedValue(1);

      const listRes = await applicationService.listApplications({}, studentId, UserRole.STUDENT);
      expect(listRes.applications).toHaveLength(1);
      expect(listRes.applications[0]!.id).toBe(appObjId.toString());
      expect(listRes.applications[0]!.evaluationResult).toBeDefined();
      expect(listRes.applications[0]!.evaluationResult!.eligibilityScore).toBe(88);
      expect(listRes.applications[0]!.evaluationResult!.criteriaEvaluations).toHaveLength(1);
      expect(listRes.applications[0]!.evaluationResultId).toBe(evalObjId.toString());

      vi.spyOn(ScholarshipApplicationModel, 'findById').mockReturnValue({
        populate: vi.fn().mockReturnValue({
          populate: vi.fn().mockResolvedValue(rawAppDoc),
        }),
      } as any);

      const detailRes = await applicationService.getApplicationById(
        appObjId.toString(),
        studentId,
        UserRole.STUDENT
      );
      expect(detailRes.id).toBe(appObjId.toString());
      expect(detailRes.evaluationResult?.eligibilityScore).toBe(88);
      expect(detailRes.evaluationResultId).toBe(evalObjId.toString());
    });

    it('records scholarship officer award decision and updates recipient count', async () => {
      const appObjId = new Types.ObjectId();
      const mockApplication = {
        _id: appObjId,
        applicationNumber: 'APP-AWARD-001',
        scholarshipId: mockScholarship._id,
        status: 'SUBMITTED',
        grantAmount: 75000,
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(ScholarshipApplicationModel, 'findById').mockResolvedValue(mockApplication as any);
      vi.spyOn(ScholarshipModel, 'findByIdAndUpdate').mockResolvedValue(mockScholarship as any);

      const decisionResult = await applicationService.decideApplication(
        appObjId.toString(),
        {
          status: 'AWARDED',
          remarks: 'Approved based on verified top rank academic marksheet and DigiLocker income certificate.',
          awardedAmount: 75000,
        },
        officerId
      );

      expect(decisionResult.status).toBe('AWARDED');
      expect((decisionResult as any).awardedAmount).toBe(75000);
      expect(ScholarshipModel.findByIdAndUpdate).toHaveBeenCalledWith(
        mockScholarship._id,
        { $inc: { currentAwardedCount: 1 } }
      );
      expect(auditService.createEntry).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // 5. Phase A: Officer Auth, Query Parsing, Scheme Save & Safe Document Deletion
  // =========================================================================
  describe('Phase A Scholarship Officer Auth, Query & Persistence Fixes', () => {
    it('parses activeOnly="false" query parameter cleanly without coercing to true', () => {
      const inactiveQuery = queryScholarshipsSchema.parse({ activeOnly: 'false' });
      const activeQuery = queryScholarshipsSchema.parse({ activeOnly: 'true' });
      const defaultQuery = queryScholarshipsSchema.parse({});

      expect(inactiveQuery.activeOnly).toBe(false);
      expect(activeQuery.activeOnly).toBe(true);
      expect(defaultQuery.activeOnly).toBe(true);
    });

    it('accepts PENDING_TRIAGE application status filter and queries SUBMITTED + UNDER_REVIEW', async () => {
      const parsed = queryApplicationsSchema.parse({ status: 'PENDING_TRIAGE' });
      expect(parsed.status).toBe('PENDING_TRIAGE');

      const findSpy = vi.spyOn(ScholarshipApplicationModel, 'find').mockReturnValue({
        populate: vi.fn().mockReturnValue({
          populate: vi.fn().mockReturnValue({
            sort: vi.fn().mockReturnValue({
              skip: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue([]),
              }),
            }),
          }),
        }),
      } as any);
      vi.spyOn(ScholarshipApplicationModel, 'countDocuments').mockResolvedValue(0);

      await applicationService.listApplications(
        { status: 'PENDING_TRIAGE', page: 1, limit: 20 },
        officerId,
        UserRole.SCHOLARSHIP_OFFICER
      );

      expect(findSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          status: { $in: ['SUBMITTED', 'UNDER_REVIEW'] },
        })
      );
    });

    it('persists scheme toggles & rule edits directly on Mongoose document instead of plain object', async () => {
      const saveFn = vi.fn().mockResolvedValue(true);
      const mutableDoc: any = {
        ...mockScholarship,
        isActive: true,
        rulesVersion: 1,
        save: saveFn,
        toObject() {
          return {
            _id: this._id,
            code: this.code,
            name: this.name,
            isActive: this.isActive,
            rulesVersion: this.rulesVersion,
            criteria: this.criteria,
          };
        },
      };

      vi.spyOn(ScholarshipModel, 'findOne').mockResolvedValue(mutableDoc);

      const toggled = await scholarshipService.toggleActive(
        scholarshipId,
        officerId,
        UserRole.SCHOLARSHIP_OFFICER
      );
      expect(saveFn).toHaveBeenCalledTimes(1);
      expect(toggled.isActive).toBe(false);
      expect((toggled as any).id).toBe(scholarshipId);

      const updated = await scholarshipService.updateScholarship(
        scholarshipId,
        {
          criteria: [
            ...mockScholarship.criteria,
            {
              criterionId: 'crit_pass',
              category: 'academic',
              name: 'Passed All Subjects',
              fieldPath: 'academic.hasPassedAllSubjects',
              operator: 'BOOLEAN_TRUE',
              targetValue: true,
              isMandatory: true,
            },
          ],
        },
        officerId,
        UserRole.SCHOLARSHIP_OFFICER
      );
      expect(saveFn).toHaveBeenCalledTimes(2);
      expect(updated.rulesVersion).toBe(2);
    });

    it('allows SCHOLARSHIP_OFFICER and ADMIN on scheme toggle HTTP route, forbids STUDENT & VERIFICATION_OFFICER', async () => {
      const app = createApp();
      const signToken = (id: string, role: UserRole, email: string) =>
        jwt.sign({ userId: id, role, email }, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });

      vi.spyOn(User, 'findById').mockImplementation(((id: string) => {
        if (id === officerId) {
          return Promise.resolve({
            _id: new Types.ObjectId(officerId),
            role: UserRole.SCHOLARSHIP_OFFICER,
            isActive: true,
          }) as any;
        }
        if (id === studentId) {
          return Promise.resolve({
            _id: new Types.ObjectId(studentId),
            role: UserRole.STUDENT,
            isActive: true,
          }) as any;
        }
        if (id === otherStudentId) {
          return Promise.resolve({
            _id: new Types.ObjectId(otherStudentId),
            role: UserRole.VERIFICATION_OFFICER,
            isActive: true,
          }) as any;
        }
        return Promise.resolve(null) as any;
      }) as any);

      vi.spyOn(scholarshipService, 'toggleActive').mockResolvedValue({
        ...mockScholarship,
        id: scholarshipId,
        isActive: false,
      });

      const scholarRes = await request(app)
        .patch(`/api/v1/scholarships/${scholarshipId}/toggle-active`)
        .set('Authorization', `Bearer ${signToken(officerId, UserRole.SCHOLARSHIP_OFFICER, 'sch@certischolar.com')}`);
      expect(scholarRes.status).toBe(200);

      const studentRes = await request(app)
        .patch(`/api/v1/scholarships/${scholarshipId}/toggle-active`)
        .set('Authorization', `Bearer ${signToken(studentId, UserRole.STUDENT, 'stu@certischolar.com')}`);
      expect(studentRes.status).toBe(403);

      const verifRes = await request(app)
        .patch(`/api/v1/scholarships/${scholarshipId}/toggle-active`)
        .set('Authorization', `Bearer ${signToken(otherStudentId, UserRole.VERIFICATION_OFFICER, 'ver@certischolar.com')}`);
      expect(verifRes.status).toBe(403);
    });

    it('forbids non-owner officers from deleting candidate documents while allowing owner or admin', async () => {
      const docOwnerId = new Types.ObjectId(studentId);
      const saveSpy = vi.fn().mockResolvedValue(true);
      const mockDoc: any = {
        _id: new Types.ObjectId(),
        publicId: 'doc_pub_12345',
        owner: docOwnerId,
        status: DocumentStatus.REVIEWED,
        save: saveSpy,
      };

      vi.spyOn(DocumentModel, 'findOne').mockResolvedValue(mockDoc);
      vi.spyOn(DocumentModel, 'updateMany').mockResolvedValue({ modifiedCount: 0 } as any);

      await expect(
        documentService.deleteDocument('doc_pub_12345', {
          _id: new Types.ObjectId(officerId),
          role: UserRole.SCHOLARSHIP_OFFICER,
        } as any)
      ).rejects.toThrow(/only the document owner or a system administrator/i);

      const ownerDeleteRes = await documentService.deleteDocument('doc_pub_12345', {
        _id: docOwnerId,
        role: UserRole.STUDENT,
      } as any);
      expect(ownerDeleteRes.message).toContain('deleted');
      expect(saveSpy).toHaveBeenCalledTimes(1);
    });
  });
});
