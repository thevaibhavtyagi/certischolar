import type { ConnectionOptions, JobsOptions } from 'bullmq';
import { env } from '../config/env.js';

export const QUEUE_NAMES = {
  DOCUMENT_SCAN: 'document-scan',
} as const;

function getRedisConnectionOptions(): ConnectionOptions {
  if (env.REDIS_URL) {
    try {
      const parsed = new URL(env.REDIS_URL);
      return {
        host: parsed.hostname,
        port: Number(parsed.port) || 6379,
        username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
        password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
        tls: parsed.protocol === 'rediss:' ? { servername: parsed.hostname } : undefined,
        maxRetriesPerRequest: null,
        connectTimeout: 8000,
      };
    } catch {
      // Fallback if URL parsing fails
    }
  }

  return {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    password: env.REDIS_PASSWORD || undefined,
    tls: env.REDIS_TLS ? {} : undefined,
    maxRetriesPerRequest: null,
  };
}

export const redisConnectionOptions: ConnectionOptions = getRedisConnectionOptions();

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
