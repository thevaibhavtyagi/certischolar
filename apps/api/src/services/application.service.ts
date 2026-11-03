import { Types } from 'mongoose';
import {
  AuditAction,
  UserRole,
  type ApplicationDecisionInput,
  type QueryApplicationsInput,
  type EvaluationResultItem,
} from '@certischolar/shared';
import {
  ScholarshipApplicationModel,
  type IScholarshipApplicationDocument,
} from '../models/scholarship-application.model.js';
import { ScholarshipModel } from '../models/scholarship.model.js';
import { EvaluationResultModel } from '../models/evaluation-result.model.js';
import { User } from '../models/user.model.js';
import { scholarshipRuleEngineService } from './scholarship-rule-engine.service.js';
import { auditService } from './audit.service.js';
import { AppError } from '../utils/app-error.js';
import { logger } from '../config/logger.js';

export class ApplicationService {
  /**
   * Pre-check eligibility for a student against a scholarship definition without creating an application record.
   * Gives instant, explainable feedback on passed, failed, and missing criteria.
   */
  async preCheckEligibility(
    scholarshipId: string,
    studentId: string
  ): Promise<EvaluationResultItem> {
    const scholarship = await ScholarshipModel.findById(scholarshipId);
    if (!scholarship) {
      throw AppError.notFound(`Scholarship not found: ${scholarshipId}`);
    }

    const studentProfile = await scholarshipRuleEngineService.resolveStudentProfile(studentId);
    return scholarshipRuleEngineService.evaluateScholarship(scholarship, studentProfile);
  }

  /**
   * Submits a formal scholarship application.
   * Performs automated deterministic rule evaluation, persists the evaluation breakdown,
   * sets the initial application status, and records an audit event.
   */
  async submitApplication(
    scholarshipId: string,
    studentId: string
  ): Promise<IScholarshipApplicationDocument & { evaluationResult?: EvaluationResultItem }> {
    const scholarship = await ScholarshipModel.findById(scholarshipId);
    if (!scholarship) {
      throw AppError.notFound(`Scholarship not found: ${scholarshipId}`);
    }

    if (!scholarship.isActive) {
      throw AppError.badRequest(`Scholarship "${scholarship.name}" is currently inactive.`);
    }

    const studentObjId = new Types.ObjectId(studentId);

    // Prevent duplicate submissions for the same scholarship
    const existing = await ScholarshipApplicationModel.findOne({
      scholarshipId: scholarship._id,
      studentId: studentObjId,
    });
    if (existing) {
      throw AppError.conflict(
        `You have already submitted an application for "${scholarship.name}" (Application #${existing.applicationNumber}).`
      );
    }

    // 1. Resolve student profile across M1-M7
    const studentProfile = await scholarshipRuleEngineService.resolveStudentProfile(studentObjId);

    // 2. Execute deterministic rule evaluation
    const evaluation = scholarshipRuleEngineService.evaluateScholarship(scholarship, studentProfile);

    // 3. Persist EvaluationResultModel
    const evaluationDoc = await EvaluationResultModel.create({
      scholarshipId: scholarship._id,
      studentId: studentObjId,
      rulesVersion: scholarship.rulesVersion,
      overallStatus: evaluation.overallStatus,
      eligibilityScore: evaluation.eligibilityScore,
      isAllMandatorySatisfied: evaluation.isAllMandatorySatisfied,
      criteriaEvaluations: evaluation.criteriaEvaluations,
      evaluatedAt: new Date(),
      disclaimer: evaluation.disclaimer,
    });

    // 4. Determine initial application status based on evaluation
    let initialStatus: 'ELIGIBLE' | 'INELIGIBLE' | 'SUBMITTED' = 'SUBMITTED';
    if (evaluation.overallStatus === 'ELIGIBLE') {
      initialStatus = 'ELIGIBLE';
    } else if (evaluation.overallStatus === 'NOT_ELIGIBLE') {
      initialStatus = 'INELIGIBLE';
    } else {
      initialStatus = 'SUBMITTED';
    }

    // 5. Generate human-friendly application number: APP-YYYYMMDD-XXXX
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const applicationNumber = `APP-${dateStr}-${randomSuffix}`;

    const student = await User.findById(studentObjId);
    const studentFullName = student
      ? `${student.firstName} ${student.lastName}`.trim()
      : studentProfile.studentName;

    const application = await ScholarshipApplicationModel.create({
      applicationNumber,
      scholarshipId: scholarship._id,
      studentId: studentObjId,
      studentName: studentFullName,
      studentEmail: student?.email || studentProfile.studentEmail,
      scholarshipName: scholarship.name,
      grantAmount: scholarship.grantAmount,
      status: initialStatus,
      submittedAt: new Date(),
      evaluationResultId: evaluationDoc._id,
    });

    // Backlink application ID to evaluation doc
    evaluationDoc.applicationId = application._id;
    await evaluationDoc.save();

    // 6. Record Audit log
    await auditService.createEntry({
      action: AuditAction.SCHOLARSHIP_APPLICATION_SUBMITTED,
      actor: studentObjId,
      resourceType: 'system',
      resourceId: application._id.toString(),
      metadata: {
        applicationNumber: application.applicationNumber,
        scholarshipCode: scholarship.code,
        scholarshipName: scholarship.name,
        evaluationStatus: evaluation.overallStatus,
        eligibilityScore: evaluation.eligibilityScore,
      },
    });

    logger.info(
      `Scholarship application submitted: ${application.applicationNumber} by student ${studentId} (Result: ${evaluation.overallStatus})`
    );

    return {
      ...application.toObject(),
      evaluationResult: evaluation,
    } as any;
  }

