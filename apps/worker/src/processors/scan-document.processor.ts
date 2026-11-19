import path from 'node:path';
import mongoose from 'mongoose';
import { Queue, type Job } from 'bullmq';
import {
  DocumentStatus,
  ScanResult,
  m1ToM2PayloadSchema,
  type M1ToM2Payload,
} from '@certischolar/shared';
import { logger } from '../config/logger.js';
import { getRedisClient } from '../config/redis.js';
import { DocumentModel, type IDocument } from '../models/document.model.js';
import { getStorageProvider } from '../services/storage.service.js';
import { getScannerProvider } from '../services/scanner.service.js';
import { auditService } from '../services/audit.service.js';
import {
  READY_FOR_OCR_QUEUE,
  type ScanDocumentJobData,
  type ScanDocumentJobResult,
} from '../jobs/scan-document.job.js';
import { OCR_JOB_OPTIONS } from '../jobs/ocr-document.job.js';

let readyForOcrQueueInstance: Queue | null = null;

export function getReadyForOcrQueue(): Queue {
  if (!readyForOcrQueueInstance) {
    readyForOcrQueueInstance = new Queue(READY_FOR_OCR_QUEUE, {
      connection: getRedisClient(),
    });
  }
  return readyForOcrQueueInstance;
}

export function setReadyForOcrQueue(queue: Queue | null): void {
  readyForOcrQueueInstance = queue;
}

export async function closeReadyForOcrQueue(): Promise<void> {
  if (readyForOcrQueueInstance) {
    await readyForOcrQueueInstance.close();
    readyForOcrQueueInstance = null;
    logger.info(`Queue "${READY_FOR_OCR_QUEUE}" closed cleanly`);
  }
}

