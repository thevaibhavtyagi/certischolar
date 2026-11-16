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

  const userProfile: AuthResponse['user'] = {
    id: String(req.user._id),
    email: req.user.email,
    firstName: req.user.firstName,
    lastName: req.user.lastName,
    role: req.user.role,
  };

  const response: ApiResponse<{ user: AuthResponse['user'] }> = {
    success: true,
    data: { user: userProfile },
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

export const resetPassword = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { token, newPassword } = req.body || {};
  if (!token || !newPassword) {
    throw AppError.badRequest('Reset token and new password are required.');
  }

  const result = await authService.resetPassword(token, newPassword);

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
    { id: String(req.user._id), email: req.user.email },
    req.body
  );

  res.status(StatusCodes.CREATED).json({
    success: true,
    data: result,
  });
});

export const listInvitations = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
  const result = await authService.listInvitations();

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});

export const revokeInvitation = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (!id) {
    throw AppError.badRequest('Invitation ID is required.');
  }

  const result = await authService.revokeInvitation(id);

  res.status(StatusCodes.OK).json({
    success: true,
    data: result,
  });
});