  /**
   * List applications with strict role-based data isolation.
   * Students can ONLY view their own applications.
   * Officers and Admins can view all applications with filters.
   */
  async listApplications(
    query: QueryApplicationsInput,
    userId: string,
    userRole: UserRole
  ): Promise<{
    applications: IScholarshipApplicationDocument[];
    total: number;
    page: number;
    limit: number;
  }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {};

    // Strict student data isolation
    if (userRole === UserRole.STUDENT) {
      filter.studentId = new Types.ObjectId(userId);
    }

    if (query.status && query.status !== 'all') {
      filter.status = query.status;
    }

    if (query.scholarshipId) {
      filter.scholarshipId = new Types.ObjectId(query.scholarshipId);
    }

    if (query.search) {
      filter.$or = [
        { applicationNumber: new RegExp(query.search, 'i') },
        { scholarshipName: new RegExp(query.search, 'i') },
        { studentName: new RegExp(query.search, 'i') },
        { studentEmail: new RegExp(query.search, 'i') },
      ];
    }

    const [applications, total] = await Promise.all([
      ScholarshipApplicationModel.find(filter)
        .populate('scholarshipId', 'code name category grantAmount fundingOrganization')
        .populate('evaluationResultId')
        .sort({ submittedAt: -1 })
        .skip(skip)
        .limit(limit),
      ScholarshipApplicationModel.countDocuments(filter),
    ]);

    const mappedApplications = applications.map((app) => {
      const obj = app.toObject ? app.toObject() : (app as any);
      obj.id = (app._id || app.id).toString();
      return obj;
    });

