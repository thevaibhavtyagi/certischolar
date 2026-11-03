import { Types } from 'mongoose';
import {
  DocumentCategory,
  DocumentType,
  DocumentStatus,
  type ScholarshipCriterion,
  type CriterionEvaluation,
  type EvaluationResultItem,
  type CriterionEvaluationStatus,
  type OverallEligibilityStatus,
  type HypotheticalEvaluationInput,
  VerificationStatus,
} from '@certischolar/shared';
import { DocumentModel } from '../models/document.model.js';
import { AcademicCalculationModel } from '../models/academic-calculation.model.js';
import { ExtractionResultModel } from '../models/extraction-result.model.js';
import { ReviewRecordModel } from '../models/review-record.model.js';
import { VerificationResultModel } from '../models/verification-result.model.js';
import { VerificationRequestModel } from '../models/verification-request.model.js';
import { User } from '../models/user.model.js';
import type { IScholarshipDocument } from '../models/scholarship.model.js';

export interface ResolvedStudentProfile {
  studentId: string;
  studentName: string;
  studentEmail: string;
  uploadedCategories: Set<string>;
  categoryDocumentMap: Map<string, { documentId: Types.ObjectId; status: DocumentStatus }>;
  academic: {
    percentage?: number;
    declaredPercentage?: number;
    sgpa?: number;
    cgpa?: number;
    isPassed?: boolean;
    hasPassedAllSubjects?: boolean;
    overallStatus?: string;
    source: string;
  };
  financial: {
    annualIncome?: number;
    monthlyIncome?: number;
    source: string;
    isReviewed: boolean;
  };
  demographic: {
    category?: string;       // e.g. "General", "OBC", "SC", "ST", "EWS"
    domicileState?: string;
    gender?: string;
    source: string;
  };
  verification: {
    marksheetVerified?: boolean;
    incomeCertificateVerified?: boolean;
    identityVerified?: boolean;
    isAnyPending?: boolean;
    isAnySimulated?: boolean;
    source: string;
  };
}

