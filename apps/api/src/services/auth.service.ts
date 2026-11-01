import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import {
  AuditAction,
  UserRole,
  type AuthResponse,
  type LoginInput,
  type UserRegistrationInput,
} from '@certischolar/shared';
import { User, type UserDocument } from '../models/user.model.js';
import { RefreshToken } from '../models/refresh-token.model.js';
import { auditService } from './audit.service.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';

function parseDurationMs(duration: string): number {
  const match = duration.match(/^(\d+)([smhd])$/);
  if (!match || !match[1] || !match[2]) return 7 * 24 * 60 * 60 * 1000;
  const val = parseInt(match[1], 10);
  const unit = match[2];
  switch (unit) {
    case 's':
      return val * 1000;
    case 'm':
      return val * 60 * 1000;
    case 'h':
      return val * 60 * 60 * 1000;
    case 'd':
      return val * 24 * 60 * 60 * 1000;
    default:
      return 7 * 24 * 60 * 60 * 1000;
  }
}

export class AuthService {
  generateAccessToken(user: { _id: unknown; email: string; role: string }): string {
    return jwt.sign(
      {
        userId: String(user._id),
        email: user.email,
        role: user.role,
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: env.JWT_ACCESS_EXPIRY as jwt.SignOptions['expiresIn'] }
    );
  }

  async generateRefreshToken(userId: unknown, userAgent?: string): Promise<string> {
    const rawToken = crypto.randomBytes(40).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiryMs = parseDurationMs(env.JWT_REFRESH_EXPIRY);
    const expiresAt = new Date(Date.now() + expiryMs);

    await RefreshToken.create({
      token: hashedToken,
      userId,
      expiresAt,
      userAgent,
      isRevoked: false,
    });

    return rawToken;
  }

  async register(
    data: UserRegistrationInput,
    ipAddress?: string,
    userAgent?: string,
    correlationId?: string
  ): Promise<AuthResponse> {
    const existing = await User.findOne({ email: data.email.toLowerCase() });
    if (existing) {
      throw AppError.conflict('An account with this email address already exists', 'EMAIL_ALREADY_EXISTS');
    }

    const salt = await bcrypt.genSalt(env.BCRYPT_SALT_ROUNDS);
    const passwordHash = await bcrypt.hash(data.password, salt);

    const user = new User({
      email: data.email.toLowerCase(),
      firstName: data.firstName,
      lastName: data.lastName,
      role: data.role || UserRole.STUDENT,
      passwordHash,
    });

    await user.save();

    const accessToken = this.generateAccessToken(user);
    const refreshToken = await this.generateRefreshToken(user._id, userAgent);

    await auditService.createEntry({
      action: AuditAction.USER_REGISTERED,
      actor: user._id,
      actorRole: user.role,
      resourceType: 'user',
      resourceId: String(user._id),
      metadata: { email: user.email, role: user.role },
      ipAddress,
      userAgent,
      correlationId,
    });

    return {
      user: {
        id: String(user._id),
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
      accessToken,
      refreshToken,
    };
  }

  async login(
    data: LoginInput,
    ipAddress?: string,
    userAgent?: string,
    correlationId?: string
  ): Promise<AuthResponse> {
    const user = await User.findOne({ email: data.email.toLowerCase() });

    if (!user) {
      await auditService.createEntry({
        action: AuditAction.USER_LOGIN_FAILED,
        resourceType: 'user',
        resourceId: data.email.toLowerCase(),
        metadata: { reason: 'User not found' },
        ipAddress,
        userAgent,
        correlationId,
      });
      throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const isMatch = await user.comparePassword(data.password);
    if (!isMatch) {
      await auditService.createEntry({
        action: AuditAction.USER_LOGIN_FAILED,
        actor: user._id,
        actorRole: user.role,
        resourceType: 'user',
        resourceId: String(user._id),
        metadata: { reason: 'Password mismatch' },
        ipAddress,
        userAgent,
        correlationId,
      });
      throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    if (!user.isActive) {
      throw AppError.forbidden('User account is deactivated', 'ACCOUNT_DEACTIVATED');
    }

    user.lastLogin = new Date();
    await user.save();

    const accessToken = this.generateAccessToken(user);
    const refreshToken = await this.generateRefreshToken(user._id, userAgent);

    await auditService.createEntry({
      action: AuditAction.USER_LOGIN,
      actor: user._id,
      actorRole: user.role,
      resourceType: 'user',
      resourceId: String(user._id),
      ipAddress,
      userAgent,
      correlationId,
    });

    return {
      user: {
        id: String(user._id),
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
      accessToken,
      refreshToken,
    };
  }

  async refreshAccessToken(
    rawRefreshToken: string,
    ipAddress?: string,
    userAgent?: string,
    correlationId?: string
  ): Promise<{ accessToken: string; user: AuthResponse['user'] }> {
    if (!rawRefreshToken) {
      throw AppError.unauthorized('Refresh token is required', 'MISSING_REFRESH_TOKEN');
    }

    const hashedToken = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
    const storedToken = await RefreshToken.findOne({
      token: hashedToken,
      isRevoked: false,
    });

    if (!storedToken || storedToken.expiresAt < new Date()) {
      throw AppError.unauthorized('Refresh token is invalid or expired', 'INVALID_REFRESH_TOKEN');
    }

    const user = await User.findById(storedToken.userId);
    if (!user || !user.isActive) {
      throw AppError.unauthorized('User associated with refresh token is invalid or deactivated', 'USER_INVALID');
    }

    const accessToken = this.generateAccessToken(user);

    await auditService.createEntry({
      action: AuditAction.USER_LOGIN,
      actor: user._id,
      actorRole: user.role,
      resourceType: 'user',
      resourceId: String(user._id),
      metadata: { reason: 'Token refresh' },
      ipAddress,
      userAgent,
      correlationId,
    });

    return {
      accessToken,
      user: {
        id: String(user._id),
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
    };
  }

  async logout(
    rawRefreshToken?: string,
    user?: UserDocument,
    ipAddress?: string,
    userAgent?: string,
    correlationId?: string
  ): Promise<void> {
    if (rawRefreshToken) {
      const hashedToken = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
      await RefreshToken.updateOne({ token: hashedToken }, { isRevoked: true });
    }

    if (user) {
      await auditService.createEntry({
        action: AuditAction.USER_LOGOUT,
        actor: user._id,
        actorRole: user.role,
        resourceType: 'user',
        resourceId: String(user._id),
        ipAddress,
        userAgent,
        correlationId,
      });
    }
  }

  async forgotPassword(email: string): Promise<{ message: string; resetToken?: string }> {
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return {
        message: 'If an account exists with that email, a password reset token has been generated.',
      };
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save();

    return {
      message: 'If an account exists with that email, a password reset token has been generated.',
      resetToken: rawToken,
    };
  }

  async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    if (!token || !newPassword || newPassword.length < 8) {
      throw AppError.badRequest('Valid reset token and new password (minimum 8 characters) are required.');
    }

    const hashedToken = crypto.createHash('sha256').update(token.trim()).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
      throw AppError.badRequest('Password reset token is invalid or has expired.', 'INVALID_RESET_TOKEN');
    }

    const salt = await bcrypt.genSalt(env.BCRYPT_SALT_ROUNDS);
    user.passwordHash = await bcrypt.hash(newPassword, salt);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    // Revoke all prior refresh tokens for security
    await RefreshToken.updateMany({ userId: user._id }, { isRevoked: true });

    return {
      message: 'Password has been successfully updated. You may now sign in with your new credentials.',
    };
  }
}

export const authService = new AuthService();
