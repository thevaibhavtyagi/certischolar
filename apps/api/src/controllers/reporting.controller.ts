import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { reportingService } from '../services/reporting.service.js';
import { asyncHandler } from '../utils/async-handler.js';

export const getOverviewMetrics = asyncHandler(async (_req: Request, res: Response) => {
  const result = await reportingService.getOverviewMetrics();
  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const getApplicationFunnel = asyncHandler(async (_req: Request, res: Response) => {
  const result = await reportingService.getApplicationFunnel();
  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const getDocumentProcessingMetrics = asyncHandler(async (_req: Request, res: Response) => {
  const result = await reportingService.getDocumentMetrics();
  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const getVerificationMetrics = asyncHandler(async (_req: Request, res: Response) => {
  const result = await reportingService.getVerificationMetrics();
  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const getOfficerWorkloadMetrics = asyncHandler(async (_req: Request, res: Response) => {
  const result = await reportingService.getOfficerWorkload();
  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const getScholarshipCapacity = asyncHandler(async (_req: Request, res: Response) => {
  const result = await reportingService.getScholarshipCapacity();
  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const exportAwardeeRoster = asyncHandler(async (_req: Request, res: Response) => {
  const result = await reportingService.exportAwardeeRosterCsv();

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
  res.status(StatusCodes.OK).send(result.content);
});
