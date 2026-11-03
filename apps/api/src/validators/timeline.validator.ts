import type { Request, Response, NextFunction } from 'express';
import { queryTimelineSchema } from '@certischolar/shared';
import { AppError } from '../utils/app-error.js';

export function validateQueryTimeline(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const result = queryTimelineSchema.safeParse(req.query);
  if (!result.success) {
    const message = result.error.errors.map((e) => e.message).join(', ');
    return next(AppError.badRequest(message, 'VALIDATION_ERROR', result.error.format()));
  }
  req.query = result.data as any;
  next();
}
