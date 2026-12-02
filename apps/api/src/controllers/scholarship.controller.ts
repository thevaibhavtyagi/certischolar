import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { scholarshipService } from '../services/scholarship.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { AppError } from '../utils/app-error.js';

function getParam(param: string | string[] | undefined): string {
  if (Array.isArray(param)) return param[0] ?? '';
  return param ?? '';
}

export const listScholarships = asyncHandler(async (req: Request, res: Response) => {
  const result = await scholarshipService.listScholarships(req.query as any, req.user?.role);
  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const getScholarshipById = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req.params.id);
  if (!id) throw AppError.badRequest('Scholarship ID or Code is required');

  const scholarship = await scholarshipService.getScholarshipById(id);
  res.status(StatusCodes.OK).json({
    success: true,
    data: scholarship,
  });
});

export const createScholarship = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized('Authentication required');

  const scholarship = await scholarshipService.createScholarship(
    req.body,
    req.user.id,
    req.user.role
  );
  res.status(StatusCodes.CREATED).json({
    success: true,
    data: scholarship,
  });
});

export const updateScholarship = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized('Authentication required');
  const id = getParam(req.params.id);
  if (!id) throw AppError.badRequest('Scholarship ID is required');

  const scholarship = await scholarshipService.updateScholarship(
    id,
    req.body,
    req.user.id,
    req.user.role
  );
  res.status(StatusCodes.OK).json({
    success: true,
    data: scholarship,
  });
});

export const toggleScholarshipActive = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized('Authentication required');
  const id = getParam(req.params.id);
  if (!id) throw AppError.badRequest('Scholarship ID is required');

  const scholarship = await scholarshipService.toggleActive(
    id,
    req.user.id,
    req.user.role
  );
  res.status(StatusCodes.OK).json({
    success: true,
    data: scholarship,
  });
});

export const evaluateHypothetical = asyncHandler(async (req: Request, res: Response) => {
  const id = getParam(req.params.id);
  if (!id) throw AppError.badRequest('Scholarship ID is required');

  const result = await scholarshipService.evaluateHypothetical(id, req.body);
  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});
