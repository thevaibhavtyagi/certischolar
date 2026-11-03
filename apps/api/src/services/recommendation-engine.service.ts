import { Types } from 'mongoose';
import {
  type DocumentCategory,
  type OverallEligibilityStatus,
  type ApplicationStatus,
  type RecommendationCategory,
  type ScholarshipRecommendationItem,
  type RecommendationMatchingFactor,
  type RecommendationPendingCheck,
  type RecommendationMissingInfo,
  type RecommendationFailedMandatory,
  type RecommendationNextAction,
  type ScholarshipComparisonMatrix,
  type ScholarshipComparisonAttribute,
} from '@certischolar/shared';
import {
  ScholarshipRuleEngineService,
  type ResolvedStudentProfile,
} from './scholarship-rule-engine.service.js';
import { ScholarshipModel, type IScholarshipDocument } from '../models/scholarship.model.js';
import {
  ScholarshipApplicationModel,
  type IScholarshipApplicationDocument,
} from '../models/scholarship-application.model.js';

export interface GeneratedRecommendationsResult {
  studentProfile: ResolvedStudentProfile;
  recommendations: ScholarshipRecommendationItem[];
  totalEvaluated: number;
  totalEligible: number;
}

export class RecommendationEngineService {
  private ruleEngineService: ScholarshipRuleEngineService;

  constructor() {
    this.ruleEngineService = new ScholarshipRuleEngineService();
  }