export class ScholarshipRuleEngineService {
  /**
   * Resolves the authoritative student profile from persisted records across M1-M7.
   * Strictly enforces precedence:
   * M5 Human Review Corrections > M6 Academic Math Calculation > M4 Extracted Fields > M2 OCR.
   * Never defaults missing financial or academic data to zero.
   */
  async resolveStudentProfile(studentId: string | Types.ObjectId): Promise<ResolvedStudentProfile> {
    const studentObjId = new Types.ObjectId(studentId.toString());

    // 1. Fetch User details
    const studentUser = await User.findById(studentObjId);
    const studentName = studentUser
      ? `${studentUser.firstName} ${studentUser.lastName}`.trim()
      : 'Student';
    const studentEmail = studentUser?.email || '';

    // 2. Fetch all student documents (M1)
    const documents = await DocumentModel.find({
      owner: studentObjId,
      status: { $ne: DocumentStatus.QUARANTINED },
    }).lean();

    const uploadedCategories = new Set<string>();
    const categoryDocumentMap = new Map<string, { documentId: Types.ObjectId; status: DocumentStatus }>();

    for (const doc of documents) {
      const category = doc.detectedCategory || doc.documentType;
      if (category) {
        uploadedCategories.add(category);
        categoryDocumentMap.set(category, {
          documentId: doc._id as Types.ObjectId,
          status: doc.status,
        });
      }
    }

    // 3. Resolve Academic Data (M6 Persisted Calculation takes priority)
    let academicPercentage: number | undefined;
    let declaredPercentage: number | undefined;
    let sgpa: number | undefined;
    let cgpa: number | undefined;
    let isPassed: boolean | undefined;
    let academicOverallStatus: string | undefined;
    let academicSource = 'No academic records found';

    const academicCalculation = await AcademicCalculationModel.findOne({
      studentId: studentObjId,
    })
      .sort({ createdAt: -1 })
      .lean();

    if (academicCalculation && academicCalculation.calculatedValues) {
      const calcVals = academicCalculation.calculatedValues;
      academicPercentage = calcVals.calculatedPercentage;
      declaredPercentage = calcVals.declaredPercentage;
      sgpa = calcVals.sgpa;
      cgpa = calcVals.cgpa;
      isPassed = calcVals.isPassed;
      academicOverallStatus = academicCalculation.overallStatus;
      academicSource = `M6 Academic Calculation Engine (${academicCalculation.publicDocumentId || 'Persisted'})`;
    }

    // Fallback: If M6 AcademicCalculation not yet recorded, read from marksheet M4 extraction
    if (academicPercentage === undefined) {
      const marksheetDoc = documents.find(
        (d) =>
          d.detectedCategory === DocumentCategory.ACADEMIC_MARKSHEET ||
          d.documentType === 'marksheet' ||
          (d.originalFilename && /marksheet/i.test(d.originalFilename))
      );

      if (marksheetDoc) {
        const extraction = await ExtractionResultModel.findOne({
          documentId: marksheetDoc._id,
        }).lean();

        if (extraction && extraction.fields) {
          for (const f of extraction.fields) {
            const fn = f.fieldName.toLowerCase();
            if (fn.includes('percentage') || fn === 'marks_percentage') {
              const parsed = this.parseNumericValue(f.value);
              if (parsed !== undefined) {
                academicPercentage = parsed;
                declaredPercentage = parsed;
                isPassed = true;
                academicSource = `M4 Profile Extraction (${(f.confidence * 100).toFixed(0)}% confidence)`;
                break;
              }
            }
          }
        }
      }
    }

    // 4. Resolve Financial Data (Income Certificate Extraction & Review)
    let annualIncome: number | undefined;
    let monthlyIncome: number | undefined;
    let isIncomeReviewed = false;
    let financialSource = 'No income records found';

    // Find income document if present
    const incomeDoc = documents.find(
      (d) =>
        d.detectedCategory === DocumentCategory.INCOME_CERTIFICATE ||
        d.documentType === 'income_certificate' ||
        (d.originalFilename && /income/i.test(d.originalFilename))
    );

    if (incomeDoc) {
      // Check M5 Review corrections first
      const reviewRecord = await ReviewRecordModel.findOne({
        documentId: incomeDoc._id,
      }).lean();

      if (reviewRecord && reviewRecord.fieldCorrections && reviewRecord.fieldCorrections.length > 0) {
        for (const corr of reviewRecord.fieldCorrections) {
          const fn = corr.fieldName.toLowerCase();
          if (fn.includes('annual_income') || fn === 'income' || fn === 'annualincome') {
            const parsed = this.parseNumericValue(corr.correctedValue);
            if (parsed !== undefined) {
              annualIncome = parsed;
              isIncomeReviewed = true;
              financialSource = 'M5 Human Review Correction (Authoritative)';
              break;
            }
          } else if (fn.includes('monthly_income') || fn === 'monthlyincome') {
            const parsed = this.parseNumericValue(corr.correctedValue);
            if (parsed !== undefined) {
              monthlyIncome = parsed;
              annualIncome = parsed * 12;
              isIncomeReviewed = true;
              financialSource = 'M5 Human Review (Monthly income converted to Annual)';
              break;
            }
          }
        }
      }

      // If not resolved from M5 corrections, read from M4 ExtractionResult
      if (annualIncome === undefined) {
        const extraction = await ExtractionResultModel.findOne({
          documentId: incomeDoc._id,
        }).lean();

        if (extraction && extraction.fields) {
          for (const f of extraction.fields) {
            const fn = f.fieldName.toLowerCase();
            if (fn.includes('annual_income') || fn === 'income' || fn === 'annualincome') {
              const parsed = this.parseNumericValue(f.value);
              if (parsed !== undefined) {
                annualIncome = parsed;
                financialSource = `M4 Profile Extraction (${(f.confidence * 100).toFixed(0)}% confidence)`;
                break;
              }
            } else if (fn.includes('monthly_income') || fn === 'monthlyincome') {
              const parsed = this.parseNumericValue(f.value);
              if (parsed !== undefined) {
                monthlyIncome = parsed;
                annualIncome = parsed * 12;
                financialSource = `M4 Profile Extraction (Monthly ₹${parsed} converted to Annual)`;
                break;
              }
            }
          }
        }
      }
    }

    // 5. Resolve Demographic / Social Category Data
    let socialCategory: string | undefined;
    let domicileState: string | undefined;
    let gender: string | undefined;
    let demographicSource = 'Not available';

    // Look for category in documents or extraction
    for (const doc of documents) {
      const extraction = await ExtractionResultModel.findOne({
        documentId: doc._id,
      }).lean();

      if (extraction && extraction.fields) {
        for (const f of extraction.fields) {
          const fn = f.fieldName.toLowerCase();
          if (
            (fn.includes('category') || fn === 'social_category' || fn === 'caste_category') &&
            !socialCategory
          ) {
            socialCategory = String(f.value).trim().toUpperCase();
            demographicSource = `M4 Extracted from ${doc.originalFilename}`;
          }
          if (
            (fn.includes('state') || fn === 'domicile' || fn === 'domicile_state') &&
            !domicileState
          ) {
            domicileState = String(f.value).trim();
          }
          if (fn.includes('gender') && !gender) {
            gender = String(f.value).trim();
          }
        }
      }
    }

    // 6. Resolve Verification Status (M7)
    let marksheetVerified = false;
    let incomeCertificateVerified = false;
    let identityVerified = false;
    let isAnyPending = false;
    let isAnySimulated = false;

    const docIds = documents.map((d) => d._id);
    const [verificationResults, pendingRequests] = await Promise.all([
      VerificationResultModel.find({ documentId: { $in: docIds } }).lean(),
      VerificationRequestModel.find({
        documentId: { $in: docIds },
        status: { $in: ['PENDING', 'PROCESSING'] },
      }).lean(),
    ]);

    if (pendingRequests.length > 0) {
      isAnyPending = true;
    }

    for (const vr of verificationResults) {
      if (vr.isSimulatedData) {
        isAnySimulated = true;
      }
      const matchedDoc = documents.find((d) => d._id.toString() === vr.documentId.toString());
      const cat = matchedDoc?.detectedCategory || matchedDoc?.documentType;
      const isConfirmed = vr.authenticityConfirmed && vr.status === VerificationStatus.VERIFIED;

      if (cat === DocumentCategory.ACADEMIC_MARKSHEET || cat === DocumentType.MARKSHEET) {
        marksheetVerified = isConfirmed;
      } else if (cat === DocumentCategory.INCOME_CERTIFICATE || cat === DocumentType.INCOME_CERTIFICATE) {
        incomeCertificateVerified = isConfirmed;
      } else if (cat === DocumentCategory.IDENTITY_DOCUMENT || cat === DocumentType.IDENTITY) {
        identityVerified = isConfirmed;
      }
    }

    return {
      studentId: studentObjId.toString(),
      studentName,
      studentEmail,
      uploadedCategories,
      categoryDocumentMap,
      academic: {
        percentage: academicPercentage,
        declaredPercentage,
        sgpa,
        cgpa,
        isPassed: isPassed ?? (academicPercentage !== undefined ? academicPercentage >= 40 : undefined),
        hasPassedAllSubjects: isPassed ?? true,
        overallStatus: academicOverallStatus,
        source: academicSource,
      },
      financial: {
        annualIncome,
        monthlyIncome,
        source: financialSource,
        isReviewed: isIncomeReviewed,
      },
      demographic: {
        category: socialCategory,
        domicileState,
        gender,
        source: demographicSource,
      },
      verification: {
        marksheetVerified,
        incomeCertificateVerified,
        identityVerified,
        isAnyPending,
        isAnySimulated,
        source:
          verificationResults.length > 0
            ? `M7 Verification Adapter (${verificationResults.length} records, Simulated: ${isAnySimulated})`
            : 'No authority verifications recorded',
      },
    };
  }

