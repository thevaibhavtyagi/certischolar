import type { ConnectionOptions, JobsOptions } from 'bullmq';
import { env } from '../config/env.js';

export const QUEUE_NAMES = {
  DOCUMENT_SCAN: 'document-scan',
} as const;

export const redisConnectionOptions: ConnectionOptions = env.REDIS_URL
  ? { url: env.REDIS_URL, maxRetriesPerRequest: null }
  : {
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
      password: env.REDIS_PASSWORD || undefined,
      tls: env.REDIS_TLS ? {} : undefined,
      maxRetriesPerRequest: null,
    };

export const defaultJobOptions: JobsOptions = {
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 2000,
  },
  removeOnComplete: {
    age: 24 * 3600, // 24 hours
    count: 1000,
  },
  removeOnFail: {
    age: 7 * 24 * 3600, // 7 days
    count: 5000,
  },
};
