import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { classificationService } from '../services/classification.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { AppError } from '../utils/app-error.js';

function getParam(param: string | string[] | undefined): string {
  if (Array.isArray(param)) return param[0] ?? '';
  return param ?? '';
}

export const getClassification = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const id = getParam(req.params.id);
  if (!id) {
    throw AppError.badRequest('Document ID is required');
  }

  const classification = await classificationService.getClassificationResult(
    id,
    req.user.id,
    req.user.role
  );

  res.status(StatusCodes.OK).json({
    success: true,
    data: classification,
  });
});

export const overrideClassification = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const id = getParam(req.params.id);
  if (!id) {
    throw AppError.badRequest('Document ID is required');
  }

  const { newCategory, reason } = req.body;

  const overrideResult = await classificationService.overrideClassification(
    id,
    newCategory,
    reason,
    req.user.id,
    req.user.role
  );

  res.status(StatusCodes.OK).json({
    success: true,
    data: overrideResult,
  });
});
