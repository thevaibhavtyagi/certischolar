import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, type UserDocument } from '../models/user.model.js';
import { AppError } from '../utils/app-error.js';

export interface JwtPayload {
  userId: string;
  email: string;
  role: string;
  iat?: number;
  exp?: number;
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw AppError.unauthorized('Authentication token is required');
    }

    const token = authHeader.substring(7).trim();
    if (!token) {
      throw AppError.unauthorized('Authentication token is empty');
    }

    let decoded: JwtPayload;
    try {
      decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtPayload;
    } catch (jwtErr) {
      const err = jwtErr as Error;
      if (err.name === 'TokenExpiredError') {
        throw AppError.unauthorized('Access token has expired', 'TOKEN_EXPIRED');
      }
      throw AppError.unauthorized('Invalid access token', 'INVALID_TOKEN');
    }

    if (!decoded.userId) {
      throw AppError.unauthorized('Invalid token payload', 'INVALID_TOKEN_PAYLOAD');
    }

    const user = await User.findById(decoded.userId);
    if (!user) {
      throw AppError.unauthorized('User associated with this token no longer exists', 'USER_NOT_FOUND');
    }

    if (!user.isActive) {
      throw AppError.forbidden('User account has been deactivated', 'ACCOUNT_DEACTIVATED');
    }

    req.user = user as UserDocument;
    next();
  } catch (error) {
    next(error);
  }
}
