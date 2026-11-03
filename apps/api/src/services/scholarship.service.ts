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

    // By default, students and public viewers only see active scholarships
    if (query.activeOnly !== false && userRole !== UserRole.ADMIN) {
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

    const mappedScholarships = scholarships.map((s) => {
      const obj = s.toObject ? s.toObject() : (s as any);
      obj.id = (s._id || s.id).toString();
      return obj;
    });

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
    const isObjectId = Types.ObjectId.isValid(idOrCode);
    const query = isObjectId ? { _id: idOrCode } : { code: idOrCode.toUpperCase() };

    const scholarship = await ScholarshipModel.findOne(query);
    if (!scholarship) {
      throw AppError.notFound(`Scholarship not found for identifier: ${idOrCode}`);
    }

    const obj = scholarship.toObject ? scholarship.toObject() : (scholarship as any);
    obj.id = (scholarship._id || scholarship.id).toString();
    return obj as any;
  }

  /**
   * Create a new scholarship definition (Admin only).
   */
  async createScholarship(
    input: CreateScholarshipInput,
    adminUserId: string
  ): Promise<IScholarshipDocument> {
    const existing = await ScholarshipModel.findOne({ code: input.code.toUpperCase() });
    if (existing) {
      throw AppError.conflict(`Scholarship with code "${input.code}" already exists.`);
    }

    const scholarship = await ScholarshipModel.create({
      ...input,
      code: input.code.toUpperCase(),
      createdBy: new Types.ObjectId(adminUserId),
      rulesVersion: 1,
    });

    await auditService.createEntry({
      action: AuditAction.SCHOLARSHIP_CREATED,
      actor: new Types.ObjectId(adminUserId),
      resourceType: 'system',
      resourceId: scholarship._id.toString(),
      metadata: {
        code: scholarship.code,
        name: scholarship.name,
        grantAmount: scholarship.grantAmount,
        criteriaCount: scholarship.criteria.length,
      },
    });

    logger.info(`Scholarship created: ${scholarship.code} by admin ${adminUserId}`);
    return scholarship;
  }

  /**
   * Update an existing scholarship definition (Admin only).
   * Automatically increments rulesVersion when criteria change to preserve audit trail.
   */
  async updateScholarship(
    id: string,
    input: UpdateScholarshipInput,
    adminUserId: string
  ): Promise<IScholarshipDocument> {
    const scholarship = await this.getScholarshipById(id);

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
      actor: new Types.ObjectId(adminUserId),
      resourceType: 'system',
      resourceId: scholarship._id.toString(),
      metadata: {
        code: scholarship.code,
        rulesVersion: scholarship.rulesVersion,
        criteriaChanged,
      },
    });

    logger.info(`Scholarship updated: ${scholarship.code} (v${scholarship.rulesVersion})`);
    return scholarship;
  }

  /**
   * Toggle scholarship active status.
   */
  async toggleActive(id: string, adminUserId: string): Promise<IScholarshipDocument> {
    const scholarship = await this.getScholarshipById(id);
    scholarship.isActive = !scholarship.isActive;
    await scholarship.save();

    await auditService.createEntry({
      action: AuditAction.SCHOLARSHIP_UPDATED,
      actor: new Types.ObjectId(adminUserId),
      resourceType: 'system',
      resourceId: scholarship._id.toString(),
      metadata: {
        code: scholarship.code,
        isActive: scholarship.isActive,
      },
    });

    return scholarship;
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