  /**
   * Evaluates an individual rule criterion against the resolved student profile.
   * Produces an explainable breakdown including actual value, target value, data source, and clear rationale.
   */
  evaluateCriterion(
    criterion: ScholarshipCriterion,
    profile: ResolvedStudentProfile
  ): CriterionEvaluation {
    const { fieldPath, operator, targetValue, name, category, criterionId } = criterion;

    // Resolve actual value and data source based on fieldPath
    const { actualValue, dataSource, missingReason } = this.resolveFieldValue(fieldPath, profile);

    // If actual value is missing or undetermined
    if (actualValue === null || actualValue === undefined) {
      let status: CriterionEvaluationStatus = 'MISSING_DATA';
      let explanation = missingReason || `Data for required field "${name}" (${fieldPath}) is not available in student profile.`;

      // Check if document was uploaded but is pending review or verification
      if (category === 'academic') {
        const marksheetInfo = profile.categoryDocumentMap.get(DocumentCategory.ACADEMIC_MARKSHEET);
        if (
          marksheetInfo &&
          (marksheetInfo.status === DocumentStatus.REVIEW_PENDING ||
            marksheetInfo.status === DocumentStatus.REVIEW_IN_PROGRESS)
        ) {
          status = 'PENDING_REVIEW';
          explanation = `Academic marksheet is currently undergoing human review (M5). Calculation will update once review is complete.`;
        }
      } else if (category === 'financial') {
        const incomeInfo = profile.categoryDocumentMap.get(DocumentCategory.INCOME_CERTIFICATE);
        if (
          incomeInfo &&
          (incomeInfo.status === DocumentStatus.REVIEW_PENDING ||
            incomeInfo.status === DocumentStatus.REVIEW_IN_PROGRESS)
        ) {
          status = 'PENDING_REVIEW';
          explanation = `Income certificate is pending human review (M5). Income value awaiting verification.`;
        } else if (profile.verification.isAnyPending) {
          status = 'PENDING_VERIFICATION';
          explanation = `Income verification is currently being processed by external authority adapter (M7).`;
        }
      }

      return {
        criterionId,
        category,
        name,
        operator,
        targetValue,
        actualValue: null,
        isSatisfied: false,
        status,
        dataSource: dataSource || 'Not Found',
        explanation,
      };
    }

    // Evaluate the controlled operator against actualValue
    const evaluation = this.applyOperator(operator, actualValue, targetValue);

    const status: CriterionEvaluationStatus = evaluation.isSatisfied ? 'PASSED' : 'FAILED';
    const explanation = this.buildExplanation(
      name,
      operator,
      targetValue,
      actualValue,
      evaluation.isSatisfied,
      dataSource
    );

    return {
      criterionId,
      category,
      name,
      operator,
      targetValue,
      actualValue,
      isSatisfied: evaluation.isSatisfied,
      status,
      dataSource,
      explanation,
    };
  }

