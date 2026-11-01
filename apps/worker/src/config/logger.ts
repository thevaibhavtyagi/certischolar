import winston from 'winston';
import { env } from './env.js';

const SENSITIVE_KEYS = [
  'password',
  'token',
  'accesstoken',
  'refreshtoken',
  'secret',
  'authorization',
  'jwt_access_secret',
  'jwt_refresh_secret',
  'storage_s3_secret_key',
];

const redactSensitiveData = winston.format((info) => {
  const sanitize = (value: unknown): unknown => {
    if (!value || typeof value !== 'object') {
      return value;
    }

    if (Array.isArray(value)) {
      return value.map((item) => sanitize(item));
    }

    const sanitizedObj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.some((sensitive) => k.toLowerCase().includes(sensitive))) {
        sanitizedObj[k] = '[REDACTED]';
      } else if (typeof v === 'object' && v !== null) {
        sanitizedObj[k] = sanitize(v);
      } else {
        sanitizedObj[k] = v;
      }
    }
    return sanitizedObj;
  };

  // Mutate info in-place to preserve Winston Symbol properties
  for (const key of Object.keys(info)) {
    if (key !== 'level' && key !== 'message' && key !== 'timestamp') {
      info[key] = sanitize(info[key]);
    }
  }

  return info;
});

const developmentFormat = winston.format.combine(
  redactSensitiveData(),
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.colorize(),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    const metaKeys = Object.keys(meta).filter((key) => key !== 'service');
    const metaString = metaKeys.length
      ? `\n${JSON.stringify(
          metaKeys.reduce<Record<string, unknown>>((acc, key) => {
            acc[key] = (meta as Record<string, unknown>)[key];
            return acc;
          }, {}),
          null,
          2
        )}`
      : '';
    return `[${timestamp}] [WORKER] [${level}]: ${message}${metaString}`;
  })
);

const productionFormat = winston.format.combine(
  redactSensitiveData(),
  winston.format.timestamp(),
  winston.format.json()
);

export const logger = winston.createLogger({
  level: env.LOG_LEVEL,
  format: env.NODE_ENV === 'production' ? productionFormat : developmentFormat,
  defaultMeta: { service: 'certischolar-worker' },
  transports: [
    new winston.transports.Console({
      silent: env.NODE_ENV === 'test',
    }),
  ],
});
