import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Types } from 'mongoose';
import {
  DocumentCategory,
  DocumentStatus,
  AuditAction,
} from '@certischolar/shared';
import { RecommendationEngineService } from '../services/recommendation-engine.service.js';
import { RecommendationService } from '../services/recommendation.service.js';
import { ScholarshipModel } from '../models/scholarship.model.js';
import { ScholarshipApplicationModel } from '../models/scholarship-application.model.js';
import { RecommendationBatchModel } from '../models/recommendation.model.js';
import { ScholarshipRuleEngineService } from '../services/scholarship-rule-engine.service.js';
import { auditService } from '../services/audit.service.js';

describe('Module M9: Explainable Scholarship Recommendation Engine', () => {
  const studentId = '507f1f77bcf86cd799439001';

  const mockScholarshipMerit: any = {
    _id: new Types.ObjectId('507f1f77bcf86cd799439050'),
    code: 'MERIT-MEANS-2026',
    name: 'Merit-cum-Means National Scholarship',
    description: 'Scholarship for meritorious students from low-income families.',
    fundingOrganization: 'Ministry of Education',
    category: 'Merit-cum-Means',
    grantAmount: 75000,
    academicYear: '2026-2027',
    applicationStartDate: new Date('2026-01-01'),
    applicationEndDate: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000), // 20 days left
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
  };

  const mockScholarshipTech: any = {
    _id: new Types.ObjectId('507f1f77bcf86cd799439051'),
    code: 'TECH-EXCEL-2026',
    name: 'National Technical Excellence Fellowship',
    description: 'Prestigious award for top engineering candidates.',
    fundingOrganization: 'Science Foundation',
    category: 'Merit',
    grantAmount: 120000,
    academicYear: '2026-2027',
    applicationStartDate: new Date('2026-01-01'),
    applicationEndDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000), // 60 days left
    maxRecipients: 50,
    currentAwardedCount: 2,
    isActive: true,
    rulesVersion: 1,
    criteria: [
      {
        criterionId: 'crit_high_pct',
        category: 'academic',
        name: 'Honours Marks',
        fieldPath: 'academic.percentage',
        operator: 'GTE',
        targetValue: 85,
        isMandatory: true,
        weight: 100,
      },
    ],
    requiredDocumentCategories: [DocumentCategory.ACADEMIC_MARKSHEET],
  };

  const mockScholarshipNeed: any = {
    _id: new Types.ObjectId('507f1f77bcf86cd799439052'),
    code: 'OPPORTUNITY-GRANT-2026',
    name: 'Higher Education Opportunity Grant',
    description: 'Need-based grant for low income families.',
    fundingOrganization: 'Higher Ed Department',
    category: 'Need-based',
    grantAmount: 50000,
    academicYear: '2026-2027',
    applicationStartDate: new Date('2026-01-01'),
    applicationEndDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000), // 5 days left (urgent!)
    maxRecipients: 200,
    currentAwardedCount: 10,
    isActive: true,
    rulesVersion: 1,
    criteria: [
      {
        criterionId: 'crit_need_income',
        category: 'financial',
        name: 'Low Income Cap',
        fieldPath: 'financial.annualIncome',
        operator: 'LTE',
        targetValue: 180000,
        isMandatory: true,
        weight: 100,
      },
    ],
    requiredDocumentCategories: [DocumentCategory.INCOME_CERTIFICATE],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(auditService, 'createEntry').mockResolvedValue(undefined);
  });

  describe('1. Deterministic Multi-Factor Ranking & Categorization', () => {
    it('classifies eligible high-scoring profile as STRONG_MATCH and outranks partial matches', async () => {
      const engine = new RecommendationEngineService();

      // Mock student profile with 80% marks and 120,000 INR income
      vi.spyOn(ScholarshipRuleEngineService.prototype, 'resolveStudentProfile').mockResolvedValue({
        studentId,
        studentName: 'Aarav Sharma',
        studentEmail: 'student@certischolar.com',
        uploadedCategories: new Set([
          DocumentCategory.ACADEMIC_MARKSHEET,
          DocumentCategory.INCOME_CERTIFICATE,
        ]),
        categoryDocumentMap: new Map([
          [DocumentCategory.ACADEMIC_MARKSHEET, { documentId: new Types.ObjectId(), status: DocumentStatus.STORED }],
          [DocumentCategory.INCOME_CERTIFICATE, { documentId: new Types.ObjectId(), status: DocumentStatus.STORED }],
        ]),
        academic: {
          percentage: 80,
          isPassed: true,
          source: 'M6 Academic Consistency Engine',
        },
        financial: {
          annualIncome: 120000,
          source: 'M4 Extraction Result (99% confidence)',
          isReviewed: true,
        },
        demographic: {
          source: 'Default',
        },
        verification: {
          marksheetVerified: true,
          incomeCertificateVerified: true,
          source: 'M7 Verification Adapter',
        },
      });

      vi.spyOn(ScholarshipModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([mockScholarshipMerit, mockScholarshipTech, mockScholarshipNeed]),
      } as any);

      vi.spyOn(ScholarshipApplicationModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([]),
      } as any);

      const result = await engine.generateRecommendations(studentId);

      expect(result.recommendations.length).toBe(3);

      // Merit-cum-Means: 80% >= 75% AND 120k <= 250k -> ELIGIBLE, Score 100 -> STRONG_MATCH
      const meritRec = result.recommendations.find((r) => r.scholarshipCode === 'MERIT-MEANS-2026')!;
      expect(meritRec.recommendationCategory).toBe('STRONG_MATCH');
      expect(meritRec.m8EligibilityStatus).toBe('ELIGIBLE');
      expect(meritRec.nextRecommendedAction.actionType).toBe('APPLY_NOW');

      // Opportunity Grant: 120k <= 180k -> ELIGIBLE, Score 100 -> STRONG_MATCH
      const needRec = result.recommendations.find((r) => r.scholarshipCode === 'OPPORTUNITY-GRANT-2026')!;
      expect(needRec.recommendationCategory).toBe('STRONG_MATCH');

      // Tech Excel: 80% < 85% -> NOT_ELIGIBLE (Failed mandatory)
      const techRec = result.recommendations.find((r) => r.scholarshipCode === 'TECH-EXCEL-2026')!;
      expect(techRec.recommendationCategory).toBe('NOT_ELIGIBLE');
      expect(techRec.m8EligibilityStatus).toBe('NOT_ELIGIBLE');

      // Ranking assertion: STRONG_MATCH items must rank ahead of NOT_ELIGIBLE items
      expect(meritRec.rank).toBeLessThan(techRec.rank);
      expect(needRec.rank).toBeLessThan(techRec.rank);
    });

    it('strictly ensures ranking NEVER overrides M8 ineligibility (M8 Authoritative Rule)', async () => {
      const engine = new RecommendationEngineService();

      vi.spyOn(ScholarshipRuleEngineService.prototype, 'resolveStudentProfile').mockResolvedValue({
        studentId,
        studentName: 'Aarav Sharma',
        studentEmail: 'student@certischolar.com',
        uploadedCategories: new Set([DocumentCategory.ACADEMIC_MARKSHEET]),
        categoryDocumentMap: new Map(),
        academic: {
          percentage: 60, // Below 85% requirement
          isPassed: true,
          source: 'M6 Academic Engine',
        },
        financial: { source: 'None', isReviewed: false },
        demographic: { source: 'Default' },
        verification: { source: 'None' },
      });

      vi.spyOn(ScholarshipModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([mockScholarshipTech]),
      } as any);

      vi.spyOn(ScholarshipApplicationModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([]),
      } as any);

      const result = await engine.generateRecommendations(studentId);
      const rec = result.recommendations[0]!;

      // Even if grant amount is ₹1,20,000, category MUST remain NOT_ELIGIBLE
      expect(rec.recommendationCategory).toBe('NOT_ELIGIBLE');
      expect(rec.m8EligibilityStatus).toBe('NOT_ELIGIBLE');
      expect(rec.failedMandatoryFactors.length).toBeGreaterThan(0);
      expect(rec.failedMandatoryFactors[0]!.title).toBe('Honours Marks');
      expect(rec.nextRecommendedAction.actionType).toBe('EXPLORE_OTHERS');
    });
  });

  describe('2. Application Awareness & Duplicate Prevention', () => {
    it('classifies existing submitted application as ALREADY_APPLIED with status tracker link', async () => {
      const engine = new RecommendationEngineService();

      vi.spyOn(ScholarshipRuleEngineService.prototype, 'resolveStudentProfile').mockResolvedValue({
        studentId,
        studentName: 'Aarav Sharma',
        studentEmail: 'student@certischolar.com',
        uploadedCategories: new Set([
          DocumentCategory.ACADEMIC_MARKSHEET,
          DocumentCategory.INCOME_CERTIFICATE,
        ]),
        categoryDocumentMap: new Map([
          [DocumentCategory.ACADEMIC_MARKSHEET, { documentId: new Types.ObjectId(), status: DocumentStatus.STORED }],
          [DocumentCategory.INCOME_CERTIFICATE, { documentId: new Types.ObjectId(), status: DocumentStatus.STORED }],
        ]),
        academic: { percentage: 85, isPassed: true, source: 'M6' },
        financial: { annualIncome: 100000, isReviewed: true, source: 'M5' },
        demographic: { source: 'Default' },
        verification: { source: 'M7' },
      });

      vi.spyOn(ScholarshipModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([mockScholarshipMerit]),
      } as any);

      // Student has already submitted an application
      vi.spyOn(ScholarshipApplicationModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          {
            _id: new Types.ObjectId('607f1f77bcf86cd799439099'),
            scholarshipId: mockScholarshipMerit._id,
            studentId: new Types.ObjectId(studentId),
            status: 'UNDER_REVIEW',
            applicationNumber: 'APP-20261102-1234',
          },
        ]),
      } as any);

      const result = await engine.generateRecommendations(studentId);
      const rec = result.recommendations[0]!;

      expect(rec.recommendationCategory).toBe('ALREADY_APPLIED');
      expect(rec.existingApplicationId).toBe('607f1f77bcf86cd799439099');
      expect(rec.existingApplicationStatus).toBe('UNDER_REVIEW');
      expect(rec.nextRecommendedAction.actionType).toBe('VIEW_APPLICATION');
      expect(rec.nextRecommendedAction.navigationRoute).toBe('/scholarships?tab=applications');
    });
  });

  describe('3. Missing & Incomplete Information Handling', () => {
    it('classifies missing income certificate as INCOMPLETE_DOCUMENTS with prescriptive upload guidance', async () => {
      const engine = new RecommendationEngineService();

      // Student has only uploaded marksheet, income cert is missing
      vi.spyOn(ScholarshipRuleEngineService.prototype, 'resolveStudentProfile').mockResolvedValue({
        studentId,
        studentName: 'Aarav Sharma',
        studentEmail: 'student@certischolar.com',
        uploadedCategories: new Set([DocumentCategory.ACADEMIC_MARKSHEET]),
        categoryDocumentMap: new Map(),
        academic: { percentage: 82, isPassed: true, source: 'M6' },
        financial: { isReviewed: false, source: 'None' }, // undefined income (never defaulted to 0!)
        demographic: { source: 'Default' },
        verification: { source: 'None' },
      });

      vi.spyOn(ScholarshipModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([mockScholarshipMerit]),
      } as any);

      vi.spyOn(ScholarshipApplicationModel, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([]),
      } as any);

      const result = await engine.generateRecommendations(studentId);
      const rec = result.recommendations[0]!;

      expect(rec.recommendationCategory).toBe('INCOMPLETE_DOCUMENTS');
      expect(rec.m8EligibilityStatus).toBe('INCOMPLETE');
      expect(rec.missingInformation.length).toBeGreaterThan(0);
      expect(rec.nextRecommendedAction.actionType).toBe('UPLOAD_DOCUMENT');
      expect(rec.nextRecommendedAction.navigationRoute).toBe('/documents');
    });
  });

  describe('4. Side-by-Side Comparison Matrix', () => {
    it('generates multi-scholarship comparative matrix comparing grant, criteria, deadlines, and actions', async () => {
      const engine = new RecommendationEngineService();

      const mockRecommendations: any[] = [
        {
          scholarshipId: mockScholarshipMerit._id.toString(),
          scholarshipCode: 'MERIT-MEANS-2026',
          scholarshipName: 'Merit-cum-Means National Scholarship',
          grantAmount: 75000,
          category: 'Merit-cum-Means',
          fundingOrganization: 'Ministry of Education',
          recommendationCategory: 'STRONG_MATCH',
          compositeScore: 92,
          m8EligibilityStatus: 'ELIGIBLE',
          daysUntilDeadline: 20,
          requiredDocumentCategories: ['academic_marksheet', 'income_certificate'],
          nextRecommendedAction: { label: 'Apply for Scholarship' },
        },
        {
          scholarshipId: mockScholarshipTech._id.toString(),
          scholarshipCode: 'TECH-EXCEL-2026',
          scholarshipName: 'National Technical Excellence Fellowship',
          grantAmount: 120000,
          category: 'Merit',
          fundingOrganization: 'Science Foundation',
          recommendationCategory: 'NOT_ELIGIBLE',
          compositeScore: 35,
          m8EligibilityStatus: 'NOT_ELIGIBLE',
          daysUntilDeadline: 60,
          requiredDocumentCategories: ['academic_marksheet'],
          nextRecommendedAction: { label: 'Explore Other Scholarships' },
        },
      ];

      const matrix = engine.generateComparisonMatrix(
        [mockScholarshipMerit._id.toString(), mockScholarshipTech._id.toString()],
        mockRecommendations
      );

      expect(matrix.scholarships.length).toBe(2);
      expect(matrix.attributes.length).toBeGreaterThanOrEqual(8);

      const grantAttr = matrix.attributes.find((a) => a.attributeName === 'Annual Grant Amount')!;
      expect(grantAttr.values[mockScholarshipMerit._id.toString()]).toBe('₹75,000');
      expect(grantAttr.values[mockScholarshipTech._id.toString()]).toBe('₹1,20,000');

      const matchAttr = matrix.attributes.find((a) => a.attributeName === 'Match Score')!;
      expect(matchAttr.values[mockScholarshipMerit._id.toString()]).toBe('92%');
      expect(matchAttr.values[mockScholarshipTech._id.toString()]).toBe('35%');
    });
  });

  describe('5. Recommendation Persistence & Lifecycle Refresh Service', () => {
    it('creates persisted recommendation batch and records audit entry on refresh', async () => {
      const service = new RecommendationService();

      vi.spyOn(RecommendationEngineService.prototype, 'generateRecommendations').mockResolvedValue({
        studentProfile: {
          studentId,
          studentName: 'Aarav Sharma',
          studentEmail: 'student@certischolar.com',
          uploadedCategories: new Set([DocumentCategory.ACADEMIC_MARKSHEET]),
          categoryDocumentMap: new Map(),
          academic: { percentage: 80, isPassed: true, source: 'M6' },
          financial: { annualIncome: 120000, isReviewed: true, source: 'M5' },
          demographic: { source: 'Default' },
          verification: { source: 'M7' },
        },
        recommendations: [
          {
            scholarshipId: mockScholarshipMerit._id.toString(),
            scholarshipCode: 'MERIT-MEANS-2026',
            scholarshipName: 'Merit-cum-Means National Scholarship',
            grantAmount: 75000,
            category: 'Merit-cum-Means',
            fundingOrganization: 'Ministry of Education',
            rank: 1,
            compositeScore: 90,
            recommendationCategory: 'STRONG_MATCH',
            m8EligibilityStatus: 'ELIGIBLE',
            m8EligibilityScore: 100,
            matchingFactors: [],
            pendingChecks: [],
            missingInformation: [],
            failedMandatoryFactors: [],
            nextRecommendedAction: {
              actionType: 'APPLY_NOW',
              label: 'Apply for Scholarship',
              navigationRoute: '/scholarships',
              isActionableNow: true,
            },
            requiredDocumentCategories: [DocumentCategory.ACADEMIC_MARKSHEET],
          },
        ],
        totalEvaluated: 1,
        totalEligible: 1,
      });

      const mockSavedBatch: any = {
        _id: new Types.ObjectId('607f1f77bcf86cd799439111'),
        studentId: new Types.ObjectId(studentId),
        generatedAt: new Date(),
        lastRefreshedAt: new Date(),
        triggerEvent: 'ON_DEMAND',
        profileSnapshot: { academicPercentage: 80, annualIncome: 120000 },
        recommendations: [],
        totalEvaluated: 1,
        totalEligible: 1,
        toObject: () => ({
          _id: '607f1f77bcf86cd799439111',
          studentId,
          totalEvaluated: 1,
          totalEligible: 1,
        }),
      };

      vi.spyOn(RecommendationBatchModel, 'create').mockResolvedValue(mockSavedBatch as any);

      const batch = await service.refreshRecommendations(studentId, 'ON_DEMAND');

      expect(batch._id).toBe('607f1f77bcf86cd799439111');
      expect(auditService.createEntry).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AuditAction.RECOMMENDATIONS_GENERATED,
          actor: expect.any(Types.ObjectId),
          resourceType: 'system',
        })
      );
    });
  });
});