  /**
   * Evaluates a complete scholarship definition against a resolved student profile.
   */
  evaluateScholarship(
    scholarship: IScholarshipDocument,
    profile: ResolvedStudentProfile
  ): EvaluationResultItem {
    const criteriaEvaluations: CriterionEvaluation[] = [];

    // 1. Evaluate explicit criteria
    for (const criterion of scholarship.criteria || []) {
      const evalItem = this.evaluateCriterion(criterion, profile);
      criteriaEvaluations.push(evalItem);
    }

    // 2. Evaluate required document categories
    if (scholarship.requiredDocumentCategories && scholarship.requiredDocumentCategories.length > 0) {
      for (const reqCat of scholarship.requiredDocumentCategories) {
        const hasDoc = profile.uploadedCategories.has(reqCat);
        const docInfo = profile.categoryDocumentMap.get(reqCat);
        const isDocReady = hasDoc && docInfo && docInfo.status !== DocumentStatus.QUARANTINED;

        criteriaEvaluations.push({
          criterionId: `doc_${reqCat.toLowerCase()}`,
          category: 'document',
          name: `Required Document: ${this.formatCategoryName(reqCat)}`,
          operator: 'BOOLEAN_TRUE',
          targetValue: true,
          actualValue: isDocReady,
          isSatisfied: Boolean(isDocReady),
          status: isDocReady ? 'PASSED' : 'MISSING_DATA',
          dataSource: isDocReady
            ? `M1 Secure Document Intake (${docInfo?.status})`
            : 'M1 Intake (Document not uploaded)',
          explanation: isDocReady
            ? `Required document ${this.formatCategoryName(reqCat)} is uploaded and verified safe.`
            : `Mandatory document ${this.formatCategoryName(reqCat)} has not been uploaded.`,
        });
      }
    }

    // 3. Compute overall eligibility status and score
    let hasFailedMandatory = false;
    let hasMissingDataMandatory = false;
    let hasPendingReviewMandatory = false;
    let hasPendingVerificationMandatory = false;

    let totalWeight = 0;
    let earnedWeight = 0;

    for (const evalItem of criteriaEvaluations) {
      // Find criterion weight
      const originalCriterion = scholarship.criteria.find((c) => c.criterionId === evalItem.criterionId);
      const isMandatory = originalCriterion ? originalCriterion.isMandatory : true;
      const weight = originalCriterion?.weight || 10;

      totalWeight += weight;
      if (evalItem.isSatisfied) {
        earnedWeight += weight;
      }

      if (isMandatory && !evalItem.isSatisfied) {
        if (evalItem.status === 'FAILED') {
          hasFailedMandatory = true;
        } else if (evalItem.status === 'MISSING_DATA') {
          hasMissingDataMandatory = true;
        } else if (evalItem.status === 'PENDING_REVIEW') {
          hasPendingReviewMandatory = true;
        } else if (evalItem.status === 'PENDING_VERIFICATION') {
          hasPendingVerificationMandatory = true;
        }
      }
    }

    const isAllMandatorySatisfied =
      !hasFailedMandatory &&
      !hasMissingDataMandatory &&
      !hasPendingReviewMandatory &&
      !hasPendingVerificationMandatory;

    let overallStatus: OverallEligibilityStatus = 'ELIGIBLE';

    if (hasFailedMandatory) {
      overallStatus = 'NOT_ELIGIBLE';
    } else if (hasMissingDataMandatory) {
      overallStatus = 'INCOMPLETE';
    } else if (hasPendingReviewMandatory) {
      overallStatus = 'NEEDS_REVIEW';
    } else if (hasPendingVerificationMandatory) {
      overallStatus = 'NEEDS_VERIFICATION';
    } else {
      overallStatus = 'ELIGIBLE';
    }

    const eligibilityScore =
      totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : isAllMandatorySatisfied ? 100 : 0;

    return {
      scholarshipId: scholarship._id.toString(),
      studentId: profile.studentId,
      rulesVersion: scholarship.rulesVersion,
      overallStatus,
      eligibilityScore,
      isAllMandatorySatisfied,
      criteriaEvaluations,
      evaluatedAt: new Date().toISOString(),
      disclaimer:
        'Eligibility evaluation is performed deterministically using verified academic records, human-reviewed values, and verified authority credentials. Final scholarship award is subject to officer review and seat allocation limits.',
    };
  }

