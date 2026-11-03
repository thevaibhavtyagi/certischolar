import type { Request, Response, NextFunction } from 'express';
import {
  submitApplicationSchema,
  applicationDecisionSchema,
  queryApplicationsSchema,
} from '@certischolar/shared';
import { AppError } from '../utils/app-error.js';

export function validateSubmitApplication(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const result = submitApplicationSchema.safeParse(req.body);
  if (!result.success) {
    const message = result.error.errors.map((e) => e.message).join(', ');
    return next(AppError.badRequest(message, 'VALIDATION_ERROR', result.error.format()));
  }
  req.body = result.data;
  next();
}

export function validateApplicationDecision(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const result = applicationDecisionSchema.safeParse(req.body);
  if (!result.success) {
    const message = result.error.errors.map((e) => e.message).join(', ');
    return next(AppError.badRequest(message, 'VALIDATION_ERROR', result.error.format()));
  }
  req.body = result.data;
  next();
}

export function validateQueryApplications(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const result = queryApplicationsSchema.safeParse(req.query);
  if (!result.success) {
    const message = result.error.errors.map((e) => e.message).join(', ');
    return next(AppError.badRequest(message, 'VALIDATION_ERROR', result.error.format()));
  }
  req.query = result.data as any;
  next();
}
