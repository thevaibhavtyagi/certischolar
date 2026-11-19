import { Queue, type Job } from 'bullmq';
import { QUEUE_NAMES, redisConnectionOptions, defaultJobOptions } from './queue.config.js';
import { logger } from '../config/logger.js';

export interface ScanJobData {
  documentId: string;
  quarantineKey: string;
  filename: string;
  correlationId?: string;
}

export class ScanDocumentProducer {
  private queue: Queue<ScanJobData> | null = null;

  private getQueue(): Queue<ScanJobData> {
    if (!this.queue) {
      this.queue = new Queue<ScanJobData>(QUEUE_NAMES.DOCUMENT_SCAN, {
        connection: redisConnectionOptions,
        defaultJobOptions,
      });

      this.queue.on('error', (err) => {
        logger.error('Document scan queue error:', { error: err.message });
      });
    }
    return this.queue;
  }

  async enqueueScanJob(data: ScanJobData): Promise<Job<ScanJobData>> {
    const queue = this.getQueue();
    const jobId = `scan-${data.documentId}-${Date.now()}`;

    logger.info(`Enqueuing document scan job ${jobId}`, {
      documentId: data.documentId,
      correlationId: data.correlationId,
    });

    const job = await queue.add('scan-document', data, {
      jobId,
    });

    return job;
  }

  async close(): Promise<void> {
    if (this.queue) {
      await this.queue.close();
      this.queue = null;
    }
  }
}

export const scanDocumentProducer = new ScanDocumentProducer();