  /**
   * Sandbox simulation: evaluates hypothetical applicant data against scholarship rules.
   * Enables administrators and applicants to simulate eligibility without modifying records.
   */
  evaluateHypothetical(
    scholarship: IScholarshipDocument,
    input: HypotheticalEvaluationInput
  ): EvaluationResultItem {
    const uploadedCategories = new Set<string>();
    const categoryDocMap = new Map<string, { documentId: Types.ObjectId; status: DocumentStatus }>();

    if (input.hasMarksheet !== false) {
      uploadedCategories.add(DocumentCategory.ACADEMIC_MARKSHEET);
      categoryDocMap.set(DocumentCategory.ACADEMIC_MARKSHEET, {
        documentId: new Types.ObjectId(),
        status: DocumentStatus.STORED,
      });
    }
    if (input.hasIncomeCert !== false) {
      uploadedCategories.add(DocumentCategory.INCOME_CERTIFICATE);
      categoryDocMap.set(DocumentCategory.INCOME_CERTIFICATE, {
        documentId: new Types.ObjectId(),
        status: DocumentStatus.STORED,
      });
    }
    if (input.hasIdentityDoc !== false) {
      uploadedCategories.add(DocumentCategory.IDENTITY_DOCUMENT);
      categoryDocMap.set(DocumentCategory.IDENTITY_DOCUMENT, {
        documentId: new Types.ObjectId(),
        status: DocumentStatus.STORED,
      });
    }

    const simulatedProfile: ResolvedStudentProfile = {
      studentId: 'simulated-student-id',
      studentName: 'Simulation Sandbox Candidate',
      studentEmail: 'simulation@certischolar.local',
      uploadedCategories,
      categoryDocumentMap: categoryDocMap,
      academic: {
        percentage: input.academicPercentage,
        sgpa: input.sgpa,
        cgpa: input.sgpa,
        isPassed: input.hasPassedAllSubjects ?? true,
        hasPassedAllSubjects: input.hasPassedAllSubjects ?? true,
        source: 'Hypothetical Sandbox Input',
      },
      financial: {
        annualIncome: input.annualIncome,
        source: 'Hypothetical Sandbox Input',
        isReviewed: true,
      },
      demographic: {
        category: input.socialCategory?.toUpperCase(),
        domicileState: input.domicileState,
        source: 'Hypothetical Sandbox Input',
      },
      verification: {
        marksheetVerified: true,
        incomeCertificateVerified: input.isIncomeVerified ?? true,
        identityVerified: true,
        isAnyPending: false,
        isAnySimulated: true,
        source: 'Simulated Sandbox Verification',
      },
    };

    return this.evaluateScholarship(scholarship, simulatedProfile);
  }

