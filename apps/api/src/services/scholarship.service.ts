import { Types } from 'mongoose';
import {
  AuditAction,
  type CreateScholarshipInput,
  type UpdateScholarshipInput,
  type QueryScholarshipsInput,
  type HypotheticalEvaluationInput,
  type EvaluationResultItem,
  type ScholarshipCriterion,
  UserRole,
} from '@certischolar/shared';
import { ScholarshipModel, type IScholarshipDocument } from '../models/scholarship.model.js';
import { scholarshipRuleEngineService } from './scholarship-rule-engine.service.js';
import { auditService } from './audit.service.js';
import { AppError } from '../utils/app-error.js';
import { logger } from '../config/logger.js';

export class ScholarshipService {
  private serializeScholarship(scholarship: IScholarshipDocument): IScholarshipDocument {
    const obj = scholarship.toObject ? scholarship.toObject() : (scholarship as any);
    obj.id = (scholarship._id || scholarship.id).toString();
    return obj as IScholarshipDocument;
  }

  private async findScholarshipDocument(idOrCode: string): Promise<IScholarshipDocument> {
    const isObjectId = Types.ObjectId.isValid(idOrCode);
    const query = isObjectId ? { _id: idOrCode } : { code: idOrCode.toUpperCase() };

    const scholarship = await ScholarshipModel.findOne(query);
    if (!scholarship) {
      throw AppError.notFound(`Scholarship not found for identifier: ${idOrCode}`);
    }

    return scholarship;
  }

  /**
   * List all scholarships with optional category, search, and active status filters.
   */
  async listScholarships(
    query: QueryScholarshipsInput,
    userRole?: UserRole
  ): Promise<{ scholarships: IScholarshipDocument[]; total: number; page: number; limit: number }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {};

    const canViewInactive =
      userRole === UserRole.ADMIN || userRole === UserRole.SCHOLARSHIP_OFFICER;

    // Students and unprivileged viewers only see active scholarships
    if (query.activeOnly !== false || !canViewInactive) {
      filter.isActive = true;
    }

    if (query.category) {
      filter.category = new RegExp(query.category, 'i');
    }

    if (query.search) {
      filter.$or = [
        { name: new RegExp(query.search, 'i') },
        { code: new RegExp(query.search, 'i') },
        { fundingOrganization: new RegExp(query.search, 'i') },
      ];
    }

    const [scholarships, total] = await Promise.all([
      ScholarshipModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      ScholarshipModel.countDocuments(filter),
    ]);

    const mappedScholarships = scholarships.map((s) => this.serializeScholarship(s));

