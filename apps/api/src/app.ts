import express, { type Request, type Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { StatusCodes } from 'http-status-codes';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import type { ApiResponse } from '@certischolar/shared';
import { correlationIdMiddleware } from './middlewares/correlation-id.middleware.js';
import { errorHandler } from './middlewares/error-handler.middleware.js';
import { apiRouter } from './routes/index.js';
import { documentRoutes } from './routes/document.routes.js';

export function createApp(): express.Application {
  const app = express();

  // Trust reverse proxy headers (Render / Vercel / Nginx) for accurate client IP rate-limiting
  app.set('trust proxy', 1);

  // Correlation ID middleware (attaches X-Correlation-ID to request and response)
  app.use(correlationIdMiddleware);

  // Security headers: allow cross-origin document preview rendering and iframe embedding from the web app
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );

  // CORS configuration
  app.use(
    cors({
      origin: env.CORS_ORIGIN === '*' ? '*' : env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Correlation-ID'],
    })
  );

  // Rate Limiting (Skipped for localhost/dev to prevent 429 lockouts during UI workflows)
  const limiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.NODE_ENV === 'development' ? 50000 : Math.max(1000, env.RATE_LIMIT_MAX_REQUESTS),
    skip: (req) =>
      env.NODE_ENV === 'development' ||
      req.ip === '127.0.0.1' ||
      req.ip === '::1' ||
      req.ip === '::ffff:127.0.0.1',
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests, please try again later.',
      },
    } satisfies ApiResponse,
  });
  app.use(limiter);

  // Body parsers
  app.use(express.json({ limit: `${env.UPLOAD_MAX_SIZE_MB}mb` }));
  app.use(express.urlencoded({ extended: true, limit: `${env.UPLOAD_MAX_SIZE_MB}mb` }));

  // HTTP request logging
  const morganStream = {
    write: (message: string) => {
      logger.http(message.trim());
    },
  };
  app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev', { stream: morganStream }));

  // Health check endpoint
  app.get('/health', (_req: Request, res: Response) => {
    const healthResponse: ApiResponse<{
      status: string;
      timestamp: string;
      uptimeSeconds: number;
      environment: string;
      version: string;
    }> = {
      success: true,
      data: {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.floor(process.uptime()),
        environment: env.NODE_ENV,
        version: '1.0.0',
      },
    };
    res.status(StatusCodes.OK).json(healthResponse);
  });

  // API v1 root endpoint
  app.get('/api/v1', (_req: Request, res: Response) => {
    const rootResponse: ApiResponse<{ name: string; version: string; description: string }> = {
      success: true,
      data: {
        name: 'CertiScholar API',
        version: '1.0.0',
        description: 'OCR-Based Document Verification Platform API',
      },
    };
    res.status(StatusCodes.OK).json(rootResponse);
  });

  // Mount API v1 aggregator routes
  app.use('/api/v1', apiRouter);

  // Direct alias for document file access and previews
  app.use('/documents', documentRoutes);

  // 404 Route Handler
  app.use((req: Request, res: Response) => {
    const notFoundResponse: ApiResponse = {
      success: false,
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: `Route not found: ${req.method} ${req.originalUrl}`,
      },
    };
    res.status(StatusCodes.NOT_FOUND).json(notFoundResponse);
  });

  // Global Centralized Error Handler Middleware
  app.use(errorHandler);

  return app;
}
