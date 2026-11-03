import mongoose from 'mongoose';
import { Queue, type Job } from 'bullmq';
import {
  DocumentStatus,
  AuditAction,
  m3ToM4PayloadSchema,
  type M3ToM4Payload,
} from '@certischolar/shared';
import { logger } from '../config/logger.js';
import { getRedisClient } from '../config/redis.js';
import { DocumentModel, type IDocument } from '../models/document.model.js';
import { OcrResultModel, type IOcrResult } from '../models/ocr-result.model.js';
import {
  ClassificationResultModel,
  type IClassificationResult,
} from '../models/classification-result.model.js';
import { AuditEntryModel } from '../models/audit-entry.model.js';
import { documentClassifierService } from '../services/classification/document-classifier.service.js';
import {
  READY_FOR_EXTRACTION_QUEUE,
  type ClassifyDocumentJobData,
  type ClassifyDocumentJobResult,
} from '../jobs/classify-document.job.js';

let readyForExtractionQueueInstance: Queue | null = null;

export function getReadyForExtractionQueue(): Queue {
  if (!readyForExtractionQueueInstance) {
    readyForExtractionQueueInstance = new Queue(READY_FOR_EXTRACTION_QUEUE, {
      connection: getRedisClient(),
    });
  }
  return readyForExtractionQueueInstance;
}

export function setReadyForExtractionQueue(queue: Queue | null): void {
  readyForExtractionQueueInstance = queue;
}

export async function closeReadyForExtractionQueue(): Promise<void> {
  if (readyForExtractionQueueInstance) {
    await readyForExtractionQueueInstance.close();
    readyForExtractionQueueInstance = null;
    logger.info(`Queue "${READY_FOR_EXTRACTION_QUEUE}" closed cleanly`);
  }
}

// Terminal or advanced downstream stages beyond classification
const POST_CLASSIFICATION_STATUSES = new Set<DocumentStatus>([
  DocumentStatus.CLASSIFIED,
  DocumentStatus.EXTRACTING,
  DocumentStatus.EXTRACTED,
  DocumentStatus.REVIEW_PENDING,
  DocumentStatus.REVIEW_IN_PROGRESS,
  DocumentStatus.REVIEWED,
  DocumentStatus.PROCESSING_COMPLETE,
  DocumentStatus.REJECTED,
  DocumentStatus.DELETED,
]);