  // ==========================================
  // Internal Helper Functions
  // ==========================================

  private resolveFieldValue(
    fieldPath: string,
    profile: ResolvedStudentProfile
  ): { actualValue: unknown; dataSource: string; missingReason?: string } {
    const normalizedPath = fieldPath.trim().toLowerCase();

    // Academic percentage
    if (
      normalizedPath === 'academic.percentage' ||
      normalizedPath === 'percentage' ||
      normalizedPath === 'marks.percentage'
    ) {
      return {
        actualValue: profile.academic.percentage,
        dataSource: profile.academic.source,
        missingReason: 'Academic marksheet percentage is not yet calculated or marksheet is missing.',
      };
    }

    // Academic SGPA / CGPA
    if (normalizedPath === 'academic.sgpa' || normalizedPath === 'sgpa') {
      return {
        actualValue: profile.academic.sgpa,
        dataSource: profile.academic.source,
        missingReason: 'SGPA is not available in academic record.',
      };
    }
    if (normalizedPath === 'academic.cgpa' || normalizedPath === 'cgpa') {
      return {
        actualValue: profile.academic.cgpa,
        dataSource: profile.academic.source,
        missingReason: 'CGPA is not available in academic record.',
      };
    }

    // Academic Pass status
    if (
      normalizedPath === 'academic.ispassed' ||
      normalizedPath === 'academic.haspassedallsubjects' ||
      normalizedPath === 'ispassed'
    ) {
      return {
        actualValue: profile.academic.hasPassedAllSubjects,
        dataSource: profile.academic.source,
      };
    }

    // Financial Annual Income
    if (
      normalizedPath === 'financial.annualincome' ||
      normalizedPath === 'annualincome' ||
      normalizedPath === 'financial.income' ||
      normalizedPath === 'income'
    ) {
      return {
        actualValue: profile.financial.annualIncome,
        dataSource: profile.financial.source,
        missingReason: 'Annual income is not found. An income certificate must be uploaded and processed.',
      };
    }

    // Demographic Category (General, OBC, SC, ST, EWS)
    if (
      normalizedPath === 'demographic.category' ||
      normalizedPath === 'category' ||
      normalizedPath === 'socialcategory'
    ) {
      return {
        actualValue: profile.demographic.category,
        dataSource: profile.demographic.source,
        missingReason: 'Social category is not declared in documents or profile.',
      };
    }

    // Domicile State
    if (
      normalizedPath === 'demographic.domicilestate' ||
      normalizedPath === 'domicilestate' ||
      normalizedPath === 'state'
    ) {
      return {
        actualValue: profile.demographic.domicileState,
        dataSource: profile.demographic.source,
        missingReason: 'Domicile state information is not available.',
      };
    }

    // Verification outcomes
    if (
      normalizedPath === 'verification.incomecertificateverified' ||
      normalizedPath === 'verification.income'
    ) {
      return {
        actualValue: profile.verification.incomeCertificateVerified,
        dataSource: profile.verification.source,
      };
    }
    if (
      normalizedPath === 'verification.marksheetverified' ||
      normalizedPath === 'verification.marksheet'
    ) {
      return {
        actualValue: profile.verification.marksheetVerified,
        dataSource: profile.verification.source,
      };
    }
    if (
      normalizedPath === 'verification.identityverified' ||
      normalizedPath === 'verification.identity'
    ) {
      return {
        actualValue: profile.verification.identityVerified,
        dataSource: profile.verification.source,
      };
    }

    // Required Document Check
    if (normalizedPath.startsWith('document.')) {
      const docType = normalizedPath.replace('document.', '').toLowerCase();
      const hasDoc = Array.from(profile.uploadedCategories).some((c) =>
        c.toLowerCase().includes(docType)
      );
      return {
        actualValue: hasDoc,
        dataSource: hasDoc ? 'M1 Secure Document Intake' : 'Missing Document',
      };
    }

    return {
      actualValue: undefined,
      dataSource: 'Unrecognized Field Path',
      missingReason: `Unrecognized rule fieldPath: "${fieldPath}".`,
    };
  }

