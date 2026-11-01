import mongoose from 'mongoose';
import { Queue } from 'bullmq';
import {
  UserRole,
  DocumentStatus,
  DocumentCategory,
  AuditAction,
  m3ToM4PayloadSchema,
  type ClassificationResponse,
  type ClassificationOverrideResponse,
  type M3ToM4Payload,
} from '@certischolar/shared';
import { DocumentModel } from '../models/document.model.js';
import { ClassificationResultModel, type IClassificationResult } from '../models/classification-result.model.js';
import { OcrResultModel } from '../models/ocr-result.model.js';
import { AuditEntryModel } from '../models/audit-entry.model.js';
import { getProfileForCategory } from './classification/extraction-profiles.registry.js';
import { AppError } from '../utils/app-error.js';
import { logger } from '../config/logger.js';
import { getRedisClient } from '../config/redis.js';

let readyForExtractionQueueInstance: Queue | null = null;

function getReadyForExtractionQueue(): Queue {
  if (!readyForExtractionQueueInstance) {
    readyForExtractionQueueInstance = new Queue('document.ready-for-extraction', {
      connection: getRedisClient(),
    });
  }
  return readyForExtractionQueueInstance;
}

export class ClassificationService {
  /**
   * Retrieves classification metadata, confidence, matched signals, and alternatives for a document
   */
  async getClassificationResult(
    documentIdentifier: string,
    userId: string,
    userRole: UserRole
  ): Promise<ClassificationResponse> {
    const document = await this.resolveAndAuthorizeDocument(documentIdentifier, userId, userRole);

    const classificationResult: IClassificationResult | null = await ClassificationResultModel.findOne({
      documentId: document._id,
    });

    if (!classificationResult) {
      if (document.status === DocumentStatus.CLASSIFYING) {
        throw AppError.badRequest('Document classification is currently in progress', 'CLASSIFICATION_IN_PROGRESS');
      }
      if (document.status === DocumentStatus.CLASSIFICATION_FAILED) {
        throw AppError.badRequest('Classification failed for this document', 'CLASSIFICATION_FAILED');
      }
      throw AppError.notFound('Classification data not yet available for this document', 'CLASSIFICATION_NOT_FOUND');
    }

    return {
      id: classificationResult._id.toString(),
      documentId: document._id.toString(),
      publicId: document.publicId,
      ocrResultId: classificationResult.ocrResultId.toString(),
      detectedCategory: classificationResult.detectedCategory,
      detectedSubcategory: classificationResult.detectedSubcategory,
      declaredCategory: classificationResult.declaredCategory,
      confidence: classificationResult.confidence,
      mismatchDetected: classificationResult.mismatchDetected,
      requiresReview: classificationResult.requiresReview,
      reviewReason: classificationResult.reviewReason,
      extractionProfileId: classificationResult.extractionProfileId,
      matchedSignals: classificationResult.matchedSignals || [],
      alternativePredictions: classificationResult.alternativePredictions || [],
      classifierVersion: classificationResult.classifierVersion,
      manualOverride: classificationResult.manualOverride
        ? {
            overriddenBy: classificationResult.manualOverride.overriddenBy.toString(),
            overriddenAt: classificationResult.manualOverride.overriddenAt.toISOString(),
            previousCategory: classificationResult.manualOverride.previousCategory,
            newCategory: classificationResult.manualOverride.newCategory,
            reason: classificationResult.manualOverride.reason,
          }
        : undefined,
      createdAt: classificationResult.createdAt.toISOString(),
      updatedAt: classificationResult.updatedAt.toISOString(),
    };
  }

