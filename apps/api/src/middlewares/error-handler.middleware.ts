import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { StatusCodes } from 'http-status-codes';
import type { ApiResponse } from '@certischolar/shared';
import { AppError } from '../utils/app-error.js';
import { logger } from '../config/logger.js';
import { env } from '../config/env.js';

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  // 1. AppError (operational error)
  if (err instanceof AppError) {
    logger.warn(`Operational error: [${err.code}] ${err.message}`, {
      statusCode: err.statusCode,
      code: err.code,
      path: req.originalUrl,
      method: req.method,
      correlationId: req.correlationId,
    });

    const response: ApiResponse = {
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
    };

    res.status(err.statusCode).json(response);
    return;
  }

  // 2. Multer Errors
  if (err instanceof multer.MulterError) {
    logger.warn(`Multer upload error: [${err.code}] ${err.message}`, {
      path: req.originalUrl,
      correlationId: req.correlationId,
    });

    let statusCode = StatusCodes.BAD_REQUEST;
    let code = 'FILE_UPLOAD_ERROR';
    let message = err.message;

    if (err.code === 'LIMIT_FILE_SIZE') {
      statusCode = StatusCodes.REQUEST_TOO_LONG;
      code = 'PAYLOAD_TOO_LARGE';
      message = `Uploaded file exceeds maximum limit of ${env.UPLOAD_MAX_SIZE_MB} MB`;
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      message = 'Only a single document file can be uploaded per request';
    }

    const response: ApiResponse = {
      success: false,
      error: { code, message },
    };

    res.status(statusCode).json(response);
    return;
  }

  // 3. Mongoose Validation Errors
  if (err instanceof mongoose.Error.ValidationError) {
    logger.warn('Mongoose schema validation failed:', {
      errors: Object.keys(err.errors),
      path: req.originalUrl,
      correlationId: req.correlationId,
    });

    const validationDetails = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));

    const response: ApiResponse = {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Database validation failed for entity fields',
        details: validationDetails,
      },
    };

    res.status(StatusCodes.BAD_REQUEST).json(response);
    return;
  }

  // 4. Mongoose Cast Error (Invalid ObjectId)
  if (err instanceof mongoose.Error.CastError) {
    const response: ApiResponse = {
      success: false,
      error: {
        code: 'INVALID_IDENTIFIER',
        message: `Invalid format for resource identifier '${err.path}'`,
      },
    };

    res.status(StatusCodes.BAD_REQUEST).json(response);
    return;
  }

  // 5. MongoDB Duplicate Key (E11000)
  if ((err as { code?: number }).code === 11000) {
    const duplicateKey = Object.keys((err as { keyPattern?: Record<string, unknown> }).keyPattern || {})[0] || 'field';
    const response: ApiResponse = {
      success: false,
      error: {
        code: 'CONFLICT',
        message: `A record with this ${duplicateKey} already exists`,
      },
    };

    res.status(StatusCodes.CONFLICT).json(response);
    return;
  }

  // 6. JWT Errors
  if (err instanceof jwt.JsonWebTokenError) {
    const response: ApiResponse = {
      success: false,
      error: {
        code: err.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN',
        message: err.message,
      },
    };

    res.status(StatusCodes.UNAUTHORIZED).json(response);
    return;
  }

  // 7. Unhandled / Unexpected Errors
  logger.error('Unhandled server exception:', {
    message: err.message,
    stack: err.stack,
    path: req.originalUrl,
    method: req.method,
    correlationId: req.correlationId,
  });

  const response: ApiResponse = {
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: env.NODE_ENV === 'production' ? 'An unexpected internal error occurred' : err.message,
      details: env.NODE_ENV === 'development' ? err.stack : undefined,
    },
  };

  res.status(StatusCodes.INTERNAL_SERVER_ERROR).json(response);
}