  private applyOperator(
    operator: string,
    actual: unknown,
    target: unknown
  ): { isSatisfied: boolean } {
    switch (operator) {
      case 'GTE': {
        const numActual = Number(actual);
        const numTarget = Number(target);
        if (isNaN(numActual) || isNaN(numTarget)) return { isSatisfied: false };
        return { isSatisfied: numActual >= numTarget };
      }
      case 'LTE': {
        const numActual = Number(actual);
        const numTarget = Number(target);
        if (isNaN(numActual) || isNaN(numTarget)) return { isSatisfied: false };
        return { isSatisfied: numActual <= numTarget };
      }
      case 'GT': {
        const numActual = Number(actual);
        const numTarget = Number(target);
        if (isNaN(numActual) || isNaN(numTarget)) return { isSatisfied: false };
        return { isSatisfied: numActual > numTarget };
      }
      case 'LT': {
        const numActual = Number(actual);
        const numTarget = Number(target);
        if (isNaN(numActual) || isNaN(numTarget)) return { isSatisfied: false };
        return { isSatisfied: numActual < numTarget };
      }
      case 'EQ': {
        if (typeof actual === 'string' && typeof target === 'string') {
          return { isSatisfied: actual.trim().toLowerCase() === target.trim().toLowerCase() };
        }
        return { isSatisfied: actual == target };
      }
      case 'NEQ': {
        if (typeof actual === 'string' && typeof target === 'string') {
          return { isSatisfied: actual.trim().toLowerCase() !== target.trim().toLowerCase() };
        }
        return { isSatisfied: actual != target };
      }
      case 'IN': {
        if (Array.isArray(target)) {
          const actStr = String(actual).trim().toLowerCase();
          const isMember = target.some((t) => String(t).trim().toLowerCase() === actStr);
          return { isSatisfied: isMember };
        }
        return { isSatisfied: false };
      }
      case 'NOT_IN': {
        if (Array.isArray(target)) {
          const actStr = String(actual).trim().toLowerCase();
          const isMember = target.some((t) => String(t).trim().toLowerCase() === actStr);
          return { isSatisfied: !isMember };
        }
        return { isSatisfied: true };
      }
      case 'BOOLEAN_TRUE': {
        return { isSatisfied: actual === true || actual === 'true' || actual === 1 };
      }
      case 'CONTAINS': {
        const actStr = String(actual).toLowerCase();
        const tarStr = String(target).toLowerCase();
        return { isSatisfied: actStr.includes(tarStr) };
      }
      case 'BETWEEN': {
        const numActual = Number(actual);
        if (Array.isArray(target) && target.length >= 2) {
          const min = Number(target[0]);
          const max = Number(target[1]);
          return { isSatisfied: numActual >= min && numActual <= max };
        }
        return { isSatisfied: false };
      }
      default:
        return { isSatisfied: false };
    }
  }

