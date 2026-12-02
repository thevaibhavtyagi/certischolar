import { Types } from 'mongoose';
import {
  AuditAction,
  type QueryRecommendationsInput,
  type ScholarshipRecommendationItem,
  type RecommendationBatchItem,
  type ScholarshipComparisonMatrix,
} from '@certischolar/shared';
import { RecommendationBatchModel } from '../models/recommendation.model.js';
import { DocumentModel } from '../models/document.model.js';
import { AcademicCalculationModel } from '../models/academic-calculation.model.js';
import { ScholarshipApplicationModel } from '../models/scholarship-application.model.js';
import { ScholarshipModel } from '../models/scholarship.model.js';
import { VerificationResultModel } from '../models/verification-result.model.js';
import { ReviewRecordModel } from '../models/review-record.model.js';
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

    // Regenerate immediately if batch is missing, > 30m old, or any upstream document/evaluation/scholarship changed since generation
    const isAgeStale =
      !batch ||
      new Date().getTime() - new Date(batch.generatedAt).getTime() > 30 * 60 * 1000;
    const isUpstreamStale = batch
      ? await this.hasUpstreamUpdatesSince(studentObjId, new Date(batch.generatedAt))
      : false;

    if (!batch || isAgeStale || isUpstreamStale) {
      batch = await this.refreshRecommendations(
        studentObjId,
        isUpstreamStale ? 'UPSTREAM_CHANGE' : 'ON_DEMAND'
      );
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
   * Detects whether student documents, academic calculations, reviews, authority checks,
   * submitted applications, or active scholarship definitions changed after batch generation.
   */
  private async hasUpstreamUpdatesSince(
    studentId: Types.ObjectId,
    generatedAt: Date
  ): Promise<boolean> {
    try {
      const [latestDoc, latestApp, latestCalc, latestScholarship] = await Promise.all([
        DocumentModel.findOne({ owner: studentId }).sort({ updatedAt: -1 }).select('updatedAt').lean(),
        ScholarshipApplicationModel.findOne({ studentId }).sort({ updatedAt: -1 }).select('updatedAt').lean(),
        AcademicCalculationModel.findOne({ studentId }).sort({ createdAt: -1 }).select('createdAt').lean(),
        ScholarshipModel.findOne({}).sort({ updatedAt: -1 }).select('updatedAt').lean(),
      ]);

      const genMs = generatedAt.getTime();
      const timestamps = [
        (latestDoc as any)?.updatedAt,
        (latestApp as any)?.updatedAt,
        (latestCalc as any)?.createdAt,
        (latestScholarship as any)?.updatedAt,
      ];

      if (timestamps.some((t) => t && new Date(t).getTime() > genMs)) {
        return true;
      }

      // Check review/verification changes scoped to the student's documents
      const studentDocIds = await DocumentModel.find({ owner: studentId }).select('_id').lean();
      if (studentDocIds.length > 0) {
        const ids = studentDocIds.map((d) => d._id);
        const [latestReview, latestVerification] = await Promise.all([
          ReviewRecordModel.findOne({ documentId: { $in: ids } }).sort({ reviewedAt: -1 }).select('reviewedAt').lean(),
          VerificationResultModel.findOne({ documentId: { $in: ids } }).sort({ updatedAt: -1 }).select('updatedAt').lean(),
        ]);
        if (
          ((latestReview as any)?.reviewedAt && new Date((latestReview as any).reviewedAt).getTime() > genMs) ||
          ((latestVerification as any)?.updatedAt && new Date((latestVerification as any).updatedAt).getTime() > genMs)
        ) {
          return true;
        }
      }

      return false;
    } catch {
      return false;
    }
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