    return {
      applications: mappedApplications as any,
      total,
      page,
      limit,
    };
  }

  /**
   * Get single application details with explainable evaluation result.
   */
  async getApplicationById(
    applicationId: string,
    userId: string,
    userRole: UserRole
  ): Promise<IScholarshipApplicationDocument> {
    const application = await ScholarshipApplicationModel.findById(applicationId)
      .populate('scholarshipId')
      .populate('evaluationResultId');

    if (!application) {
      throw AppError.notFound(`Application not found: ${applicationId}`);
    }

    // Role verification
    if (userRole === UserRole.STUDENT && application.studentId.toString() !== userId) {
      throw AppError.forbidden('You are not authorized to view another student’s application.');
    }

    return application;
  }

  /**
   * Recalculate/re-evaluate eligibility for an existing application.
   * Invoked when newly reviewed fields (M5) or external verifications (M7) are completed.
   */
  async reEvaluateApplication(
    applicationId: string,
    userId: string,
    userRole: UserRole
  ): Promise<IScholarshipApplicationDocument> {
    const application = await this.getApplicationById(applicationId, userId, userRole);
    const scholarship = await ScholarshipModel.findById(application.scholarshipId);
    if (!scholarship) {
      throw AppError.notFound('Associated scholarship definition no longer exists.');
    }

    // Resolve latest student profile
    const studentProfile = await scholarshipRuleEngineService.resolveStudentProfile(application.studentId);
    const newEvaluation = scholarshipRuleEngineService.evaluateScholarship(scholarship, studentProfile);

    // Update or create evaluation record
    const evaluationDoc = await EvaluationResultModel.create({
      applicationId: application._id,
      scholarshipId: scholarship._id,
      studentId: application.studentId,
      rulesVersion: scholarship.rulesVersion,
      overallStatus: newEvaluation.overallStatus,
      eligibilityScore: newEvaluation.eligibilityScore,
      isAllMandatorySatisfied: newEvaluation.isAllMandatorySatisfied,
      criteriaEvaluations: newEvaluation.criteriaEvaluations,
      evaluatedAt: new Date(),
      disclaimer: newEvaluation.disclaimer,
    });

    application.evaluationResultId = evaluationDoc._id;
    if (application.status !== 'AWARDED' && application.status !== 'REJECTED') {
      if (newEvaluation.overallStatus === 'ELIGIBLE') {
        application.status = 'ELIGIBLE';
      } else if (newEvaluation.overallStatus === 'NOT_ELIGIBLE') {
        application.status = 'INELIGIBLE';
      }
    }

    await application.save();

    await auditService.createEntry({
      action: AuditAction.SCHOLARSHIP_EVALUATION_PERFORMED,
      actor: new Types.ObjectId(userId),
      resourceType: 'system',
      resourceId: application._id.toString(),
      metadata: {
        applicationNumber: application.applicationNumber,
        newOverallStatus: newEvaluation.overallStatus,
        eligibilityScore: newEvaluation.eligibilityScore,
      },
    });

    return application;
  }

  /**
   * Record Scholarship Officer award or rejection decision.
   * Restricted to SCHOLARSHIP_OFFICER and ADMIN roles.
   */
  async decideApplication(
    applicationId: string,
    input: ApplicationDecisionInput,
    officerUserId: string
  ): Promise<IScholarshipApplicationDocument> {
    const application = await ScholarshipApplicationModel.findById(applicationId);
    if (!application) {
      throw AppError.notFound(`Application not found: ${applicationId}`);
    }

    const officerObjId = new Types.ObjectId(officerUserId);
    const prevStatus = application.status;

    application.status = input.status as any;
    application.officerRemarks = input.remarks;
    application.rejectionReason = input.rejectionReason;
    application.reviewedBy = officerObjId;
    application.reviewedAt = new Date();

    if (input.status === 'AWARDED') {
      application.awardedAmount = input.awardedAmount || application.grantAmount;

      // Increment awarded count on scholarship
      await ScholarshipModel.findByIdAndUpdate(application.scholarshipId, {
        $inc: { currentAwardedCount: 1 },
      });

      await auditService.createEntry({
        action: AuditAction.SCHOLARSHIP_AWARDED,
        actor: officerObjId,
        resourceType: 'system',
        resourceId: application._id.toString(),
        metadata: {
          applicationNumber: application.applicationNumber,
          awardedAmount: application.awardedAmount,
          remarks: input.remarks,
        },
      });
    } else if (input.status === 'REJECTED') {
      await auditService.createEntry({
        action: AuditAction.SCHOLARSHIP_REJECTED,
        actor: officerObjId,
        resourceType: 'system',
        resourceId: application._id.toString(),
        metadata: {
          applicationNumber: application.applicationNumber,
          rejectionReason: input.rejectionReason,
          remarks: input.remarks,
        },
      });
    }

    await application.save();
    logger.info(
      `Application ${application.applicationNumber} status changed from ${prevStatus} to ${application.status} by officer ${officerUserId}`
    );

    return application;
  }
}

export const applicationService = new ApplicationService();