export async function processClassifyDocumentJob(
  job: Job<ClassifyDocumentJobData>
): Promise<ClassifyDocumentJobResult> {
  const { documentId, ocrResultId, requestedType, storageKey, mimeType, correlationId } = job.data;

  logger.info(`[Classification Job ${job.id}] Initiating classification for document ${documentId}`, {
    ocrResultId,
    requestedType,
    correlationId,
    attempt: job.attemptsMade + 1,
  });

  let document: IDocument | null = null;

  try {
    // 1. Load document from DB
    if (mongoose.Types.ObjectId.isValid(documentId)) {
      document = await DocumentModel.findById(documentId);
    }
    if (!document) {
      document = await DocumentModel.findOne({ publicId: documentId });
    }

    if (!document) {
      throw new Error(`Document not found in database: ${documentId}`);
    }

    // 2. IDEMPOTENCY CHECK: If already classified or downstream, skip
    if (POST_CLASSIFICATION_STATUSES.has(document.status)) {
      logger.info(
        `[Idempotency Skip] Document ${documentId} is already in state "${document.status}". Skipping classification job.`
      );
      return {
        success: true,
        documentId,
        status: document.status,
        skipped: true,
      };
    }

    // 3. Update status to CLASSIFYING
    document.status = DocumentStatus.CLASSIFYING;
    document.processingHistory.push({
      status: DocumentStatus.CLASSIFYING,
      timestamp: new Date(),
      actor: 'WORKER_CLASSIFIER',
      details: { attempt: job.attemptsMade + 1, correlationId },
    });
    await document.save();

    // Audit event: Classification Started
    await AuditEntryModel.create({
      action: AuditAction.DOCUMENT_CLASSIFICATION_STARTED,
      actor: null,
      actorRole: 'SYSTEM_WORKER',
      resourceType: 'document',
      resourceId: documentId,
      metadata: { attempt: job.attemptsMade + 1, ocrResultId },
      correlationId,
    });

    // 4. Retrieve complete OCR Result from MongoDB
    let ocrResult: IOcrResult | null = null;
    if (mongoose.Types.ObjectId.isValid(ocrResultId)) {
      ocrResult = await OcrResultModel.findById(ocrResultId);
    }
    if (!ocrResult) {
      ocrResult = await OcrResultModel.findOne({ documentId: document._id });
    }

    if (!ocrResult) {
      throw new Error(`OCR result not found for document ${documentId} (ocrResultId: ${ocrResultId})`);
    }

    // 5. Execute Classification Engine
    const outcome = documentClassifierService.classify({
      fullText: ocrResult.full_text || '',
      declaredType: document.documentType,
      pages: ocrResult.pages?.map((p) => ({
        page_number: p.page_number,
        lines: (p.lines || []).map((l) => ({
          text: l.text,
          bbox: l.bbox,
        })),
      })),
    });

    logger.info(
      `Classification completed for doc ${documentId}: detected="${outcome.detectedCategory}" (conf=${outcome.confidence}), requiresReview=${outcome.requiresReview}`
    );

    // 6. Persist Classification Result in MongoDB
    const classificationResult: IClassificationResult = await ClassificationResultModel.findOneAndUpdate(
      { documentId: document._id },
      {
        documentId: document._id,
        publicDocumentId: document.publicId,
        ocrResultId: ocrResult._id,
        detectedCategory: outcome.detectedCategory,
        detectedSubcategory: outcome.detectedSubcategory,
        declaredCategory: document.documentType,
        confidence: outcome.confidence,
        mismatchDetected: outcome.mismatchDetected,
        requiresReview: outcome.requiresReview,
        reviewReason: outcome.reviewReason,
        extractionProfileId: outcome.extractionProfileId,
        matchedSignals: outcome.matchedSignals,
        alternativePredictions: outcome.alternativePredictions,
        classifierVersion: outcome.classifierVersion,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    // 7. Update Document Status & Profile
    document.detectedCategory = outcome.detectedCategory;
    document.extractionProfileId = outcome.extractionProfileId;

    if (outcome.requiresReview) {
      // Escalates to human verification officer review
      document.status = DocumentStatus.REVIEW_PENDING;
      document.classificationReviewReason = outcome.reviewReason;
      document.processingHistory.push({
        status: DocumentStatus.REVIEW_PENDING,
        timestamp: new Date(),
        actor: 'WORKER_CLASSIFIER',
        details: {
          classificationResultId: classificationResult._id.toString(),
          reason: outcome.reviewReason,
          confidence: outcome.confidence,
          detectedCategory: outcome.detectedCategory,
          declaredCategory: document.documentType,
          mismatch: outcome.mismatchDetected,
        },
      });
      await document.save();

      // Audit event: Review Flagged
      await AuditEntryModel.create({
        action: AuditAction.DOCUMENT_CLASSIFICATION_REVIEW_FLAGGED,
        actor: null,
        actorRole: 'SYSTEM_WORKER',
        resourceType: 'document',
        resourceId: documentId,
        metadata: {
          classificationResultId: classificationResult._id.toString(),
          reason: outcome.reviewReason,
          detectedCategory: outcome.detectedCategory,
          confidence: outcome.confidence,
          mismatchDetected: outcome.mismatchDetected,
        },
        correlationId,
      });

      logger.warn(
        `Document ${documentId} flagged for human review. Reason: ${outcome.reviewReason}. Paused pipeline before extraction.`
      );

      return {
        success: true,
        documentId,
        classificationResultId: classificationResult._id.toString(),
        detectedCategory: outcome.detectedCategory,
        confidence: outcome.confidence,
        status: DocumentStatus.REVIEW_PENDING,
        requiresReview: true,
        reviewReason: outcome.reviewReason,
      };
    }

    // High confidence & no mismatch: mark CLASSIFIED and publish to M4 extraction queue
    document.status = DocumentStatus.CLASSIFIED;
    document.processingHistory.push({
      status: DocumentStatus.CLASSIFIED,
      timestamp: new Date(),
      actor: 'WORKER_CLASSIFIER',
      details: {
        classificationResultId: classificationResult._id.toString(),
        detectedCategory: outcome.detectedCategory,
        confidence: outcome.confidence,
        extractionProfileId: outcome.extractionProfileId,
      },
    });
    await document.save();

    // Audit event: Classification Completed
    await AuditEntryModel.create({
      action: AuditAction.DOCUMENT_CLASSIFIED,
      actor: null,
      actorRole: 'SYSTEM_WORKER',
      resourceType: 'document',
      resourceId: documentId,
      metadata: {
        classificationResultId: classificationResult._id.toString(),
        detectedCategory: outcome.detectedCategory,
        confidence: outcome.confidence,
        extractionProfileId: outcome.extractionProfileId,
      },
      correlationId,
    });

    // 8. Publish M3-to-M4 Payload on 'document.ready-for-extraction'
    const m3ToM4Payload: M3ToM4Payload = {
      version: '1.0',
      documentId: document._id.toString(),
      ocrResultId: ocrResult._id.toString(),
      classificationResultId: classificationResult._id.toString(),
      detectedCategory: outcome.detectedCategory,
      detectedSubcategory: outcome.detectedSubcategory,
      extractionProfileId: outcome.extractionProfileId,
      confidence: outcome.confidence,
      storageKey,
      mimeType,
      classifiedAt: new Date().toISOString(),
    };

    m3ToM4PayloadSchema.parse(m3ToM4Payload);

    const extractionQueue = getReadyForExtractionQueue();
    await extractionQueue.add('ready-for-extraction', m3ToM4Payload, {
      jobId: `m3-handshake-${document._id}-${Date.now()}`,
      removeOnComplete: true,
    });

    logger.info(
      `Classification succeeded for doc ${documentId}. Published M3-to-M4 message to queue "${READY_FOR_EXTRACTION_QUEUE}".`
    );

    return {
      success: true,
      documentId,
      classificationResultId: classificationResult._id.toString(),
      detectedCategory: outcome.detectedCategory,
      confidence: outcome.confidence,
      status: DocumentStatus.CLASSIFIED,
      requiresReview: false,
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    const maxAttempts = job.opts?.attempts || 1;
    const isFinalAttempt = job.attemptsMade + 1 >= maxAttempts;

    logger.error(
      `Classification failed for document ${documentId} (attempt ${job.attemptsMade + 1}/${maxAttempts}, final=${isFinalAttempt}): ${errorMsg}`
    );

    if (document) {
      if (isFinalAttempt) {
        document.status = DocumentStatus.CLASSIFICATION_FAILED;
        document.processingHistory.push({
          status: DocumentStatus.CLASSIFICATION_FAILED,
          timestamp: new Date(),
          actor: 'WORKER_CLASSIFIER',
          details: { error: errorMsg, attempt: job.attemptsMade + 1, final: true },
        });
        await document.save().catch((saveErr) => {
          logger.error(`Failed to update document status to CLASSIFICATION_FAILED: ${saveErr.message}`);
        });

        await AuditEntryModel.create({
          action: AuditAction.DOCUMENT_CLASSIFICATION_FAILED,
          actor: null,
          actorRole: 'SYSTEM_WORKER',
          resourceType: 'document',
          resourceId: documentId,
          metadata: { error: errorMsg, attempt: job.attemptsMade + 1, final: true },
          correlationId,
        }).catch((auditErr) => {
          logger.error(`Failed to record classification failure audit entry: ${auditErr.message}`);
        });
      } else {
        // Intermediate failure - keep status as CLASSIFYING while BullMQ retries
        document.processingHistory.push({
          status: DocumentStatus.CLASSIFYING,
          timestamp: new Date(),
          actor: 'WORKER_CLASSIFIER',
          details: {
            error: errorMsg,
            attempt: job.attemptsMade + 1,
            maxAttempts,
            retrying: true,
          },
        });
        await document.save().catch((saveErr) => {
          logger.error(`Failed to record retry attempt in document history: ${saveErr.message}`);
        });
      }
    }

    throw error;
  }
}