  /**
   * Generates complete, prioritized, and explainable scholarship recommendations
   * for a specific student based on their authoritative profile and active scholarships.
   */
  async generateRecommendations(
    studentId: string | Types.ObjectId
  ): Promise<GeneratedRecommendationsResult> {
    const studentObjId = new Types.ObjectId(studentId.toString());

    // 1. Resolve student's authoritative profile from M1-M7
    const profile = await this.ruleEngineService.resolveStudentProfile(studentObjId);

    // 2. Fetch all active scholarships
    const scholarships = await ScholarshipModel.find({ isActive: true }).lean();

    // 3. Fetch existing applications submitted by the student
    const existingApplications = await ScholarshipApplicationModel.find({
      studentId: studentObjId,
    }).lean();

    const appByScholarshipId = new Map<string, IScholarshipApplicationDocument>();
    for (const app of existingApplications) {
      appByScholarshipId.set(app.scholarshipId.toString(), app as unknown as IScholarshipApplicationDocument);
    }

    const maxGrantAmount = Math.max(
      ...scholarships.map((s) => s.grantAmount || 50000),
      100000
    );

    const recommendations: ScholarshipRecommendationItem[] = [];
    let totalEligible = 0;

    const now = new Date();

    for (const scholarship of scholarships) {
      const scholarshipIdStr = scholarship._id.toString();
      const existingApp = appByScholarshipId.get(scholarshipIdStr);

      // Evaluate eligibility via M8 rule engine
      const evalResult = this.ruleEngineService.evaluateScholarship(
        scholarship as unknown as IScholarshipDocument,
        profile
      );

      const isEligible = evalResult.overallStatus === 'ELIGIBLE';
      if (isEligible) {
        totalEligible++;
      }

      // Check deadline
      const deadline = scholarship.applicationEndDate ? new Date(scholarship.applicationEndDate) : undefined;
      const isDeadlinePassed = deadline ? deadline.getTime() < now.getTime() : false;
      const daysUntilDeadline = deadline
        ? Math.max(0, Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
        : undefined;

      // Classify recommendation category
      const recommendationCategory = this.classifyRecommendationCategory(
        evalResult.overallStatus,
        evalResult.eligibilityScore,
        evalResult.isAllMandatorySatisfied,
        existingApp ? (existingApp.status as ApplicationStatus) : undefined,
        isDeadlinePassed
      );

      // Compute multi-factor composite ranking score
      const compositeScore = this.computeCompositeScore(
        recommendationCategory,
        evalResult.eligibilityScore,
        scholarship as unknown as IScholarshipDocument,
        profile,
        maxGrantAmount,
        daysUntilDeadline,
        isDeadlinePassed
      );

      // Extract granular explainability items
      const {
        matchingFactors,
        pendingChecks,
        missingInformation,
        failedMandatoryFactors,
      } = this.extractExplainabilityFactors(evalResult, scholarship as unknown as IScholarshipDocument, profile);

      // Generate prescriptive next action
      const nextRecommendedAction = this.determineNextAction(
        recommendationCategory,
        scholarship.code,
        scholarship.name,
        existingApp ? (existingApp.status as ApplicationStatus) : undefined,
        existingApp?._id?.toString()
      );

      recommendations.push({
        scholarshipId: scholarshipIdStr,
        scholarshipCode: scholarship.code,
        scholarshipName: scholarship.name,
        grantAmount: scholarship.grantAmount || 50000,
        category: scholarship.category || 'General Merit',
        fundingOrganization: scholarship.fundingOrganization || 'National Educational Agency',
        rank: 0, // Will be computed after sorting
        compositeScore,
        recommendationCategory,
        m8EligibilityStatus: evalResult.overallStatus,
        m8EligibilityScore: evalResult.eligibilityScore,
        matchingFactors,
        pendingChecks,
        missingInformation,
        failedMandatoryFactors,
        nextRecommendedAction,
        existingApplicationId: existingApp?._id?.toString(),
        existingApplicationStatus: existingApp?.status as ApplicationStatus | undefined,
        applicationDeadline: deadline ? deadline.toISOString() : undefined,
        daysUntilDeadline,
        requiredDocumentCategories: scholarship.requiredDocumentCategories as DocumentCategory[],
      });
    }

    // 4. Deterministic Multi-Factor Ranking
    recommendations.sort((a, b) => {
      // 1. Tier Priority
      const tierRankA = this.getTierWeight(a.recommendationCategory);
      const tierRankB = this.getTierWeight(b.recommendationCategory);
      if (tierRankA !== tierRankB) {
        return tierRankB - tierRankA;
      }

      // 2. Composite Score (descending)
      if (a.compositeScore !== b.compositeScore) {
        return b.compositeScore - a.compositeScore;
      }

      // 3. Grant Amount (descending)
      if (a.grantAmount !== b.grantAmount) {
        return b.grantAmount - a.grantAmount;
      }

      // 4. Days Until Deadline (ascending - urgency)
      const daysA = a.daysUntilDeadline ?? 9999;
      const daysB = b.daysUntilDeadline ?? 9999;
      if (daysA !== daysB) {
        return daysA - daysB;
      }

      // 5. Lexicographical deterministic tie-break
      return a.scholarshipCode.localeCompare(b.scholarshipCode);
    });

    // Assign final ranks
    recommendations.forEach((item, index) => {
      item.rank = index + 1;
    });

    return {
      studentProfile: profile,
      recommendations,
      totalEvaluated: scholarships.length,
      totalEligible,
    };
  }

  /**
   * Side-by-side comparative feature matrix for up to 4 selected scholarships.
   */
  generateComparisonMatrix(
    scholarshipIds: string[],
    recommendations: ScholarshipRecommendationItem[]
  ): ScholarshipComparisonMatrix {
    const selectedRecs = recommendations.filter((r) => scholarshipIds.includes(r.scholarshipId));

    const scholarships = selectedRecs.map((r) => ({
      id: r.scholarshipId,
      code: r.scholarshipCode,
      name: r.scholarshipName,
      grantAmount: r.grantAmount,
      category: r.category,
      fundingOrganization: r.fundingOrganization,
      recommendationCategory: r.recommendationCategory,
      compositeScore: r.compositeScore,
      m8EligibilityStatus: r.m8EligibilityStatus,
    }));

    const attributes: ScholarshipComparisonAttribute[] = [
      {
        attributeName: 'Annual Grant Amount',
        category: 'financial',
        values: Object.fromEntries(selectedRecs.map((r) => [r.scholarshipId, `₹${r.grantAmount.toLocaleString('en-IN')}`])),
      },
      {
        attributeName: 'Funding Organization',
        category: 'overview',
        values: Object.fromEntries(selectedRecs.map((r) => [r.scholarshipId, r.fundingOrganization])),
      },
      {
        attributeName: 'Scholarship Category',
        category: 'overview',
        values: Object.fromEntries(selectedRecs.map((r) => [r.scholarshipId, r.category])),
      },
      {
        attributeName: 'Recommendation Category',
        category: 'status',
        values: Object.fromEntries(selectedRecs.map((r) => [r.scholarshipId, r.recommendationCategory.replace(/_/g, ' ')])),
      },
      {
        attributeName: 'Match Score',
        category: 'status',
        values: Object.fromEntries(selectedRecs.map((r) => [r.scholarshipId, `${r.compositeScore}%`])),
      },
      {
        attributeName: 'M8 Eligibility Status',
        category: 'status',
        values: Object.fromEntries(selectedRecs.map((r) => [r.scholarshipId, r.m8EligibilityStatus.replace(/_/g, ' ')])),
      },
      {
        attributeName: 'Days Left to Apply',
        category: 'overview',
        values: Object.fromEntries(
          selectedRecs.map((r) => [
            r.scholarshipId,
            r.daysUntilDeadline !== undefined ? `${r.daysUntilDeadline} days` : 'Open',
          ])
        ),
      },
      {
        attributeName: 'Required Documents',
        category: 'documents',
        values: Object.fromEntries(
          selectedRecs.map((r) => [
            r.scholarshipId,
            r.requiredDocumentCategories.map((c) => c.replace(/_/g, ' ')).join(', ') || 'None',
          ])
        ),
      },
      {
        attributeName: 'Application Status',
        category: 'status',
        values: Object.fromEntries(
          selectedRecs.map((r) => [
            r.scholarshipId,
            r.existingApplicationStatus ? `Applied (${r.existingApplicationStatus})` : 'Not Applied',
          ])
        ),
      },
      {
        attributeName: 'Recommended Action',
        category: 'status',
        values: Object.fromEntries(selectedRecs.map((r) => [r.scholarshipId, r.nextRecommendedAction.label])),
      },
    ];

    return {
      scholarships,
      attributes,
    };
  }

  // ==========================================
  // Private Helper Algorithms
  // ==========================================

  private classifyRecommendationCategory(
    m8Status: OverallEligibilityStatus,
    m8Score: number,
    isAllMandatorySatisfied: boolean,
    existingApplicationStatus?: ApplicationStatus,
    isDeadlinePassed?: boolean
  ): RecommendationCategory {
    if (existingApplicationStatus) {
      return 'ALREADY_APPLIED';
    }

    if (isDeadlinePassed) {
      return 'DEADLINE_CLOSED';
    }

    switch (m8Status) {
      case 'ELIGIBLE':
        return isAllMandatorySatisfied && m8Score >= 80 ? 'STRONG_MATCH' : 'POTENTIAL_MATCH';
      case 'NEEDS_REVIEW':
        return 'REQUIRES_DOCUMENT_REVIEW';
      case 'NEEDS_VERIFICATION':
        return 'REQUIRES_VERIFICATION';
      case 'INCOMPLETE':
        return 'INCOMPLETE_DOCUMENTS';
      case 'NOT_ELIGIBLE':
      default:
        return 'NOT_ELIGIBLE';
    }
  }

  private getTierWeight(category: RecommendationCategory): number {
    switch (category) {
      case 'STRONG_MATCH':
        return 100;
      case 'POTENTIAL_MATCH':
        return 80;
      case 'REQUIRES_VERIFICATION':
        return 65;
      case 'REQUIRES_DOCUMENT_REVIEW':
        return 50;
      case 'INCOMPLETE_DOCUMENTS':
        return 35;
      case 'ALREADY_APPLIED':
        return 20;
      case 'NOT_ELIGIBLE':
        return 5;
      case 'DEADLINE_CLOSED':
        return 0;
      default:
        return 0;
    }
  }

  private computeCompositeScore(
    category: RecommendationCategory,
    m8Score: number,
    scholarship: IScholarshipDocument,
    profile: ResolvedStudentProfile,
    maxGrantAmount: number,
    daysUntilDeadline?: number,
    isDeadlinePassed?: boolean
  ): number {
    if (isDeadlinePassed) {
      return 0;
    }

    // 1. Tier Score (40% weight)
    const tierScore = this.getTierWeight(category);

    // 2. Criteria Score (30% weight)
    const criteriaScore = Math.min(100, Math.max(0, m8Score));

    // 3. Document Readiness Score (15% weight)
    let docsScore = 100;
    const requiredDocs = scholarship.requiredDocumentCategories || [];
    if (requiredDocs.length > 0) {
      let matchedCount = 0;
      for (const reqDoc of requiredDocs) {
        if (profile.uploadedCategories.has(reqDoc)) {
          matchedCount++;
        }
      }
      docsScore = Math.round((matchedCount / requiredDocs.length) * 100);
    }

    // 4. Financial Need & Benefit Magnitude (10% weight)
    let financialScore = 50;
    if (scholarship.category?.toLowerCase().includes('need')) {
      // Need-based: higher score if student has low income
      if (profile.financial.annualIncome !== undefined) {
        if (profile.financial.annualIncome <= 150000) {
          financialScore = 100;
        } else if (profile.financial.annualIncome <= 250000) {
          financialScore = 80;
        } else {
          financialScore = 40;
        }
      }
    } else {
      // Merit-based: scaled by grant magnitude
      const safeGrant = scholarship.grantAmount || 50000;
      const safeMaxGrant = maxGrantAmount > 0 ? maxGrantAmount : 100000;
      const grantRatio = safeGrant / safeMaxGrant;
      financialScore = Math.min(100, Math.max(30, Math.round((isNaN(grantRatio) ? 0.5 : grantRatio) * 100)));
    }

    // 5. Urgency / Deadline Proximity (5% weight)
    let urgencyScore = 50;
    if (daysUntilDeadline !== undefined) {
      if (daysUntilDeadline <= 14) {
        urgencyScore = 100;
      } else if (daysUntilDeadline <= 30) {
        urgencyScore = 75;
      } else {
        urgencyScore = 50;
      }
    }

    // Weighted composite
    const composite =
      tierScore * 0.4 +
      criteriaScore * 0.3 +
      docsScore * 0.15 +
      financialScore * 0.1 +
      urgencyScore * 0.05;

    const finalScore = Math.round(composite);
    return isNaN(finalScore) ? 50 : finalScore;
  }

  private extractExplainabilityFactors(
    evalResult: any,
    scholarship: IScholarshipDocument,
    profile: ResolvedStudentProfile
  ): {
    matchingFactors: RecommendationMatchingFactor[];
    pendingChecks: RecommendationPendingCheck[];
    missingInformation: RecommendationMissingInfo[];
    failedMandatoryFactors: RecommendationFailedMandatory[];
  } {
    const matchingFactors: RecommendationMatchingFactor[] = [];
    const pendingChecks: RecommendationPendingCheck[] = [];
    const missingInformation: RecommendationMissingInfo[] = [];
    const failedMandatoryFactors: RecommendationFailedMandatory[] = [];

    for (const ce of evalResult.criteriaEvaluations || []) {
      if (ce.isSatisfied) {
        matchingFactors.push({
          title: ce.name,
          description: ce.explanation,
          dataSource: ce.dataSource,
          isSatisfied: true,
        });
      } else if (ce.status === 'FAILED') {
        failedMandatoryFactors.push({
          title: ce.name,
          description: ce.explanation,
          currentValue: String(ce.actualValue ?? 'Not satisfied'),
          requiredValue: String(ce.targetValue ?? 'Required'),
        });
      } else if (ce.status === 'PENDING_REVIEW') {
        pendingChecks.push({
          title: ce.name,
          description: 'Document is undergoing human review with the verification desk.',
          dependentAuthority: 'Verification Officer (Desk Review)',
        });
      } else if (ce.status === 'PENDING_VERIFICATION') {
        pendingChecks.push({
          title: ce.name,
          description: 'Authority credential verification is pending response from official registry.',
          dependentAuthority: 'External Depository / Issuing Authority',
        });
      } else if (ce.status === 'MISSING_DATA') {
        missingInformation.push({
          title: ce.name,
          description: ce.explanation,
          actionRequired: `Upload required supporting record to evaluate ${ce.name.toLowerCase()}`,
        });
      }
    }

    // Required documents completeness check
    for (const reqCategory of scholarship.requiredDocumentCategories || []) {
      if (!profile.uploadedCategories.has(reqCategory)) {
        missingInformation.push({
          title: `Required Document: ${reqCategory.replace(/_/g, ' ')}`,
          description: `Mandatory document category '${reqCategory}' has not been uploaded yet.`,
          actionRequired: `Upload ${reqCategory.replace(/_/g, ' ')} in Document Intake`,
        });
      }
    }

    return {
      matchingFactors,
      pendingChecks,
      missingInformation,
      failedMandatoryFactors,
    };
  }

  private determineNextAction(
    category: RecommendationCategory,
    scholarshipCode: string,
    _scholarshipName: string,
    existingAppStatus?: ApplicationStatus,
    _existingAppId?: string
  ): RecommendationNextAction {
    switch (category) {
      case 'STRONG_MATCH':
        return {
          actionType: 'APPLY_NOW',
          label: 'Apply for Scholarship',
          navigationRoute: `/scholarships?apply=${encodeURIComponent(scholarshipCode)}`,
          isActionableNow: true,
        };

      case 'POTENTIAL_MATCH':
        return {
          actionType: 'APPLY_NOW',
          label: 'Review & Apply',
          navigationRoute: `/scholarships?apply=${encodeURIComponent(scholarshipCode)}`,
          isActionableNow: true,
        };

      case 'REQUIRES_DOCUMENT_REVIEW':
        return {
          actionType: 'AWAIT_REVIEW',
          label: 'Awaiting Officer Review',
          navigationRoute: `/dashboard`,
          isActionableNow: false,
        };

      case 'REQUIRES_VERIFICATION':
        return {
          actionType: 'AWAIT_VERIFICATION',
          label: 'Awaiting Registry Verification',
          navigationRoute: `/dashboard`,
          isActionableNow: false,
        };

      case 'INCOMPLETE_DOCUMENTS':
        return {
          actionType: 'UPLOAD_DOCUMENT',
          label: 'Upload Required Documents',
          navigationRoute: `/documents`,
          isActionableNow: true,
        };

      case 'ALREADY_APPLIED':
        return {
          actionType: 'VIEW_APPLICATION',
          label: existingAppStatus ? `Track Application (${existingAppStatus})` : 'Track Application',
          navigationRoute: `/scholarships?tab=applications`,
          isActionableNow: true,
        };

      case 'NOT_ELIGIBLE':
        return {
          actionType: 'EXPLORE_OTHERS',
          label: 'Explore Other Scholarships',
          navigationRoute: `/scholarships`,
          isActionableNow: true,
        };

      case 'DEADLINE_CLOSED':
      default:
        return {
          actionType: 'EXPLORE_OTHERS',
          label: 'Application Window Closed',
          navigationRoute: `/scholarships`,
          isActionableNow: false,
        };
    }
  }
}
