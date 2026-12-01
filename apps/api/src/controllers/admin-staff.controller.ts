import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { staffManagementService } from '../services/staff-management.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { AppError } from '../utils/app-error.js';

function getAdminActor(req: Request) {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required.');
  }
  return {
    id: String(req.user._id),
    email: req.user.email,
    role: req.user.role,
  };
}

function getParamId(req: Request): string {
  const raw = req.params.id;
  const id = Array.isArray(raw) ? raw[0] : raw;
  if (!id) {
    throw AppError.badRequest('Staff member ID is required.');
  }
  return id;
}

function getRequestMeta(req: Request) {
  return {
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    correlationId: req.correlationId,
  };
}

export const listStaffDirectory = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const result = await staffManagementService.listStaffDirectory(req.query as any);
  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const provisionStaffAccount = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const adminActor = getAdminActor(req);
  const result = await staffManagementService.provisionStaffAccount(
    adminActor,
    req.body,
    getRequestMeta(req)
  );
  res.status(StatusCodes.CREATED).json({
    success: true,
    data: result,
  });
});

export const updateStaffStatus = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const adminActor = getAdminActor(req);
  const result = await staffManagementService.updateStaffStatus(
    adminActor,
    getParamId(req),
    req.body,
    getRequestMeta(req)
  );
  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const updateStaffRole = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const adminActor = getAdminActor(req);
  const result = await staffManagementService.updateStaffRole(
    adminActor,
    getParamId(req),
    req.body,
    getRequestMeta(req)
  );
  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const resetStaffCredentials = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const adminActor = getAdminActor(req);
  const result = await staffManagementService.resetStaffCredentials(
    adminActor,
    getParamId(req),
    req.body,
    getRequestMeta(req)
  );
  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});