  /**
   * Allows Verification Officers and Admins to manually correct document classification
   * and resume automated pipeline into Module M4 (Field Extraction)
   */
  async overrideClassification(
    documentIdentifier: string,
    newCategory: DocumentCategory,
    reason: string,
    userId: string,
    userRole: UserRole
  ): Promise<ClassificationOverrideResponse> {
    if (userRole !== UserRole.VERIFICATION_OFFICER && userRole !== UserRole.ADMIN) {
      throw AppError.forbidden('Only Verification Officers and Administrators can override document classification');
    }

    const document = await this.resolveAndAuthorizeDocument(documentIdentifier, userId, userRole);

    const classificationResult: IClassificationResult | null = await ClassificationResultModel.findOne({
      documentId: document._id,
    });

    if (!classificationResult) {
      throw AppError.notFound('No existing classification found to override', 'CLASSIFICATION_NOT_FOUND');
    }

    const previousCategory = classificationResult.detectedCategory;
    const newProfile = getProfileForCategory(newCategory);

    // 1. Update Classification Result
    classificationResult.detectedCategory = newCategory;
    classificationResult.extractionProfileId = newProfile.profileId;
    classificationResult.requiresReview = false;
    classificationResult.reviewReason = undefined;
    classificationResult.mismatchDetected = false;
    classificationResult.manualOverride = {
      overriddenBy: new mongoose.Types.ObjectId(userId),
      overriddenAt: new Date(),
      previousCategory,
      newCategory,
      reason,
    };
    await classificationResult.save();

    // 2. Update Document
    document.detectedCategory = newCategory;
    document.extractionProfileId = newProfile.profileId;
    document.classificationReviewReason = undefined;
    document.status = DocumentStatus.CLASSIFIED;
    document.processingHistory.push({
      status: DocumentStatus.CLASSIFIED,
      timestamp: new Date(),
      actor: userId,
      details: {
        action: 'MANUAL_CLASSIFICATION_OVERRIDE',
        previousCategory,
        newCategory,
        reason,
        profileId: newProfile.profileId,
      },
    });
    await document.save();

    // 3. Log Audit Entry
    await AuditEntryModel.create({
      action: AuditAction.DOCUMENT_CLASSIFICATION_OVERRIDDEN,
      actor: new mongoose.Types.ObjectId(userId),
      actorRole: userRole,
      resourceType: 'document',
      resourceId: document._id.toString(),
      metadata: {
        previousCategory,
        newCategory,
        reason,
        profileId: newProfile.profileId,
      },
    });

    // 4. Publish M3-to-M4 payload to resume extraction pipeline
    if (document.storageKey) {
      const ocrResult = await OcrResultModel.findOne({ documentId: document._id });
      if (ocrResult) {
        const m3ToM4Payload: M3ToM4Payload = {
          version: '1.0',
          documentId: document._id.toString(),
          ocrResultId: ocrResult._id.toString(),
          classificationResultId: classificationResult._id.toString(),
          detectedCategory: newCategory,
          extractionProfileId: newProfile.profileId,
          confidence: 1.0, // Human verified confidence
          storageKey: document.storageKey,
          mimeType: document.mimeType,
          classifiedAt: new Date().toISOString(),
        };

        m3ToM4PayloadSchema.parse(m3ToM4Payload);

        const extractionQueue = getReadyForExtractionQueue();
        await extractionQueue.add('ready-for-extraction', m3ToM4Payload, {
          jobId: `m3-override-${document._id}-${Date.now()}`,
          removeOnComplete: true,
        });

        logger.info(
          `Manual classification override enqueued M3-to-M4 handoff for doc ${document.publicId}`
        );
      }
    }

    logger.info(
      `Classification successfully overridden for doc ${document.publicId} by officer ${userId}: ${previousCategory} -> ${newCategory}`
    );

    return {
      documentId: document.publicId,
      status: DocumentStatus.CLASSIFIED,
      previousCategory,
      newCategory,
      extractionProfileId: newProfile.profileId,
      message: `Document category successfully overridden to ${newCategory} and routed to profile ${newProfile.profileId}`,
    };
  }

  private async resolveAndAuthorizeDocument(
    identifier: string,
    userId: string,
    userRole: UserRole
  ) {
    let document = null;
    if (mongoose.Types.ObjectId.isValid(identifier)) {
      document = await DocumentModel.findById(identifier);
    }
    if (!document) {
      document = await DocumentModel.findOne({ publicId: identifier });
    }

    if (!document) {
      throw AppError.notFound('Document not found', 'DOCUMENT_NOT_FOUND');
    }

    // Students may only view their own documents
    if (userRole === UserRole.STUDENT) {
      if (document.owner.toString() !== userId) {
        throw AppError.forbidden('You are not authorized to access this document', 'FORBIDDEN_DOCUMENT_ACCESS');
      }
    }

    return document;
  }
}

export const classificationService = new ClassificationService();
