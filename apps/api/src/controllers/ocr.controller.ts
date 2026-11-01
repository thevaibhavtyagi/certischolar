import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { ocrService } from '../services/ocr.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { AppError } from '../utils/app-error.js';

function getParam(param: string | string[] | undefined): string {
  if (Array.isArray(param)) return param[0] ?? '';
  return param ?? '';
}

export const getOcrResult = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const id = getParam(req.params.id);
  if (!id) {
    throw AppError.badRequest('Document ID is required');
  }
  const ocrData = await ocrService.getOcrResult(id, req.user.id, req.user.role);

  res.status(StatusCodes.OK).json({
    success: true,
    data: ocrData,
  });
});

export const retryOcr = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const id = getParam(req.params.id);
  if (!id) {
    throw AppError.badRequest('Document ID is required');
  }
  const retryResult = await ocrService.retryOcr(id, req.user.id, req.user.role);

  res.status(StatusCodes.OK).json({
    success: true,
    data: retryResult,
  });
});
