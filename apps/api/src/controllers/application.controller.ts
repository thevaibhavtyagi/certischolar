import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { applicationService } from '../services/application.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { AppError } from '../utils/app-error.js';

function getParam(param: string | string[] | undefined): string {
  if (Array.isArray(param)) return param[0] ?? '';
  return param ?? '';
}

export const submitApplication = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized('Authentication required');

  const { scholarshipId } = req.body;
  const application = await applicationService.submitApplication(scholarshipId, req.user.id);

  res.status(StatusCodes.CREATED).json({
    success: true,
    data: application,
  });
});

export const preCheckEligibility = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized('Authentication required');

  const { scholarshipId } = req.body;
  if (!scholarshipId) throw AppError.badRequest('scholarshipId is required');

  const targetStudentId = req.body.studentId && req.user.role !== 'student'
    ? req.body.studentId
    : req.user.id;

  const result = await applicationService.preCheckEligibility(scholarshipId, targetStudentId);

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const listApplications = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized('Authentication required');

  const result = await applicationService.listApplications(
    req.query as any,
    req.user.id,
    req.user.role
  );

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const getApplicationById = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized('Authentication required');
  const id = getParam(req.params.id);
  if (!id) throw AppError.badRequest('Application ID is required');

  const application = await applicationService.getApplicationById(id, req.user.id, req.user.role);

  res.status(StatusCodes.OK).json({
    success: true,
    data: application,
  });
});

export const reEvaluateApplication = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized('Authentication required');
  const id = getParam(req.params.id);
  if (!id) throw AppError.badRequest('Application ID is required');

  const application = await applicationService.reEvaluateApplication(
    id,
    req.user.id,
    req.user.role
  );

  res.status(StatusCodes.OK).json({
    success: true,
    data: application,
  });
});

export const decideApplication = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized('Authentication required');
  const id = getParam(req.params.id);
  if (!id) throw AppError.badRequest('Application ID is required');

  const application = await applicationService.decideApplication(id, req.body, req.user.id);

  res.status(StatusCodes.OK).json({
    success: true,
    data: application,
  });
});
