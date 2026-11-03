import { Types } from 'mongoose';
import {
  AuditAction,
  type QueryRecommendationsInput,
  type ScholarshipRecommendationItem,
  type RecommendationBatchItem,
  type ScholarshipComparisonMatrix,
} from '@certischolar/shared';
import { RecommendationBatchModel } from '../models/recommendation.model.js';
import { RecommendationEngineService } from './recommendation-engine.service.js';
import { auditService } from './audit.service.js';
import { logger } from '../config/logger.js';

export class RecommendationService {
  private engineService: RecommendationEngineService;

  constructor() {
    this.engineService = new RecommendationEngineService();
  }

  /**
   * Retrieves personalized scholarship recommendations for a student.
   * If a batch was generated within the last 30 minutes, returns it; otherwise generates fresh.
   */
  async getRecommendationsForStudent(
    studentId: string | Types.ObjectId,
    query?: QueryRecommendationsInput
  ): Promise<{
    batch: RecommendationBatchItem;
    filteredRecommendations: ScholarshipRecommendationItem[];
  }> {
    const studentObjId = new Types.ObjectId(studentId.toString());

    // Check for recent batch
    let batch = await RecommendationBatchModel.findOne({
      studentId: studentObjId,
    })
      .sort({ generatedAt: -1 })
      .lean();

    // If no batch exists or older than 30 minutes, generate fresh
    const isStale =
      !batch ||
      new Date().getTime() - new Date(batch.generatedAt).getTime() > 30 * 60 * 1000;

    if (!batch || isStale) {
      batch = await this.refreshRecommendations(studentObjId, 'ON_DEMAND');
    }

    if (!batch) {
      throw new Error('Failed to generate scholarship recommendations');
    }

    // Filter and sort recommendations according to query
    let filtered = [...(batch.recommendations as unknown as ScholarshipRecommendationItem[])];

    if (query?.category && query.category !== 'all') {
      filtered = filtered.filter((r) => r.recommendationCategory === query.category);
    }

    if (query?.sortBy) {
      filtered.sort((a, b) => {
        let diff = 0;
        if (query.sortBy === 'matchScore') {
          diff = a.compositeScore - b.compositeScore;
        } else if (query.sortBy === 'grantAmount') {
          diff = a.grantAmount - b.grantAmount;
        } else if (query.sortBy === 'deadline') {
          const daysA = a.daysUntilDeadline ?? 9999;
          const daysB = b.daysUntilDeadline ?? 9999;
          diff = daysB - daysA; // so ascending later inverts correctly
        }

        return query.sortOrder === 'asc' ? diff : -diff;
      });
    }

    if (query?.limit && query.limit > 0) {
      filtered = filtered.slice(0, query.limit);
    }

    const batchItem: RecommendationBatchItem = {
      id: batch._id ? batch._id.toString() : undefined,
      studentId: batch.studentId.toString(),
      generatedAt: new Date(batch.generatedAt).toISOString(),
      lastRefreshedAt: new Date(batch.lastRefreshedAt).toISOString(),
      triggerEvent: batch.triggerEvent,
      profileSnapshot: {
        academicPercentage: batch.profileSnapshot?.academicPercentage,
        sgpa: batch.profileSnapshot?.sgpa,
        annualIncome: batch.profileSnapshot?.annualIncome,
        uploadedCategories: batch.profileSnapshot?.uploadedCategories || [],
        documentsCount: batch.profileSnapshot?.documentsCount || 0,
      },
      recommendations: batch.recommendations as unknown as ScholarshipRecommendationItem[],
      totalEvaluated: batch.totalEvaluated,
      totalEligible: batch.totalEligible,
    };

    return {
      batch: batchItem,
      filteredRecommendations: filtered,
    };
  }

  /**
   * Forces re-generation of recommendations against latest upstream M1-M8 state.
   */
  async refreshRecommendations(
    studentId: string | Types.ObjectId,
    triggerEvent: string = 'ON_DEMAND'
  ): Promise<any> {
    const studentObjId = new Types.ObjectId(studentId.toString());

    logger.info(`Generating scholarship recommendations for student: ${studentObjId} (Trigger: ${triggerEvent})`);

    const result = await this.engineService.generateRecommendations(studentObjId);

    const docBatch = await RecommendationBatchModel.create({
      studentId: studentObjId,
      generatedAt: new Date(),
      lastRefreshedAt: new Date(),
      triggerEvent,
      profileSnapshot: {
        academicPercentage: result.studentProfile.academic.percentage,
        sgpa: result.studentProfile.academic.sgpa,
        annualIncome: result.studentProfile.financial.annualIncome,
        uploadedCategories: Array.from(result.studentProfile.uploadedCategories),
        documentsCount: result.studentProfile.uploadedCategories.size,
      },
      recommendations: result.recommendations,
      totalEvaluated: result.totalEvaluated,
      totalEligible: result.totalEligible,
    });

    // Record immutable audit event
    await auditService.createEntry({
      action: AuditAction.RECOMMENDATIONS_GENERATED,
      actor: studentObjId,
      actorRole: 'student',
      resourceType: 'system',
      resourceId: docBatch._id.toString(),
      metadata: {
        triggerEvent,
        totalEvaluated: result.totalEvaluated,
        totalEligible: result.totalEligible,
      },
    });

    return docBatch.toObject();
  }

  /**
   * Generates side-by-side comparative matrix for selected scholarships.
   */
  async compareScholarships(
    studentId: string | Types.ObjectId,
    scholarshipIds: string[]
  ): Promise<ScholarshipComparisonMatrix> {
    const studentObjId = new Types.ObjectId(studentId.toString());

    const { batch } = await this.getRecommendationsForStudent(studentObjId);
    return this.engineService.generateComparisonMatrix(scholarshipIds, batch.recommendations);
  }

  /**
   * Retrieves granular explainability for a single scholarship recommendation.
   */
  async getScholarshipExplainability(
    studentId: string | Types.ObjectId,
    scholarshipId: string
  ): Promise<ScholarshipRecommendationItem | null> {
    const studentObjId = new Types.ObjectId(studentId.toString());
    const { batch } = await this.getRecommendationsForStudent(studentObjId);

    const match = batch.recommendations.find(
      (r) => r.scholarshipId === scholarshipId || r.scholarshipCode === scholarshipId
    );

    return match || null;
  }
}

export const recommendationService = new RecommendationService();
