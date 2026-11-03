import type { Request, Response, NextFunction } from 'express';
import { queryAuditSchema, exportAuditSchema } from '@certischolar/shared';
import { AppError } from '../utils/app-error.js';

export function validateQueryAudit(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const result = queryAuditSchema.safeParse(req.query);
  if (!result.success) {
    const message = result.error.errors.map((e) => e.message).join(', ');
    return next(AppError.badRequest(message, 'VALIDATION_ERROR', result.error.format()));
  }
  req.query = result.data as any;
  next();
}

export function validateExportAudit(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const result = exportAuditSchema.safeParse(req.query);
  if (!result.success) {
    const message = result.error.errors.map((e) => e.message).join(', ');
    return next(AppError.badRequest(message, 'VALIDATION_ERROR', result.error.format()));
  }
  req.query = result.data as any;
  next();
}
