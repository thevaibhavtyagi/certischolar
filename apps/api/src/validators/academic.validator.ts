import type { Request, Response, NextFunction } from 'express';
import {
  recalculateAcademicSchema,
  academicCalculationQuerySchema,
} from '@certischolar/shared';
import { AppError } from '../utils/app-error.js';

export function validateRecalculateAcademic(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const result = recalculateAcademicSchema.safeParse(req.body);
  if (!result.success) {
    const message = result.error.errors.map((e) => e.message).join(', ');
    return next(AppError.badRequest(message, 'VALIDATION_ERROR', result.error.format()));
  }
  req.body = result.data;
  next();
}

export function validateAcademicQuery(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const result = academicCalculationQuerySchema.safeParse(req.query);
  if (!result.success) {
    const message = result.error.errors.map((e) => e.message).join(', ');
    return next(AppError.badRequest(message, 'VALIDATION_ERROR', result.error.format()));
  }
  req.query = result.data as any;
  next();
}
