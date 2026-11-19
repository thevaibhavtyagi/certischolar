import dotenv from 'dotenv';
import path from 'node:path';
import { z } from 'zod';

// Load environment variables from local and root .env files
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    MONGO_URI: z
      .string()
      .min(1, 'MONGO_URI is required')
      .default('mongodb://localhost:27017/certischolar'),
    REDIS_HOST: z.string().default('localhost'),
    REDIS_PORT: z.coerce.number().int().positive().default(6379),
    REDIS_PASSWORD: z.string().optional(),
    REDIS_URL: z.string().optional(),
    REDIS_TLS: z.coerce.boolean().default(false),
    SCANNER_PROVIDER: z.enum(['mock', 'clamav']).default('mock'),
    CLAMAV_HOST: z.string().default('localhost'),
    CLAMAV_PORT: z.coerce.number().int().positive().default(3310),
    ALLOW_MOCK_SCANNER: z.coerce.boolean().default(true),
    STORAGE_PROVIDER: z.enum(['local', 's3']).default('local'),
    STORAGE_LOCAL_PATH: z.string().default('./storage'),
    STORAGE_S3_BUCKET: z.string().optional().default(''),
    STORAGE_S3_REGION: z.string().optional().default(''),
    STORAGE_S3_ACCESS_KEY: z.string().optional().default(''),
    STORAGE_S3_SECRET_KEY: z.string().optional().default(''),
    LOG_LEVEL: z
      .enum(['error', 'warn', 'info', 'http', 'verbose', 'debug', 'silly'])
      .default('info'),
    JWT_ACCESS_SECRET: z
      .string()
      .min(8)
      .default('certischolar-development-access-secret-key-32chars'),
    API_URL: z.string().optional(),
    OCR_SERVICE_URL: z.string().default('http://localhost:8000'),
    WORKER_CONCURRENCY: z.coerce.number().int().positive().default(5),
  })
  .refine(
    (data) => {
      // Security guardrail: Mock scanner is strictly prohibited in production unless explicitly opted in
      if (data.NODE_ENV === 'production' && data.SCANNER_PROVIDER === 'mock' && !data.ALLOW_MOCK_SCANNER) {
        return false;
      }
      return true;
    },
    {
      message: 'FATAL: Mock scanner is strictly prohibited in production mode',
      path: ['SCANNER_PROVIDER'],
    }
  );

const parseEnv = () => {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    console.error('❌ Worker environment validation failed:');
    console.error(JSON.stringify(result.error.format(), null, 2));
    process.exit(1);
  }
  return result.data;
};

export const env = parseEnv();
export type Environment = z.infer<typeof envSchema>;
