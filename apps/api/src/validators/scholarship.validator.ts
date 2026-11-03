import type { Request, Response, NextFunction } from 'express';
import {
  createScholarshipSchema,
  updateScholarshipSchema,
  queryScholarshipsSchema,
  hypotheticalEvaluationSchema,
} from '@certischolar/shared';
import { AppError } from '../utils/app-error.js';

export function validateCreateScholarship(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const result = createScholarshipSchema.safeParse(req.body);
  if (!result.success) {
    const message = result.error.errors.map((e) => e.message).join(', ');
    return next(AppError.badRequest(message, 'VALIDATION_ERROR', result.error.format()));
  }
  req.body = result.data;
  next();
}

export function validateUpdateScholarship(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const result = updateScholarshipSchema.safeParse(req.body);
  if (!result.success) {
    const message = result.error.errors.map((e) => e.message).join(', ');
    return next(AppError.badRequest(message, 'VALIDATION_ERROR', result.error.format()));
  }
  req.body = result.data;
  next();
}

export function validateQueryScholarships(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const result = queryScholarshipsSchema.safeParse(req.query);
  if (!result.success) {
    const message = result.error.errors.map((e) => e.message).join(', ');
    return next(AppError.badRequest(message, 'VALIDATION_ERROR', result.error.format()));
  }
  req.query = result.data as any;
  next();
}

export function validateHypotheticalEvaluation(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const result = hypotheticalEvaluationSchema.safeParse(req.body);
  if (!result.success) {
    const message = result.error.errors.map((e) => e.message).join(', ');
    return next(AppError.badRequest(message, 'VALIDATION_ERROR', result.error.format()));
  }
  req.body = result.data;
  next();
}
