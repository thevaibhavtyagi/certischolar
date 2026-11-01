import { Redis } from 'ioredis';
import { env } from './env.js';
import { logger } from './logger.js';

let redisClient: Redis | null = null;

export function getRedisClient(): Redis {
  if (!redisClient) {
    redisClient = new Redis({
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
      lazyConnect: true,
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
      retryStrategy(times) {
        const delay = Math.min(times * 200, 3000);
        logger.warn(`Redis reconnecting in ${delay}ms (attempt: ${times})...`);
        return delay;
      },
    });

    redisClient.on('connect', () => {
      logger.info(`Redis client connecting to ${env.REDIS_HOST}:${env.REDIS_PORT}...`);
    });

    redisClient.on('ready', () => {
      logger.info('Redis connection established and ready');
    });

    redisClient.on('error', (err) => {
      logger.error('Redis connection error:', { error: err.message });
    });

    redisClient.on('close', () => {
      logger.warn('Redis client connection closed');
    });
  }

  return redisClient;
}

export async function connectRedis(): Promise<Redis> {
  const client = getRedisClient();
  if (client.status !== 'ready' && client.status !== 'connecting') {
    await client.connect();
  }
  return client;
}

export async function disconnectRedis(): Promise<void> {
  if (redisClient) {
    logger.info('Closing Redis connection...');
    await redisClient.quit().catch(() => {
      redisClient?.disconnect();
    });
    redisClient = null;
    logger.info('Redis connection closed cleanly');
  }
}
