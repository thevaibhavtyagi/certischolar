import type { Request, Response, NextFunction } from 'express';
import {
  queryRecommendationsSchema,
  compareScholarshipsSchema,
} from '@certischolar/shared';
import { AppError } from '../utils/app-error.js';

export function validateQueryRecommendations(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const result = queryRecommendationsSchema.safeParse(req.query);
  if (!result.success) {
    const message = result.error.errors.map((e) => e.message).join(', ');
    return next(AppError.badRequest(message, 'VALIDATION_ERROR', result.error.format()));
  }
  req.query = result.data as any;
  next();
}

export function validateCompareScholarships(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const result = compareScholarshipsSchema.safeParse(req.query);
  if (!result.success) {
    const message = result.error.errors.map((e) => e.message).join(', ');
    return next(AppError.badRequest(message, 'VALIDATION_ERROR', result.error.format()));
  }
  req.query = result.data as any;
  next();
}