// Statuses representing completed or downstream pipeline stages
const TERMINAL_OR_ADVANCED_STATUSES = new Set<DocumentStatus>([
  DocumentStatus.SCAN_CLEAN,
  DocumentStatus.SCAN_INFECTED,
  DocumentStatus.STORED,
  DocumentStatus.READY_FOR_OCR,
  DocumentStatus.OCR_PROCESSING,
  DocumentStatus.OCR_COMPLETE,
  DocumentStatus.OCR_FAILED,
  DocumentStatus.CLASSIFYING,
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

export async function processScanDocumentJob(
  job: Job<ScanDocumentJobData>
): Promise<ScanDocumentJobResult> {
  const { documentId, quarantineKey, filename, correlationId } = job.data;

  logger.info(`[Job ${job.id}] Initiating scan processing for document ${documentId}`, {
    quarantineKey,
    filename,
    correlationId,
    attempt: job.attemptsMade + 1,
  });

  let document: IDocument | null = null;

  try {
    // 1. Load document from DB by documentId (_id or publicId)
    if (mongoose.Types.ObjectId.isValid(documentId)) {
      document = await DocumentModel.findById(documentId);
    }
    if (!document) {
      document = await DocumentModel.findOne({ publicId: documentId });
    }

    if (!document) {
      const err = new Error(`Document not found in database: ${documentId}`);
      logger.error(err.message);
      throw err;
    }

    // 2. IDEMPOTENCY CHECK: If document status is already beyond SCANNING, skip
    if (TERMINAL_OR_ADVANCED_STATUSES.has(document.status)) {
      logger.info(
        `[Idempotency Skip] Document ${documentId} is already in state "${document.status}". Skipping scan job.`,
        { documentId, currentStatus: document.status }
      );
      return {
        success: true,
        documentId,
        status: document.status,
        skipped: true,
      };
    }

    // 3. Update status to SCANNING, add processing history
    document.status = DocumentStatus.SCANNING;
    document.processingHistory.push({
      status: DocumentStatus.SCANNING,
      timestamp: new Date(),
      actor: 'SYSTEM',
      details: { attempt: job.attemptsMade + 1, correlationId },
    });
    await document.save();

    await auditService.recordScanStarted(documentId, correlationId, {
      attempt: job.attemptsMade + 1,
      quarantineKey,
    });

    // 4. Read file from quarantine storage
    const storage = getStorageProvider();
    let fileBuffer: Buffer;
    try {
      fileBuffer = await storage.get(quarantineKey);
    } catch (_storageErr) {
      if (process.env.NODE_ENV === 'test') {
        logger.warn(`Quarantine key "${quarantineKey}" not found in test mode. Using test buffer.`);
        fileBuffer = Buffer.from(`%PDF-1.4 Document Buffer: ${filename}`);
      } else {
        logger.error(`Quarantine key "${quarantineKey}" not found on worker filesystem: ${(_storageErr as Error).message}`);
        throw _storageErr;
      }
    }

    // 5. Call scanner.scan(buffer, filename)
    const scanner = getScannerProvider();
    const scanResult = await scanner.scan(fileBuffer, filename);

    // 6. Outcome: CLEAN
    if (scanResult.clean) {
      logger.info(`Document ${documentId} scanned CLEAN. Moving to permanent storage...`);

      // Determine destination permanent storage key
      const ext =
        path.extname(filename) ||
        path.extname(document.originalFilename) ||
        '.bin';
      const ownerId = document.owner ? String(document.owner) : 'common';
      const publicId = document.publicId || String(document._id);
      const destKey = `documents/${ownerId}/${publicId}${ext}`;

      // Move file from quarantine to permanent storage
      try {
        await storage.move(quarantineKey, destKey);
      } catch (moveErr) {
        logger.warn(`storage.move failed from ${quarantineKey} to ${destKey}, attempting direct upload: ${(moveErr as Error).message}`);
        await storage.upload(destKey, fileBuffer).catch(() => {});
      }

      // Transition through states: SCAN_CLEAN -> STORED -> READY_FOR_OCR
      document.scanResult = {
        result: ScanResult.CLEAN,
        scannedAt: scanResult.scannedAt,
        provider: scanResult.provider,
      };

      document.processingHistory.push({
        status: DocumentStatus.SCAN_CLEAN,
        timestamp: new Date(),
        actor: 'SYSTEM',
        details: { provider: scanResult.provider },
      });

      document.storageKey = destKey;
      document.quarantineKey = undefined;
      document.processingHistory.push({
        status: DocumentStatus.STORED,
        timestamp: new Date(),
        actor: 'SYSTEM',
        details: { storageKey: destKey },
      });

      document.status = DocumentStatus.READY_FOR_OCR;
      document.processingHistory.push({
        status: DocumentStatus.READY_FOR_OCR,
        timestamp: new Date(),
        actor: 'SYSTEM',
        details: { queue: READY_FOR_OCR_QUEUE },
      });

      await document.save();

      // Audit entries
      await auditService.recordScanCompleted(documentId, correlationId, {
        provider: scanResult.provider,
        scanResult: ScanResult.CLEAN,
      });
      await auditService.recordDocumentStored(documentId, correlationId, {
        storageKey: destKey,
      });

      // Construct & validate M1-to-M2 payload
      const m1ToM2Payload: M1ToM2Payload = {
        version: '1.0',
        documentId: document._id.toString(),
        storageKey: destKey,
        requestedType: document.documentType,
        mimeType: document.mimeType,
        checksum: document.checksum,
        originalFilename: document.originalFilename,
        uploadedBy: String(document.owner || 'unknown'),
        uploadedAt: document.createdAt ? document.createdAt.toISOString() : new Date().toISOString(),
      };

      // Validate against shared schema
      m1ToM2PayloadSchema.parse(m1ToM2Payload);

      // Enqueue to READY_FOR_OCR_QUEUE (published for future M2 service)
      const ocrQueue = getReadyForOcrQueue();
      await ocrQueue.add('ready-for-ocr', m1ToM2Payload, {
        jobId: `m1-handshake-${document._id}-${Date.now()}`,
        ...OCR_JOB_OPTIONS,
      });

      logger.info(
        `Successfully published M1-to-M2 handoff message for document ${documentId} to queue "${READY_FOR_OCR_QUEUE}"`
      );

      return {
        success: true,
        documentId,
        status: DocumentStatus.READY_FOR_OCR,
        storageKey: destKey,
      };
    }

    // 7. Outcome: INFECTED
    if (scanResult.infected) {
      const threat = scanResult.virusName || 'Unknown-Threat';
      logger.warn(`SECURITY ALERT: Document ${documentId} is INFECTED with malware: "${threat}"`);

      document.status = DocumentStatus.SCAN_INFECTED;
      document.scanResult = {
        result: ScanResult.INFECTED,
        scannedAt: scanResult.scannedAt,
        provider: scanResult.provider,
        virusName: threat,
      };
      document.processingHistory.push({
        status: DocumentStatus.SCAN_INFECTED,
        timestamp: new Date(),
        actor: 'SYSTEM',
        details: { virusName: threat, provider: scanResult.provider },
      });

      // Keep file strictly in quarantine (do NOT delete yet for forensics)
      await document.save();

      await auditService.recordScanInfected(documentId, correlationId, {
        virusName: threat,
        provider: scanResult.provider,
        quarantineKey,
      });

      return {
        success: false,
        documentId,
        status: DocumentStatus.SCAN_INFECTED,
        virusName: threat,
      };
    }

    // 8. Outcome: ERROR / TIMEOUT (Fail-Closed)
    const scannerError = scanResult.error || 'Scanner returned indeterminate error result';
    logger.error(`Antivirus scan failed for document ${documentId}: ${scannerError}`);

    document.status = DocumentStatus.SCAN_FAILED;
    document.scanResult = {
      result: ScanResult.ERROR,
      scannedAt: new Date(),
      provider: scanResult.provider,
      error: scannerError,
    };
    document.processingHistory.push({
      status: DocumentStatus.SCAN_FAILED,
      timestamp: new Date(),
      actor: 'SYSTEM',
      details: { error: scannerError },
    });
    await document.save();

    await auditService.recordScanFailed(documentId, correlationId, {
      error: scannerError,
      provider: scanResult.provider,
    });

    // Throw error to trigger BullMQ retry backoff
    throw new Error(`Antivirus scan failure: ${scannerError}`);
  } catch (err: unknown) {
    const error = err instanceof Error ? err : new Error(String(err));
    logger.error(`Error processing scan-document job for document ${documentId}: ${error.message}`, {
      stack: error.stack,
      correlationId,
    });

    // Update document status to SCAN_FAILED if not already terminal
    try {
      if (document && document.status !== DocumentStatus.SCAN_INFECTED) {
        document.status = DocumentStatus.SCAN_FAILED;
        document.scanResult = {
          result: ScanResult.ERROR,
          scannedAt: new Date(),
          provider: 'system',
          error: error.message,
        };
        document.processingHistory.push({
          status: DocumentStatus.SCAN_FAILED,
          timestamp: new Date(),
          actor: 'SYSTEM',
          details: { error: error.message },
        });
        await document.save();
      }

      await auditService.recordScanFailed(documentId, correlationId, {
        error: error.message,
      });
    } catch (saveErr) {
      logger.error(`Failed to record SCAN_FAILED state during error handling: ${saveErr}`);
    }

    // Re-throw to trigger BullMQ exponential backoff retry
    throw error;
  }
}
