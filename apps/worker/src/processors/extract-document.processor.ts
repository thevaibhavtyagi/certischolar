import { Job, Queue } from 'bullmq';
import mongoose from 'mongoose';
import {
  DocumentStatus,
  AuditAction,
  m4ToM5PayloadSchema,
  type M4ToM5Payload,
} from '@certischolar/shared';
import { logger } from '../config/logger.js';
import { getRedisClient } from '../config/redis.js';
import { DocumentModel, type IDocument } from '../models/document.model.js';
import { OcrResultModel, type IOcrResult } from '../models/ocr-result.model.js';
import { ClassificationResultModel, type IClassificationResult } from '../models/classification-result.model.js';
import { ExtractionResultModel, type IExtractionResult } from '../models/extraction-result.model.js';
import { AuditEntryModel } from '../models/audit-entry.model.js';
import { fieldExtractorService } from '../services/extraction/field-extractor.service.js';
import {
  READY_FOR_REVIEW_QUEUE,
  type ExtractDocumentJobData,
  type ExtractDocumentJobResult,
} from '../jobs/extract-document.job.js';

let readyForReviewQueueInstance: Queue | null = null;

export function getReadyForReviewQueue(): Queue {
  if (!readyForReviewQueueInstance) {
    readyForReviewQueueInstance = new Queue(READY_FOR_REVIEW_QUEUE, {
      connection: getRedisClient(),
    });
  }
  return readyForReviewQueueInstance;
}

export function setReadyForReviewQueue(queue: Queue | null): void {
  readyForReviewQueueInstance = queue;
}

export async function closeReadyForReviewQueue(): Promise<void> {
  if (readyForReviewQueueInstance) {
    await readyForReviewQueueInstance.close();
    readyForReviewQueueInstance = null;
  }
}

// Terminal or downstream states where re-running extraction is skipped
const POST_EXTRACTION_STATUSES = new Set<string>([
  DocumentStatus.EXTRACTED,
  DocumentStatus.REVIEW_PENDING,
  DocumentStatus.REVIEW_IN_PROGRESS,
  DocumentStatus.REVIEWED,
  DocumentStatus.PROCESSING_COMPLETE,
  DocumentStatus.REJECTED,
  DocumentStatus.DELETED,
]);

/**
 * BullMQ Processor for 'document.ready-for-extraction'
 */
