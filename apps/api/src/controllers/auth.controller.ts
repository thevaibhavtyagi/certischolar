import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import type { ApiResponse, AuthResponse } from '@certischolar/shared';
import { authService } from '../services/auth.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';

const REFRESH_COOKIE_NAME = 'refreshToken';
const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export const register = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const result = await authService.register(
    req.body,
    req.ip,
    req.headers['user-agent'],
    req.correlationId
  );

  if (result.refreshToken) {
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: COOKIE_MAX_AGE_MS,
      path: '/',
    });
  }

  const response: ApiResponse<AuthResponse> = {
    success: true,
    data: result,
  };

  res.status(StatusCodes.CREATED).json(response);
});

export const login = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const result = await authService.login(
    req.body,
    req.ip,
    req.headers['user-agent'],
    req.correlationId
  );

  if (result.refreshToken) {
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: COOKIE_MAX_AGE_MS,
      path: '/',
    });
  }

  const response: ApiResponse<AuthResponse> = {
    success: true,
    data: result,
  };

  res.status(StatusCodes.OK).json(response);
});

export const refreshToken = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const token =
    (req as Request & { cookies?: Record<string, string> }).cookies?.[REFRESH_COOKIE_NAME] ||
    req.body?.refreshToken;

  if (!token) {
    throw AppError.unauthorized('Refresh token is required in cookie or body', 'MISSING_REFRESH_TOKEN');
  }

  const result = await authService.refreshAccessToken(
    token,
    req.ip,
    req.headers['user-agent'],
    req.correlationId
  );

  const response: ApiResponse<{ accessToken: string; user: AuthResponse['user'] }> = {
    success: true,
    data: result,
  };

  res.status(StatusCodes.OK).json(response);
});

export const logout = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const token =
    (req as Request & { cookies?: Record<string, string> }).cookies?.[REFRESH_COOKIE_NAME] ||
    req.body?.refreshToken;

  await authService.logout(
    token,
    req.user,
    req.ip,
    req.headers['user-agent'],
    req.correlationId
  );

  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  });

  const response: ApiResponse<{ message: string }> = {
    success: true,
    data: { message: 'Logged out successfully' },
  };

  res.status(StatusCodes.OK).json(response);
});

export const getProfile = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const DAILY_LIMIT = 3;
  const now = new Date();
  const oneDayMs = 24 * 60 * 60 * 1000;
  let count = req.user.profileUpdateCount || 0;
  if (req.user.lastProfileUpdateDate && (now.getTime() - new Date(req.user.lastProfileUpdateDate).getTime()) > oneDayMs) {
    count = 0;
  }
  const dailyUpdatesRemaining = Math.max(0, DAILY_LIMIT - count);

  const userProfile = {
    id: String(req.user._id),
    email: req.user.email,
    firstName: req.user.firstName,
    lastName: req.user.lastName,
    role: req.user.role,
    phone: req.user.phone,
    department: req.user.department,
    institution: req.user.institution,
    rollNumber: req.user.rollNumber,
    mustChangePassword: Boolean(req.user.mustChangePassword),
    profileUpdateCount: count,
    lastProfileUpdateDate: req.user.lastProfileUpdateDate?.toISOString(),
    dailyUpdatesRemaining,
    createdAt: req.user.createdAt?.toISOString(),
    lastLogin: req.user.lastLogin?.toISOString(),
  };

  const response = {
    success: true,
    data: {
      user: userProfile,
      dailyUpdatesRemaining,
      dailyLimit: DAILY_LIMIT,
      lastProfileUpdateDate: req.user.lastProfileUpdateDate?.toISOString(),
    },
  };

  res.status(StatusCodes.OK).json(response);
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { email } = req.body || {};
  if (!email || typeof email !== 'string') {
    throw AppError.badRequest('A valid email address is required.');
  }

  const result = await authService.forgotPassword(email);

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const verifyResetToken = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { token } = req.body || {};
  if (!token || typeof token !== 'string') {
    throw AppError.badRequest('Reset token is required.');
  }

  const result = await authService.verifyResetToken(token);

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const resetPassword = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { token, newPassword } = req.body || {};
  if (!token || !newPassword) {
    throw AppError.badRequest('Reset token and new password are required.');
  }

  const result = await authService.resetPassword(token, newPassword, {
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    correlationId: req.correlationId,
  });

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const verifyInvite = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { code } = req.body || {};
  if (!code || typeof code !== 'string') {
    throw AppError.badRequest('Invitation code is required.');
  }

  const result = await authService.verifyInviteCode(code);

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const createInvitation = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required.');
  }

  const result = await authService.createInvitation(
    { id: String(req.user._id), email: req.user.email, role: req.user.role },
    req.body,
    {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      correlationId: req.correlationId,
    }
  );

  res.status(StatusCodes.CREATED).json({
    success: true,
    data: result,
  });
});

export const listInvitations = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const includeRevoked = req.query.includeRevoked === 'true';
  const result = await authService.listInvitations(includeRevoked);

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const revokeInvitation = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required.');
  }

  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!id) {
    throw AppError.badRequest('Invitation ID is required.');
  }

  const result = await authService.revokeInvitation(
    id,
    { id: String(req.user._id), email: req.user.email, role: req.user.role },
    {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      correlationId: req.correlationId,
    }
  );

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const updateProfile = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const result = await authService.updateProfile(
    req.user._id,
    req.body,
    req.ip,
    req.headers['user-agent'],
    req.correlationId
  );

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const changePassword = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }

  const { currentPassword, newPassword } = req.body || {};
  const result = await authService.changePassword(
    req.user._id,
    { currentPassword, newPassword },
    req.ip,
    req.headers['user-agent'],
    req.correlationId
  );

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});
