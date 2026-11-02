import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { academicCalculationService } from '../services/academic-calculation.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { AppError } from '../utils/app-error.js';

function getParam(param: string | string[] | undefined): string {
  if (Array.isArray(param)) return param[0] ?? '';
  return param ?? '';
}

export const getAcademicCalculation = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const documentId = getParam(req.params.documentId);
  if (!documentId) {
    throw AppError.badRequest('Document ID is required');
  }

  const result = await academicCalculationService.getCalculation(
    documentId,
    req.user.id,
    req.user.role
  );

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const recalculateAcademic = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const documentId = getParam(req.params.documentId);
  if (!documentId) {
    throw AppError.badRequest('Document ID is required');
  }

  const { force, customTolerance } = req.body || {};

  const result = await academicCalculationService.calculateForDocument(
    documentId,
    req.user.id,
    req.user.role,
    { force, customTolerance }
  );

  res.status(StatusCodes.OK).json({
    success: true,
    message: 'Academic calculation and consistency re-evaluation completed successfully',
    data: result,
  });
});

export const getStudentAcademicSummary = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const studentId = getParam(req.params.studentId);
  if (!studentId) {
    throw AppError.badRequest('Student ID is required');
  }

  const result = await academicCalculationService.getStudentAcademicSummary(
    studentId,
    req.user.id,
    req.user.role
  );

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});
