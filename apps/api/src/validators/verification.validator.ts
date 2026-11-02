import type { Request, Response, NextFunction } from 'express';
import {
  triggerVerificationSchema,
  manualVerificationFallbackSchema,
} from '@certischolar/shared';
import { AppError } from '../utils/app-error.js';

export function validateTriggerVerification(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const result = triggerVerificationSchema.safeParse(req.body || {});
  if (!result.success) {
    const message = result.error.errors.map((e) => e.message).join(', ');
    return next(AppError.badRequest(message, 'VALIDATION_ERROR', result.error.format()));
  }
  req.body = result.data;
  next();
}

export function validateManualFallback(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const result = manualVerificationFallbackSchema.safeParse(req.body);
  if (!result.success) {
    const message = result.error.errors.map((e) => e.message).join(', ');
    return next(AppError.badRequest(message, 'VALIDATION_ERROR', result.error.format()));
  }
  req.body = result.data;
  next();
}
