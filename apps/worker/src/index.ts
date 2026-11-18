import { Worker, type Job } from 'bullmq';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { getRedisClient, connectRedis, disconnectRedis } from './config/redis.js';
import {
  SCAN_DOCUMENT_QUEUE,
  type ScanDocumentJobData,
} from './jobs/scan-document.job.js';
import {
  READY_FOR_OCR_QUEUE,
  type OcrDocumentJobData,
} from './jobs/ocr-document.job.js';
import {
  READY_FOR_CLASSIFICATION_QUEUE,
  type ClassifyDocumentJobData,
} from './jobs/classify-document.job.js';
import {
  READY_FOR_EXTRACTION_QUEUE,
  type ExtractDocumentJobData,
} from './jobs/extract-document.job.js';
import {
  processScanDocumentJob,
  closeReadyForOcrQueue,
} from './processors/scan-document.processor.js';
import {
  processOcrDocumentJob,
  closeReadyForClassificationQueue,
} from './processors/ocr-document.processor.js';
import {
  processClassifyDocumentJob,
  closeReadyForExtractionQueue,
} from './processors/classify-document.processor.js';
import {
  processExtractDocumentJob,
  closeReadyForReviewQueue,
} from './processors/extract-document.processor.js';

let scanWorker: Worker | null = null;
let ocrWorker: Worker | null = null;
let classificationWorker: Worker | null = null;
let extractionWorker: Worker | null = null;
let isShuttingDown = false;

/**
 * Main job processor delegating to appropriate handlers
 */
async function processWorkerJob(job: Job): Promise<unknown> {
  logger.info(`Received job ${job.id} (name: "${job.name}") on queue "${job.queueName}"`);

  switch (job.name) {
    case 'ready-for-extraction':
      return processExtractDocumentJob(job as Job<ExtractDocumentJobData>);
    case 'ready-for-classification':
      return processClassifyDocumentJob(job as Job<ClassifyDocumentJobData>);
    case 'ready-for-ocr':
      return processOcrDocumentJob(job as Job<OcrDocumentJobData>);
    case 'scan-document':
    default:
      return processScanDocumentJob(job as Job<ScanDocumentJobData>);
  }
}

/**
 * Starts worker and connects to required datastores
 */
export async function startWorker(): Promise<void> {
  logger.info('Initializing CertiScholar Background Worker Service (Modules M1, M2, M3 & M4)...', {
    env: env.NODE_ENV,
    redis: `${env.REDIS_HOST}:${env.REDIS_PORT}`,
    scanner: env.SCANNER_PROVIDER,
    storage: env.STORAGE_PROVIDER,
    concurrency: env.WORKER_CONCURRENCY,
  });

  // Connect to MongoDB
  try {
    await connectDatabase();
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error(`Fatal MongoDB connection failure: ${msg}`);
    process.exit(1);
  }

  // Connect to Redis
  try {
    await connectRedis();
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error(`Fatal Redis connection failure: ${msg}`);
    process.exit(1);
  }

  // Register BullMQ Scan Worker with exponential retry policy
  scanWorker = new Worker(SCAN_DOCUMENT_QUEUE, processWorkerJob, {
    connection: getRedisClient(),
    concurrency: env.WORKER_CONCURRENCY,
    settings: {
      backoffStrategy(attemptsMade: number) {
        const delays = [1000, 4000, 16000];
        return delays[attemptsMade - 1] || 16000;
      },
    },
  });

  scanWorker.on('ready', () => {
    logger.info(`Worker is ready and listening for jobs on queue "${SCAN_DOCUMENT_QUEUE}"`);
  });

  scanWorker.on('completed', (job: Job) => {
    logger.info(`Job ${job.id} (${job.name}) completed successfully`);
  });

  scanWorker.on('failed', (job: Job | undefined, err: Error) => {
    logger.error(`Job ${job?.id} (${job?.name}) failed: ${err.message}`, {
      attempt: job?.attemptsMade,
      stack: err.stack,
    });
  });

  scanWorker.on('error', (err: Error) => {
    logger.error(`Worker internal error: ${err.message}`, { stack: err.stack });
  });

  logger.info(`🚀 CertiScholar M1 Scan Worker running on queue: "${SCAN_DOCUMENT_QUEUE}"`);

  // Register BullMQ OCR Worker (M2) listening on READY_FOR_OCR_QUEUE
  ocrWorker = new Worker(READY_FOR_OCR_QUEUE, processWorkerJob, {
    connection: getRedisClient(),
    concurrency: env.WORKER_CONCURRENCY,
    settings: {
      backoffStrategy(attemptsMade: number) {
        const delays = [2000, 8000, 32000];
        return delays[attemptsMade - 1] || 32000;
      },
    },
  });

  ocrWorker.on('ready', () => {
    logger.info(`OCR Worker is ready and listening on queue "${READY_FOR_OCR_QUEUE}"`);
  });

  ocrWorker.on('completed', (job: Job) => {
    logger.info(`OCR Job ${job.id} completed successfully`);
  });

  ocrWorker.on('failed', (job: Job | undefined, err: Error) => {
    logger.error(`OCR Job ${job?.id} failed: ${err.message}`, {
      attempt: job?.attemptsMade,
      stack: err.stack,
    });
  });

  ocrWorker.on('error', (err: Error) => {
    logger.error(`OCR Worker internal error: ${err.message}`, { stack: err.stack });
  });

  logger.info(`🚀 CertiScholar M2 OCR Worker running on queue: "${READY_FOR_OCR_QUEUE}"`);

  // Register BullMQ Classification Worker (M3) listening on READY_FOR_CLASSIFICATION_QUEUE
  classificationWorker = new Worker(READY_FOR_CLASSIFICATION_QUEUE, processWorkerJob, {
    connection: getRedisClient(),
    concurrency: env.WORKER_CONCURRENCY,
    settings: {
      backoffStrategy(attemptsMade: number) {
        const delays = [2000, 8000, 32000];
        return delays[attemptsMade - 1] || 32000;
      },
    },
  });

  classificationWorker.on('ready', () => {
    logger.info(`Classification Worker is ready and listening on queue "${READY_FOR_CLASSIFICATION_QUEUE}"`);
  });

  classificationWorker.on('completed', (job: Job) => {
    logger.info(`Classification Job ${job.id} completed successfully`);
  });

  classificationWorker.on('failed', (job: Job | undefined, err: Error) => {
    logger.error(`Classification Job ${job?.id} failed: ${err.message}`, {
      attempt: job?.attemptsMade,
      stack: err.stack,
    });
  });

  classificationWorker.on('error', (err: Error) => {
    logger.error(`Classification Worker internal error: ${err.message}`, { stack: err.stack });
  });

  logger.info(`🚀 CertiScholar M3 Classification Worker running on queue: "${READY_FOR_CLASSIFICATION_QUEUE}"`);

  // Register BullMQ Extraction Worker (M4) listening on READY_FOR_EXTRACTION_QUEUE
  extractionWorker = new Worker(READY_FOR_EXTRACTION_QUEUE, processWorkerJob, {
    connection: getRedisClient(),
    concurrency: env.WORKER_CONCURRENCY,
    settings: {
      backoffStrategy(attemptsMade: number) {
        const delays = [2000, 8000, 32000];
        return delays[attemptsMade - 1] || 32000;
      },
    },
  });

  extractionWorker.on('ready', () => {
    logger.info(`Extraction Worker is ready and listening on queue "${READY_FOR_EXTRACTION_QUEUE}"`);
  });

  extractionWorker.on('completed', (job: Job) => {
    logger.info(`Extraction Job ${job.id} completed successfully`);
  });

  extractionWorker.on('failed', (job: Job | undefined, err: Error) => {
    logger.error(`Extraction Job ${job?.id} failed: ${err.message}`, {
      attempt: job?.attemptsMade,
      stack: err.stack,
    });
  });

  extractionWorker.on('error', (err: Error) => {
    logger.error(`Extraction Worker internal error: ${err.message}`, { stack: err.stack });
  });

  logger.info(`🚀 CertiScholar M4 Extraction Worker running on queue: "${READY_FOR_EXTRACTION_QUEUE}"`);
}