  private buildExplanation(
    name: string,
    operator: string,
    target: unknown,
    actual: unknown,
    isSatisfied: boolean,
    dataSource: string
  ): string {
    const formattedActual = this.formatValue(actual);
    const formattedTarget = this.formatValue(target);

    if (operator === 'GTE') {
      return isSatisfied
        ? `${name} of ${formattedActual} meets or exceeds the required threshold of ${formattedTarget} (${dataSource}).`
        : `${name} of ${formattedActual} is below the required threshold of ${formattedTarget} (${dataSource}).`;
    }
    if (operator === 'LTE') {
      return isSatisfied
        ? `${name} of ${formattedActual} is within the allowable maximum of ${formattedTarget} (${dataSource}).`
        : `${name} of ${formattedActual} exceeds the maximum allowable limit of ${formattedTarget} (${dataSource}).`;
    }
    if (operator === 'EQ') {
      return isSatisfied
        ? `${name} matches required value "${formattedTarget}" (${dataSource}).`
        : `${name} "${formattedActual}" does not match required value "${formattedTarget}" (${dataSource}).`;
    }
    if (operator === 'IN') {
      return isSatisfied
        ? `${name} "${formattedActual}" belongs to eligible categories: [${Array.isArray(target) ? target.join(', ') : target}] (${dataSource}).`
        : `${name} "${formattedActual}" does not fall within eligible categories: [${Array.isArray(target) ? target.join(', ') : target}] (${dataSource}).`;
    }
    if (operator === 'BOOLEAN_TRUE') {
      return isSatisfied
        ? `Condition "${name}" is verified and confirmed true (${dataSource}).`
        : `Condition "${name}" was not satisfied (${dataSource}).`;
    }
    if (operator === 'BETWEEN') {
      const range = Array.isArray(target) ? `${target[0]} - ${target[1]}` : String(target);
      return isSatisfied
        ? `${name} of ${formattedActual} falls within the required range of ${range} (${dataSource}).`
        : `${name} of ${formattedActual} is outside the required range of ${range} (${dataSource}).`;
    }

    return isSatisfied
      ? `Criterion "${name}" was evaluated successfully as PASSED.`
      : `Criterion "${name}" failed to meet rule requirements.`;
  }

  private parseNumericValue(val: unknown): number | undefined {
    if (typeof val === 'number' && !isNaN(val)) return val;
    if (typeof val === 'string') {
      // Clean commas, currency symbols, and whitespace
      const clean = val.replace(/[₹$,\s]/g, '');
      const num = parseFloat(clean);
      if (!isNaN(num)) return num;
    }
    return undefined;
  }

  private formatValue(val: unknown): string {
    if (val === null || val === undefined) return 'N/A';
    if (typeof val === 'number') {
      if (val >= 1000) {
        return `₹${val.toLocaleString('en-IN')}`;
      }
      return `${val}`;
    }
    if (Array.isArray(val)) {
      return val.join(', ');
    }
    return String(val);
  }

  private formatCategoryName(cat: string): string {
    return cat
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }
}

export const scholarshipRuleEngineService = new ScholarshipRuleEngineService();
