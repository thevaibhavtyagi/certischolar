import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { verificationService } from '../services/verification.service.js';
import { verificationAdapterRegistry } from '../adapters/verification/index.js';
import { asyncHandler } from '../utils/async-handler.js';
import { AppError } from '../utils/app-error.js';

function getParam(param: string | string[] | undefined): string {
  if (Array.isArray(param)) return param[0] ?? '';
  return param ?? '';
}

export const triggerVerification = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const documentId = getParam(req.params.documentId);
  if (!documentId) {
    throw AppError.badRequest('Document ID is required');
  }

  const result = await verificationService.dispatchVerification(
    documentId,
    req.body,
    req.user.id,
    req.user.role
  );

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const getVerificationStatus = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const documentId = getParam(req.params.documentId);
  if (!documentId) {
    throw AppError.badRequest('Document ID is required');
  }

  const result = await verificationService.getVerificationStatus(
    documentId,
    req.user.id,
    req.user.role
  );

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const getVerificationHistory = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const documentId = getParam(req.params.documentId);
  if (!documentId) {
    throw AppError.badRequest('Document ID is required');
  }

  const result = await verificationService.getVerificationHistory(
    documentId,
    req.user.id,
    req.user.role
  );

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const applyManualFallback = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const documentId = getParam(req.params.documentId);
  if (!documentId) {
    throw AppError.badRequest('Document ID is required');
  }

  const result = await verificationService.applyManualFallback(
    documentId,
    req.body,
    req.user.id,
    req.user.role
  );

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const listAdapters = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const adapters = verificationAdapterRegistry.listAdapters();

  res.status(StatusCodes.OK).json({
    success: true,
    data: adapters,
  });
});
