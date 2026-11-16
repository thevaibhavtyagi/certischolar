import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { notificationService } from '../services/notification.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { AppError } from '../utils/app-error.js';

function getParam(param: string | string[] | undefined): string {
  if (Array.isArray(param)) return param[0] ?? '';
  return param ?? '';
}

export const listNotifications = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const unreadOnly = req.query.unreadOnly === 'true';
  const page = parseInt(String(req.query.page || '1'), 10);
  const limit = parseInt(String(req.query.limit || '20'), 10);

  const result = await notificationService.getUserNotifications(req.user.id, {
    unreadOnly,
    page,
    limit,
  });

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const getUnreadCount = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const unreadCount = await notificationService.getUnreadCount(req.user.id);

  res.status(StatusCodes.OK).json({
    success: true,
    data: { unreadCount },
  });
});

export const markAsRead = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const notificationId = getParam(req.params.id);
  if (!notificationId) {
    throw AppError.badRequest('Notification ID is required');
  }

  const notification = await notificationService.markAsRead(notificationId, req.user.id);

  res.status(StatusCodes.OK).json({
    success: true,
    data: notification,
  });
});

export const markAllAsRead = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const count = await notificationService.markAllAsRead(req.user.id);

  res.status(StatusCodes.OK).json({
    success: true,
    data: { markedReadCount: count },
  });
});
