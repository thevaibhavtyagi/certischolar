import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { UserRole } from '@certischolar/shared';
import { timelineService } from '../services/timeline.service.js';
import { ScholarshipApplicationModel } from '../models/scholarship-application.model.js';
import { asyncHandler } from '../utils/async-handler.js';
import { AppError } from '../utils/app-error.js';

function getParam(param: string | string[] | undefined): string {
  if (Array.isArray(param)) return param[0] ?? '';
  return param ?? '';
}

export const getTimeline = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized('Authentication required');

  let targetStudentId = (req.query.studentId as string) || req.user.id;

  // Students can only view their own timeline
  if (req.user.role === UserRole.STUDENT) {
    if (req.query.studentId && req.query.studentId !== req.user.id) {
      throw AppError.forbidden('Students may only access their own timeline');
    }
    targetStudentId = req.user.id;
  }

  const result = await timelineService.getStudentTimeline(
    targetStudentId,
    req.query as any,
    req.user.role
  );

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const getApplicationTimeline = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw AppError.unauthorized('Authentication required');

  const applicationId = getParam(req.params.applicationId);
  if (!applicationId) throw AppError.badRequest('Application ID is required');

  // Verify ownership if student
  if (req.user.role === UserRole.STUDENT) {
    const app = await ScholarshipApplicationModel.findById(applicationId).lean();
    if (!app) {
      throw AppError.notFound('Application not found');
    }
    if (app.studentId.toString() !== req.user.id) {
      throw AppError.forbidden('You can only view your own application timeline');
    }
  }

  const events = await timelineService.getApplicationTimeline(applicationId, req.user.role);

  res.status(StatusCodes.OK).json({
    success: true,
    data: {
      applicationId,
      events,
      total: events.length,
    },
  });
});
