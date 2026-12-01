import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

// Load environment variables from .env files (apps/api/.env takes priority, root .env fills missing/placeholder values)
const localEnvPath = path.resolve(process.cwd(), '.env');
const rootEnvPath = path.resolve(process.cwd(), '../../.env');
dotenv.config({ path: localEnvPath });
dotenv.config({ path: rootEnvPath });

const isPlaceholderValue = (val?: string): boolean => {
  if (!val) return true;
  const trimmed = val.trim();
  return (
    !trimmed ||
    trimmed === 'PASTE_YOUR_REAL_KEY_HERE' ||
    trimmed.startsWith('PASTE_') ||
    trimmed.startsWith('<')
  );
};

// If the first .env had a placeholder value while root .env holds a real credential, promote it automatically
if (fs.existsSync(rootEnvPath)) {
  const parsedRoot = dotenv.parse(fs.readFileSync(rootEnvPath));
  for (const key of ['BREVO_API_KEY', 'EMAIL_RELAY_URL', 'EMAIL_RELAY_SECRET']) {
    if (isPlaceholderValue(process.env[key]) && !isPlaceholderValue(parsedRoot[key])) {
      process.env[key] = parsedRoot[key];
    }
  }
}

const normalizeFrontendUrl = (val?: string): string | undefined => {
  if (!val) return undefined;
  const trimmed = val.trim().replace(/\/+$/, '');
  if (!trimmed) return undefined;
  return trimmed.replace(
    /^https?:\/\/(certischlor|certischolar)\.vercel\.app$/i,
    'https://certischolar-lac.vercel.app'
  );
};

const rawEnvSchema = z.object({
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
  API_PORT: z.coerce.number().int().positive().default(4000),
  WEB_URL: z
    .string()
    .url()
    .default('http://localhost:3000')
    .transform((v) => normalizeFrontendUrl(v) ?? 'http://localhost:3000'),
  API_URL: z.string().url().default('http://localhost:4000'),
  JWT_ACCESS_SECRET: z.string().min(8).default('certischolar-development-access-secret-key-32chars'),
  JWT_REFRESH_SECRET: z.string().min(8).default('certischolar-development-refresh-secret-key-32chars'),
  JWT_ACCESS_EXPIRY: z.string().default('15m'),
  JWT_REFRESH_EXPIRY: z.string().default('7d'),
  STORAGE_PROVIDER: z.enum(['local', 's3']).default('local'),
  STORAGE_LOCAL_PATH: z.string().default('./storage'),
  STORAGE_S3_BUCKET: z.string().optional().default(''),
  STORAGE_S3_REGION: z.string().optional().default(''),
  STORAGE_S3_ACCESS_KEY: z.string().optional().default(''),
  STORAGE_S3_SECRET_KEY: z.string().optional().default(''),
  SCANNER_PROVIDER: z.enum(['mock', 'clamav']).optional(),
  CLAMAV_HOST: z.string().trim().optional(),
  CLAMAV_PORT: z.coerce.number().int().positive().default(3310),
  /**
   * ALLOW_MOCK_SCANNER=true is a production escape hatch for when no ClamAV
   * daemon is available.  When set, the API uses an inline signature-based
   * passthrough scanner (same SafePassthroughScanner as the worker) instead of
   * a real ClamAV connection.  It still detects EICAR test files so it is NOT
   * a no-op.  CLAMAV_HOST is NOT required when this flag is true.
   */
  ALLOW_MOCK_SCANNER: z.coerce.boolean().default(false),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'http', 'verbose', 'debug', 'silly']).default('info'),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().positive().default(12),
  UPLOAD_MAX_SIZE_MB: z.coerce.number().int().positive().default(10),
  UPLOAD_ALLOWED_TYPES: z.string().default('application/pdf,image/jpeg,image/png'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(100),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  OCR_SERVICE_URL: z.string().default('http://localhost:8000'),
  FRONTEND_URL: z
    .string()
    .trim()
    .optional()
    .transform((v) => normalizeFrontendUrl(v)),
  BREVO_API_KEY: z
    .string()
    .trim()
    .optional()
    .transform((v) => (isPlaceholderValue(v) ? undefined : v)),
  BREVO_SENDER_NAME: z.string().trim().min(1).default('CertiScholar'),
  BREVO_SENDER_EMAIL: z.string().trim().email().default('tyagivaibhav430@gmail.com'),
  EMAIL_RELAY_URL: z
    .string()
    .trim()
    .optional()
    .transform((v) => {
      if (isPlaceholderValue(v)) return undefined;
      return v;
    }),
  EMAIL_RELAY_SECRET: z
    .string()
    .trim()
    .optional()
    .transform((v) => (isPlaceholderValue(v) ? undefined : v)),
});

export const envSchema = rawEnvSchema.transform((data, ctx) => {
  const isProd = data.NODE_ENV === 'production';
  const allowMockScanner = data.ALLOW_MOCK_SCANNER;
  const scannerProvider = data.SCANNER_PROVIDER ?? (isProd ? 'clamav' : 'mock');
  const clamavHost = data.CLAMAV_HOST || (isProd ? '' : 'localhost');

  // mock is prohibited in production UNLESS ALLOW_MOCK_SCANNER=true is explicitly set
  // (the SafePassthroughScanner still checks EICAR signatures so it is NOT a full bypass)
  if (isProd && scannerProvider === 'mock' && !allowMockScanner) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['SCANNER_PROVIDER'],
      message:
        'SCANNER_PROVIDER="mock" is prohibited in production. Set SCANNER_PROVIDER="clamav" or set ALLOW_MOCK_SCANNER="true" to use the inline signature scanner.',
    });
  }

  // CLAMAV_HOST is only required when actually trying to connect to a real ClamAV daemon.
  // When ALLOW_MOCK_SCANNER=true the runtime falls back to SafePassthroughScanner, so no host needed.
  if (isProd && scannerProvider === 'clamav' && !clamavHost && !allowMockScanner) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['CLAMAV_HOST'],
      message:
        'CLAMAV_HOST is required in production when using ClamAV scanner and ALLOW_MOCK_SCANNER is not set (configure CLAMAV_HOST and CLAMAV_PORT, or set ALLOW_MOCK_SCANNER=true to use the inline signature scanner).',
    });
  }

  return {
    ...data,
    SCANNER_PROVIDER: scannerProvider as 'mock' | 'clamav',
    CLAMAV_HOST: clamavHost,
  };
});

export function parseEnvironment(source: Record<string, string | undefined> = process.env) {
  return envSchema.safeParse(source);
}

const parseEnv = () => {
  const result = parseEnvironment(process.env);
  if (!result.success) {
    console.error('❌ Invalid environment variables configuration:');
    console.error(JSON.stringify(result.error.format(), null, 2));
    process.exit(1);
  }
  return result.data;
};

export const env = parseEnv();
export type Environment = z.infer<typeof envSchema>;
