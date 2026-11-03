import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { auditService } from '../services/audit.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { AppError } from '../utils/app-error.js';

function getParam(param: string | string[] | undefined): string {
  if (Array.isArray(param)) return param[0] ?? '';
  return param ?? '';
}

export const queryAudit = asyncHandler(async (req: Request, res: Response) => {
  const result = await auditService.queryAuditEntries(req.query as any);
  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const exportAudit = asyncHandler(async (req: Request, res: Response) => {
  const result = await auditService.exportAuditEntries(req.query as any);

  res.setHeader('Content-Type', result.contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
  res.status(StatusCodes.OK).send(result.content);
});

export const getResourceAudit = asyncHandler(async (req: Request, res: Response) => {
  const resourceType = getParam(req.params.resourceType) as any;
  const resourceId = getParam(req.params.resourceId);

  if (!resourceType || !resourceId) {
    throw AppError.badRequest('resourceType and resourceId are required');
  }

  const page = parseInt(req.query.page as string, 10) || 1;
  const limit = parseInt(req.query.limit as string, 10) || 20;

  const result = await auditService.getEntriesForResource(resourceType, resourceId, { page, limit });

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});