export async function processExtractDocumentJob(
  job: Job<ExtractDocumentJobData>
): Promise<ExtractDocumentJobResult> {
  const {
    documentId,
    ocrResultId,
    classificationResultId,
    detectedCategory,
    extractionProfileId,
    correlationId,
  } = job.data;

  logger.info(
    `[ExtractDocumentWorker] Starting field extraction for document ${documentId} (Category: ${detectedCategory}, Profile: ${extractionProfileId}, attempt ${job.attemptsMade + 1})`
  );

  let document: IDocument | null = null;

  try {
    // 1. Resolve Document
    if (mongoose.Types.ObjectId.isValid(documentId)) {
      document = await DocumentModel.findById(documentId);
    }
    if (!document) {
      document = await DocumentModel.findOne({ publicId: documentId });
    }

    if (!document) {
      throw new Error(`Document not found in database: ${documentId}`);
    }

    // 2. IDEMPOTENCY CHECK
    if (POST_EXTRACTION_STATUSES.has(document.status)) {
      logger.info(
        `[Idempotency Skip] Document ${documentId} is already in state "${document.status}". Skipping field extraction job.`
      );
      return {
        success: true,
        documentId,
        detectedCategory,
        status: document.status,
        skipped: true,
      };
    }

    // 3. Mark status as EXTRACTING
    document.status = DocumentStatus.EXTRACTING;
    document.processingHistory.push({
      status: DocumentStatus.EXTRACTING,
      timestamp: new Date(),
      actor: 'WORKER_EXTRACTOR',
      details: { attempt: job.attemptsMade + 1, correlationId },
    });
    await document.save();

    // Audit event: Extraction Started
    await AuditEntryModel.create({
      action: AuditAction.DOCUMENT_EXTRACTION_STARTED,
      actor: null,
      actorRole: 'SYSTEM_WORKER',
      resourceType: 'document',
      resourceId: documentId,
      metadata: { attempt: job.attemptsMade + 1, ocrResultId, extractionProfileId },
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

    // Retrieve Classification Result if available
    let classificationResult: IClassificationResult | null = null;
    if (classificationResultId && mongoose.Types.ObjectId.isValid(classificationResultId)) {
      classificationResult = await ClassificationResultModel.findById(classificationResultId);
    }
    if (!classificationResult) {
      classificationResult = await ClassificationResultModel.findOne({ documentId: document._id });
    }

    // 5. Execute Field Extraction Engine
    const outcome = fieldExtractorService.extract({
      fullText: ocrResult.full_text || '',
      pages: ocrResult.pages?.map((p) => ({
        page_number: p.page_number,
        width: p.width,
        height: p.height,
        text: p.text,
        lines: p.lines?.map((l) => ({
          text: l.text,
          confidence: l.confidence,
          bbox: l.bbox,
          words: l.words || [],
        })) || [],
      })),
      category: detectedCategory,
      extractionProfileId,
    });

    // 6. Persist / Upsert ExtractionResult in MongoDB
    const extractionResult: IExtractionResult = await ExtractionResultModel.findOneAndUpdate(
      { documentId: document._id },
      {
        documentId: document._id,
        publicDocumentId: document.publicId,
        ocrResultId: ocrResult._id,
        classificationResultId: classificationResult?._id,
        extractionProfileId: outcome.extractionProfileId,
        detectedCategory: outcome.detectedCategory,
        fields: outcome.fields,
        overallConfidence: outcome.overallConfidence,
        lowConfidenceCount: outcome.lowConfidenceCount,
        missingRequiredCount: outcome.missingRequiredCount,
        validationWarnings: outcome.validationWarnings,
        requiresReview: outcome.requiresReview,
        reviewReason: outcome.reviewReason,
        extractorVersion: outcome.extractorVersion,
        disclaimer: outcome.disclaimer,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    // 7. Update Document State & Processing History
    document.extractionResultId = extractionResult._id;

    if (outcome.requiresReview) {
      // Escalated to Human Review
      document.status = DocumentStatus.REVIEW_PENDING;
      document.extractionReviewReason = outcome.reviewReason;
      document.processingHistory.push({
        status: DocumentStatus.REVIEW_PENDING,
        timestamp: new Date(),
        actor: 'WORKER_EXTRACTOR',
        details: {
          extractionResultId: extractionResult._id.toString(),
          reason: outcome.reviewReason,
          lowConfidenceCount: outcome.lowConfidenceCount,
          missingRequiredCount: outcome.missingRequiredCount,
          warningsCount: outcome.validationWarnings.length,
        },
      });
      await document.save();

      // Audit event: Extraction Review Flagged
      await AuditEntryModel.create({
        action: AuditAction.DOCUMENT_EXTRACTION_REVIEW_FLAGGED,
        actor: null,
        actorRole: 'SYSTEM_WORKER',
        resourceType: 'document',
        resourceId: documentId,
        metadata: {
          extractionResultId: extractionResult._id.toString(),
          reason: outcome.reviewReason,
          lowConfidenceCount: outcome.lowConfidenceCount,
          missingRequiredCount: outcome.missingRequiredCount,
        },
        correlationId,
      });

      logger.warn(
        `[ExtractDocumentWorker] Document ${documentId} flagged for human review. Reason: ${outcome.reviewReason}. Paused at REVIEW_PENDING.`
      );
    } else {
      // Clean extraction
      document.status = DocumentStatus.EXTRACTED;
      document.processingHistory.push({
        status: DocumentStatus.EXTRACTED,
        timestamp: new Date(),
        actor: 'WORKER_EXTRACTOR',
        details: {
          extractionResultId: extractionResult._id.toString(),
          overallConfidence: outcome.overallConfidence,
          fieldsCount: outcome.fields.length,
        },
      });
      await document.save();

      // Audit event: Extraction Completed
      await AuditEntryModel.create({
        action: AuditAction.DOCUMENT_EXTRACTION_COMPLETED,
        actor: null,
        actorRole: 'SYSTEM_WORKER',
        resourceType: 'document',
        resourceId: documentId,
        metadata: {
          extractionResultId: extractionResult._id.toString(),
          overallConfidence: outcome.overallConfidence,
          fieldsCount: outcome.fields.length,
        },
        correlationId,
      });

      logger.info(
        `[ExtractDocumentWorker] Document ${documentId} cleanly extracted with overall confidence ${outcome.overallConfidence}. Status: EXTRACTED.`
      );
    }

    // 8. Publish downstream M4-to-M5 handoff payload on 'document.ready-for-review'
    const m4ToM5Payload: M4ToM5Payload = {
      version: '1.0',
      documentId: document._id.toString(),
      extractionResultId: extractionResult._id.toString(),
      detectedCategory: outcome.detectedCategory,
      extractionProfileId: outcome.extractionProfileId,
      requiresReview: outcome.requiresReview,
      reviewReason: outcome.reviewReason,
      extractedAt: new Date().toISOString(),
    };

    m4ToM5PayloadSchema.parse(m4ToM5Payload);

    const reviewQueue = getReadyForReviewQueue();
    await reviewQueue.add('ready-for-review', m4ToM5Payload, {
      jobId: `m4-handshake-${document._id}-${Date.now()}`,
      removeOnComplete: true,
      removeOnFail: false,
    });

    return {
      success: true,
      documentId: document._id.toString(),
      extractionResultId: extractionResult._id.toString(),
      detectedCategory: outcome.detectedCategory,
      overallConfidence: outcome.overallConfidence,
      requiresReview: outcome.requiresReview,
      reviewReason: outcome.reviewReason,
      fieldsCount: outcome.fields.length,
      status: document.status,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    const maxAttempts = job.opts?.attempts || 3;
    const isFinalAttempt = (job.attemptsMade + 1) >= maxAttempts;

    logger.error(
      `[ExtractDocumentWorker] Extraction error on doc ${documentId} (attempt ${job.attemptsMade + 1}/${maxAttempts}): ${errorMsg}`
    );

    if (isFinalAttempt && document) {
      try {
        // Mark as REVIEW_PENDING or failure so human officer can intervene
        document.status = DocumentStatus.REVIEW_PENDING;
        document.extractionReviewReason = 'extraction_error' as any;
        document.processingHistory.push({
          status: DocumentStatus.REVIEW_PENDING,
          timestamp: new Date(),
          actor: 'WORKER_EXTRACTOR',
          details: { error: errorMsg, finalAttempt: true },
        });
        await document.save();

        await AuditEntryModel.create({
          action: AuditAction.DOCUMENT_EXTRACTION_FAILED,
          actor: null,
          actorRole: 'SYSTEM_WORKER',
          resourceType: 'document',
          resourceId: documentId,
          metadata: { error: errorMsg, attempts: job.attemptsMade + 1 },
          correlationId,
        });
      } catch (saveErr) {
        logger.error(`Failed to record terminal failure state for doc ${documentId}:`, saveErr);
      }
    }

    throw err;
  }
}
