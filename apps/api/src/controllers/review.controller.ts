import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { reviewService } from '../services/review.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { AppError } from '../utils/app-error.js';

function getParam(param: string | string[] | undefined): string {
  if (Array.isArray(param)) return param[0] ?? '';
  return param ?? '';
}

export const getReviewQueue = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const result = await reviewService.getReviewQueue(req.query as any);

  res.status(StatusCodes.OK).json({
    success: true,
    data: result.items,
    meta: result.pagination,
  });
});

export const getReviewQueueStats = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const stats = await reviewService.getReviewQueueStats();

  res.status(StatusCodes.OK).json({
    success: true,
    data: stats,
  });
});

export const getReviewDossier = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const documentId = getParam(req.params.documentId);
  if (!documentId) {
    throw AppError.badRequest('Document ID is required');
  }

  const dossier = await reviewService.getReviewDossier(
    documentId,
    req.user.id,
    req.user.role,
    req.ip,
    req.headers['user-agent'],
    req.correlationId
  );

  res.status(StatusCodes.OK).json({
    success: true,
    data: dossier,
  });
});

export const correctField = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const documentId = getParam(req.params.documentId);
  if (!documentId) {
    throw AppError.badRequest('Document ID is required');
  }

  const result = await reviewService.correctField(
    documentId,
    req.body,
    req.user.id,
    req.user.role,
    req.ip,
    req.headers['user-agent'],
    req.correlationId
  );

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const submitReviewDecision = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const documentId = getParam(req.params.documentId);
  if (!documentId) {
    throw AppError.badRequest('Document ID is required');
  }

  const result = await reviewService.submitReviewDecision(
    documentId,
    req.body,
    req.user.id,
    req.user.role,
    req.ip,
    req.headers['user-agent'],
    req.correlationId
  );

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const resubmitDocument = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  if (!req.file) {
    throw AppError.badRequest('Replacement document file is required', 'MISSING_FILE');
  }

  const documentId = getParam(req.params.documentId);
  if (!documentId) {
    throw AppError.badRequest('Document ID is required');
  }

  const result = await reviewService.resubmitDocument(
    documentId,
    req.file,
    req.user as any,
    req.ip,
    req.headers['user-agent'],
    req.correlationId
  );

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});