/**
 * Gracefully shuts down workers and database connections
 */
export async function shutdownWorker(signal: string): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info(`Received ${signal}. Shutting down worker gracefully...`);

  try {
    if (scanWorker) {
      logger.info('Closing scan worker...');
      await scanWorker.close();
      scanWorker = null;
    }

    if (ocrWorker) {
      logger.info('Closing OCR worker...');
      await ocrWorker.close();
      ocrWorker = null;
    }

    if (classificationWorker) {
      logger.info('Closing classification worker...');
      await classificationWorker.close();
      classificationWorker = null;
    }

    if (extractionWorker) {
      logger.info('Closing extraction worker...');
      await extractionWorker.close();
      extractionWorker = null;
    }

    await closeReadyForOcrQueue();
    await closeReadyForClassificationQueue();
    await closeReadyForExtractionQueue();
    await closeReadyForReviewQueue();

    await disconnectDatabase();
    await disconnectRedis();

    logger.info('Worker graceful shutdown complete. Exiting.');
    process.exit(0);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error(`Error during graceful shutdown: ${msg}`);
    process.exit(1);
  }
}

// Register termination signals
process.on('SIGINT', () => void shutdownWorker('SIGINT'));
process.on('SIGTERM', () => void shutdownWorker('SIGTERM'));

process.on('uncaughtException', (err: Error) => {
  logger.error(`Uncaught exception in worker: ${err.message}`, { stack: err.stack });
  void shutdownWorker('uncaughtException');
});

process.on('unhandledRejection', (reason: unknown) => {
  const msg = reason instanceof Error ? reason.message : String(reason);
  logger.error(`Unhandled rejection in worker: ${msg}`, { reason });
  void shutdownWorker('unhandledRejection');
});

if (process.env.NODE_ENV !== 'test') {
  void startWorker();

  // Render free-tier Web Services require an open port — bind a minimal
  // health-check HTTP server so the process is not killed for "no open ports".
  const { createServer } = await import('node:http');
  const port = Number(process.env.PORT ?? 10000);
  createServer((_req, res) => {
    const body = JSON.stringify({ status: 'ok', service: 'certischolar-worker' });
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body),
      'Connection': 'close',
    });
    res.end(body);
  }).listen(port, () => {
    logger.info(`Worker health-check server listening on port ${port}`);
  });
}
