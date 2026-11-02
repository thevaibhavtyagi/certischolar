import type { Request, Response, NextFunction } from 'express';
import {
  fieldCorrectionSchema,
  reviewDecisionSchema,
  reviewQueueQuerySchema,
} from '@certischolar/shared';
import { AppError } from '../utils/app-error.js';

export function validateFieldCorrection(req: Request, _res: Response, next: NextFunction): void {
  const result = fieldCorrectionSchema.safeParse(req.body);
  if (!result.success) {
    const message = result.error.errors.map((e) => e.message).join(', ');
    return next(AppError.badRequest(message, 'VALIDATION_ERROR', result.error.format()));
  }
  req.body = result.data;
  next();
}

export function validateReviewDecision(req: Request, _res: Response, next: NextFunction): void {
  const result = reviewDecisionSchema.safeParse(req.body);
  if (!result.success) {
    const message = result.error.errors.map((e) => e.message).join(', ');
    return next(AppError.badRequest(message, 'VALIDATION_ERROR', result.error.format()));
  }
  req.body = result.data;
  next();
}

export function validateReviewQueueQuery(req: Request, _res: Response, next: NextFunction): void {
  const result = reviewQueueQuerySchema.safeParse(req.query);
  if (!result.success) {
    const message = result.error.errors.map((e) => e.message).join(', ');
    return next(AppError.badRequest(message, 'VALIDATION_ERROR', result.error.format()));
  }
  req.query = result.data as any;
  next();
}
