import { Redis } from 'ioredis';
import { env } from './env.js';
import { logger } from './logger.js';

let redisClient: Redis | null = null;

export function getRedisClient(): Redis {
  if (!redisClient) {
    const redisOptions = {
      lazyConnect: true,
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
      retryStrategy(times: number) {
        const delay = Math.min(times * 200, 3000);
        logger.warn(`Worker Redis reconnecting in ${delay}ms (attempt: ${times})...`);
        return delay;
      },
    };

    if (env.REDIS_URL) {
      try {
        const parsed = new URL(env.REDIS_URL);
        redisClient = new Redis(env.REDIS_URL, {
          ...redisOptions,
          connectTimeout: 8000,
          tls: parsed.protocol === 'rediss:' ? { servername: parsed.hostname } : undefined,
        });
      } catch {
        redisClient = new Redis(env.REDIS_URL, redisOptions);
      }
    } else {
      redisClient = new Redis({
        ...redisOptions,
        host: env.REDIS_HOST,
        port: env.REDIS_PORT,
        password: env.REDIS_PASSWORD || undefined,
        tls: env.REDIS_TLS ? {} : undefined,
      });
    }

    redisClient.on('connect', () => {
      logger.info(
        env.REDIS_URL
          ? 'Worker Redis client connecting via connection URL...'
          : `Worker Redis client connecting to ${env.REDIS_HOST}:${env.REDIS_PORT}...`
      );
    });

    redisClient.on('ready', () => {
      logger.info('Worker Redis connection established and ready');
    });

    redisClient.on('error', (err) => {
      logger.error('Worker Redis connection error:', { error: err.message });
    });

    redisClient.on('close', () => {
      logger.warn('Worker Redis client connection closed');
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
    logger.info('Closing Worker Redis connection...');
    await redisClient.quit().catch(() => {
      redisClient?.disconnect();
    });
    redisClient = null;
    logger.info('Worker Redis connection closed cleanly');
  }
}
