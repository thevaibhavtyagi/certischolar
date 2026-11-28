import mongoose from 'mongoose';
import { Queue } from 'bullmq';
import {
  UserRole,
  DocumentStatus,
  type OcrResponse,
  type OcrRetryResponse,
  type M1ToM2Payload,
} from '@certischolar/shared';
import { DocumentModel } from '../models/document.model.js';
import { OcrResultModel } from '../models/ocr-result.model.js';
import { AppError } from '../utils/app-error.js';
import { logger } from '../config/logger.js';
import { getRedisClient } from '../config/redis.js';
import { inlinePipelineService } from './inline-pipeline.service.js';

let readyForOcrQueueInstance: Queue | null = null;

function getReadyForOcrQueue(): Queue {
  if (!readyForOcrQueueInstance) {
    readyForOcrQueueInstance = new Queue('document.ready-for-ocr', {
      connection: getRedisClient(),
    });
  }
  return readyForOcrQueueInstance;
}

export class OcrService {
  /**
   * Retrieves extracted OCR text and page-level spatial data for a document
   */
  async getOcrResult(
    documentIdentifier: string,
    userId: string,
    userRole: UserRole
  ): Promise<OcrResponse> {
    const document = await this.resolveAndAuthorizeDocument(documentIdentifier, userId, userRole);

    const ocrResult = await OcrResultModel.findOne({ documentId: document._id });
    if (!ocrResult) {
      if (document.status === DocumentStatus.OCR_PROCESSING) {
        throw AppError.badRequest('OCR extraction is currently in progress', 'OCR_IN_PROGRESS');
      }
      if (document.status === DocumentStatus.OCR_FAILED) {
        throw AppError.badRequest('OCR extraction failed for this document', 'OCR_FAILED');
      }
      throw AppError.notFound('OCR data not yet available for this document', 'OCR_NOT_FOUND');
    }

    return {
      documentId: document._id.toString(),
      publicId: document.publicId,
      provider: ocrResult.provider,
      executionTimeMs: ocrResult.executionTimeMs,
      total_pages: ocrResult.total_pages,
      full_text: ocrResult.full_text,
      average_confidence: ocrResult.average_confidence,
      pages: ocrResult.pages,
      createdAt: ocrResult.createdAt.toISOString(),
    };
  }

  /**
   * Re-enqueues OCR processing for a document, with automatic quarantine recovery
   * and direct inline OCR -> Classification -> Extraction execution.
   */
  async retryOcr(
    documentIdentifier: string,
    userId: string,
    userRole: UserRole
  ): Promise<OcrRetryResponse> {
    const document = await this.resolveAndAuthorizeDocument(documentIdentifier, userId, userRole);

    if (!document.storageKey && !document.quarantineKey) {
      throw AppError.badRequest('Document does not have a storage location', 'MISSING_STORAGE_KEY');
    }

    // Run end-to-end inline recovery + OCR + Classification + Extraction directly
    // so both students and reviewers get immediate results even if the worker is asleep.
    try {
      const result = await inlinePipelineService.processDocumentEndToEnd(document, undefined, true);
      logger.info(
        `Inline OCR/Classification/Extraction completed for document ${document.publicId} by user ${userId}: status=${result.status}`
      );
      return {
        documentId: document.publicId,
        status: result.status,
        message: 'Document successfully processed through OCR, classification, and field extraction',
      };
    } catch (inlineErr) {
      const errMsg = (inlineErr as Error).message;
      if (errMsg === 'PIPELINE_ALREADY_RUNNING') {
        return {
          documentId: document.publicId,
          status: document.status,
          message: 'Document processing is already in progress',
        };
      }

      logger.warn(`Inline pipeline fallback failed for ${document.publicId}, attempting BullMQ queue: ${errMsg}`);

      if (!document.storageKey) {
        throw AppError.badRequest('Document does not have a permanent storage location', 'MISSING_STORAGE_KEY');
      }

      // Update status to READY_FOR_OCR and enqueue via BullMQ as secondary fallback
      document.status = DocumentStatus.READY_FOR_OCR;
      document.processingHistory.push({
        status: DocumentStatus.READY_FOR_OCR,
        timestamp: new Date(),
        actor: userId,
        details: 'Manual OCR retry triggered',
      });
      await document.save();

      const m1ToM2Payload: M1ToM2Payload = {
        version: '1.0',
        documentId: document._id.toString(),
        storageKey: document.storageKey,
        requestedType: document.documentType,
        mimeType: document.mimeType,
        checksum: document.checksum,
        originalFilename: document.originalFilename,
        uploadedBy: document.owner.toString(),
        uploadedAt: new Date().toISOString(),
      };

      const queue = getReadyForOcrQueue();
      await queue.add('ready-for-ocr', m1ToM2Payload, {
        jobId: `ocr-retry-${document._id}-${Date.now()}`,
        removeOnComplete: true,
      });

      logger.info(`Re-enqueued OCR processing job for document ${document.publicId} by user ${userId}`);

      return {
        documentId: document.publicId,
        status: DocumentStatus.READY_FOR_OCR,
        message: 'Document successfully re-enqueued for OCR text extraction',
      };
    }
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

    // Ownership check for students
    if (userRole === UserRole.STUDENT) {
      if (document.owner.toString() !== userId) {
        throw AppError.forbidden('You are not authorized to access this document', 'FORBIDDEN_DOCUMENT_ACCESS');
      }
    }

    return document;
  }
}

export const ocrService = new OcrService();