    return {
      scholarships: mappedScholarships as any,
      total,
      page,
      limit,
    };
  }

  /**
   * Get single scholarship by ID or Code.
   */
  async getScholarshipById(idOrCode: string): Promise<IScholarshipDocument> {
    const scholarship = await this.findScholarshipDocument(idOrCode);
    return this.serializeScholarship(scholarship);
  }

  /**
   * Create a new scholarship definition (Scholarship Officer or Admin).
   */
  async createScholarship(
    input: CreateScholarshipInput,
    actorUserId: string,
    actorRole: UserRole = UserRole.ADMIN
  ): Promise<IScholarshipDocument> {
    const existing = await ScholarshipModel.findOne({ code: input.code.toUpperCase() });
    if (existing) {
      throw AppError.conflict(`Scholarship with code "${input.code}" already exists.`);
    }

    const scholarship = await ScholarshipModel.create({
      ...input,
      code: input.code.toUpperCase(),
      createdBy: new Types.ObjectId(actorUserId),
      rulesVersion: 1,
    });

    await auditService.createEntry({
      action: AuditAction.SCHOLARSHIP_CREATED,
      actor: new Types.ObjectId(actorUserId),
      actorRole,
      resourceType: 'system',
      resourceId: scholarship._id.toString(),
      metadata: {
        code: scholarship.code,
        name: scholarship.name,
        grantAmount: scholarship.grantAmount,
        criteriaCount: scholarship.criteria.length,
      },
    });

    logger.info(`Scholarship created: ${scholarship.code} by ${actorRole} ${actorUserId}`);
    return this.serializeScholarship(scholarship);
  }

  /**
   * Update an existing scholarship definition (Scholarship Officer or Admin).
   * Automatically increments rulesVersion when criteria change to preserve audit trail.
   */
  async updateScholarship(
    id: string,
    input: UpdateScholarshipInput,
    actorUserId: string,
    actorRole: UserRole = UserRole.ADMIN
  ): Promise<IScholarshipDocument> {
    const scholarship = await this.findScholarshipDocument(id);

    if (input.code && input.code.toUpperCase() !== scholarship.code) {
      const existing = await ScholarshipModel.findOne({
        code: input.code.toUpperCase(),
        _id: { $ne: scholarship._id },
      });
      if (existing) {
        throw AppError.conflict(`Scholarship with code "${input.code}" already exists.`);
      }
      scholarship.code = input.code.toUpperCase();
    }

    // Check if criteria or rules are being modified
    let criteriaChanged = false;
    if (input.criteria && JSON.stringify(input.criteria) !== JSON.stringify(scholarship.criteria)) {
      scholarship.criteria = input.criteria as ScholarshipCriterion[];
      criteriaChanged = true;
    }

    if (input.name) scholarship.name = input.name;
    if (input.description) scholarship.description = input.description;
    if (input.fundingOrganization) scholarship.fundingOrganization = input.fundingOrganization;
    if (input.category) scholarship.category = input.category;
    if (input.grantAmount !== undefined) scholarship.grantAmount = input.grantAmount;
    if (input.academicYear) scholarship.academicYear = input.academicYear;
    if (input.applicationStartDate) scholarship.applicationStartDate = new Date(input.applicationStartDate);
    if (input.applicationEndDate) scholarship.applicationEndDate = new Date(input.applicationEndDate);
    if (input.maxRecipients !== undefined) scholarship.maxRecipients = input.maxRecipients;
    if (input.requiredDocumentCategories) scholarship.requiredDocumentCategories = input.requiredDocumentCategories;
    if (input.isActive !== undefined) scholarship.isActive = input.isActive;

    if (criteriaChanged) {
      scholarship.rulesVersion += 1;
    }

    await scholarship.save();

    await auditService.createEntry({
      action: AuditAction.SCHOLARSHIP_UPDATED,
      actor: new Types.ObjectId(actorUserId),
      actorRole,
      resourceType: 'system',
      resourceId: scholarship._id.toString(),
      metadata: {
        code: scholarship.code,
        rulesVersion: scholarship.rulesVersion,
        criteriaChanged,
      },
    });

    logger.info(`Scholarship updated: ${scholarship.code} (v${scholarship.rulesVersion})`);
    return this.serializeScholarship(scholarship);
  }

  /**
   * Toggle scholarship active status (Scholarship Officer or Admin).
   */
  async toggleActive(
    id: string,
    actorUserId: string,
    actorRole: UserRole = UserRole.ADMIN
  ): Promise<IScholarshipDocument> {
    const scholarship = await this.findScholarshipDocument(id);
    scholarship.isActive = !scholarship.isActive;
    await scholarship.save();

    await auditService.createEntry({
      action: AuditAction.SCHOLARSHIP_UPDATED,
      actor: new Types.ObjectId(actorUserId),
      actorRole,
      resourceType: 'system',
      resourceId: scholarship._id.toString(),
      metadata: {
        code: scholarship.code,
        isActive: scholarship.isActive,
      },
    });

    return this.serializeScholarship(scholarship);
  }

  /**
   * Run hypothetical simulation for a scholarship definition.
   */
  async evaluateHypothetical(
    scholarshipId: string,
    input: HypotheticalEvaluationInput
  ): Promise<EvaluationResultItem> {
    const scholarship = await this.getScholarshipById(scholarshipId);
    return scholarshipRuleEngineService.evaluateHypothetical(scholarship, input);
  }
}

export const scholarshipService = new ScholarshipService();
