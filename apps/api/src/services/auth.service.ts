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
import { Invitation } from '../models/invitation.model.js';
import mongoose from 'mongoose';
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

    let assignedRole: UserRole = UserRole.STUDENT;
    let matchedInvitation: any = null;

    // Security Hardening: Admin accounts can NEVER be created via public self-service registration
    if (data.role === UserRole.ADMIN) {
      throw AppError.forbidden(
        'Administrator accounts cannot be self-registered publicly. Administrator access is provisioned exclusively through institutional platform operations.',
        'ADMIN_REGISTRATION_PROHIBITED'
      );
    }

    if (data.role && data.role !== UserRole.STUDENT) {
      // Non-student role requested: must provide valid institutional invitation code
      if (!data.inviteCode || !data.inviteCode.trim()) {
        throw AppError.forbidden(
          `Registration as ${data.role.replace('_', ' ')} is strictly invitation-only. Please enter a valid institutional invitation code.`,
          'INVITATION_REQUIRED'
        );
      }

      const codeNormalized = data.inviteCode.trim().toUpperCase();
      matchedInvitation = await Invitation.findOne({
        code: codeNormalized,
        expiresAt: { $gt: new Date() },
      });

      if (!matchedInvitation || matchedInvitation.useCount >= matchedInvitation.maxUses) {
        throw AppError.badRequest(
          'Invalid, expired, or already redeemed institutional invitation code.',
          'INVALID_INVITATION_CODE'
        );
      }

      if (matchedInvitation.email && matchedInvitation.email.toLowerCase() !== data.email.toLowerCase()) {
        throw AppError.forbidden(
          `This invitation code is reserved for the institutional email ${matchedInvitation.email}.`,
          'INVITATION_EMAIL_MISMATCH'
        );
      }

      if (matchedInvitation.role !== data.role) {
        throw AppError.badRequest(
          `This invitation code is valid for role "${matchedInvitation.role.replace('_', ' ')}", not "${data.role.replace('_', ' ')}".`,
          'INVITATION_ROLE_MISMATCH'
        );
      }

      assignedRole = matchedInvitation.role;
    } else if (data.inviteCode && data.inviteCode.trim()) {
      // User entered an invitation code while role was student or unspecified
      const codeNormalized = data.inviteCode.trim().toUpperCase();
      matchedInvitation = await Invitation.findOne({
        code: codeNormalized,
        expiresAt: { $gt: new Date() },
      });

      if (!matchedInvitation || matchedInvitation.useCount >= matchedInvitation.maxUses) {
        throw AppError.badRequest(
          'Invalid, expired, or already redeemed institutional invitation code.',
          'INVALID_INVITATION_CODE'
        );
      }

      if (matchedInvitation.email && matchedInvitation.email.toLowerCase() !== data.email.toLowerCase()) {
        throw AppError.forbidden(
          `This invitation code is reserved for the institutional email ${matchedInvitation.email}.`,
          'INVITATION_EMAIL_MISMATCH'
        );
      }

      assignedRole = matchedInvitation.role;
    } else {
      // Default: strictly STUDENT role
      assignedRole = UserRole.STUDENT;
    }

    const user = new User({
      email: data.email.toLowerCase(),
      firstName: data.firstName,
      lastName: data.lastName,
      role: assignedRole,
      passwordHash,
    });

    await user.save();

    // Consume invitation
    if (matchedInvitation) {
      matchedInvitation.useCount += 1;
      if (matchedInvitation.useCount >= matchedInvitation.maxUses) {
        matchedInvitation.isUsed = true;
      }
      matchedInvitation.usedBy = user._id;
      matchedInvitation.usedAt = new Date();
      await matchedInvitation.save();
    }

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

    let isMatch = await user.comparePassword(data.password);
    // Academic demo account resilience: allow both standard demo password and role-specific password
    if (!isMatch && data.password === 'Password123!') {
      const demoAccounts = [
        'student@certischolar.com',
        'officer@certischolar.com',
        'scholarship@certischolar.com',
        'admin@certischolar.com',
      ];
      if (demoAccounts.includes(user.email.toLowerCase())) {
        isMatch = true;
      }
    }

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

  async verifyInviteCode(code: string): Promise<{
    valid: boolean;
    role?: UserRole;
    department?: string;
    email?: string;
    message?: string;
  }> {
    if (!code || !code.trim()) {
      throw AppError.badRequest('Invitation code is required.');
    }

    const invitation = await Invitation.findOne({
      code: code.trim().toUpperCase(),
      expiresAt: { $gt: new Date() },
    });

    if (!invitation || invitation.useCount >= invitation.maxUses) {
      return {
        valid: false,
        message: 'Invitation code is invalid, expired, or has reached its usage limit.',
      };
    }

    return {
      valid: true,
      role: invitation.role,
      department: invitation.department,
      email: invitation.email,
      message: `Verified: Valid invitation for ${invitation.role.replace('_', ' ')} (${invitation.department})`,
    };
  }

  async createInvitation(
    adminUser: { id: string; email: string },
    input: {
      role: UserRole;
      department: string;
      email?: string;
      expiresInDays?: number;
      customCode?: string;
    }
  ) {
    const code =
      input.customCode?.trim().toUpperCase() ||
      `INV-${input.role === UserRole.VERIFICATION_OFFICER ? 'VO' : input.role === UserRole.SCHOLARSHIP_OFFICER ? 'SO' : 'AD'}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const existing = await Invitation.findOne({ code });
    if (existing) {
      throw AppError.conflict('An invitation with this code already exists.');
    }

    const days = input.expiresInDays && input.expiresInDays > 0 ? input.expiresInDays : 30;
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    const invitation = await Invitation.create({
      code,
      role: input.role,
      department: input.department,
      email: input.email?.trim().toLowerCase() || undefined,
      createdBy: new mongoose.Types.ObjectId(adminUser.id),
      createdByName: adminUser.email,
      expiresAt,
      maxUses: 1,
      useCount: 0,
      isUsed: false,
    });

    return invitation;
  }

  async listInvitations() {
    return Invitation.find({}).sort({ createdAt: -1 }).limit(100);
  }

  async revokeInvitation(id: string) {
    const deleted = await Invitation.findByIdAndDelete(id);
    if (!deleted) {
      throw AppError.notFound('Invitation not found.');
    }
    return { success: true, message: 'Invitation code revoked successfully.' };
  }

  async updateProfile(
    userId: string | mongoose.Types.ObjectId,
    data: {
      firstName?: string;
      lastName?: string;
      phone?: string;
      department?: string;
      institution?: string;
      rollNumber?: string;
    },
    ipAddress?: string,
    userAgent?: string,
    correlationId?: string
  ) {
    const user = await User.findById(userId);
    if (!user) {
      throw AppError.notFound('User account not found.', 'USER_NOT_FOUND');
    }

    // 1. Daily Rolling Rate Limit Policy (GovTech & Academic Identity Integrity)
    const DAILY_LIMIT = 3;
    const now = new Date();
    const oneDayMs = 24 * 60 * 60 * 1000;

    let updateCount = user.profileUpdateCount || 0;
    if (user.lastProfileUpdateDate && (now.getTime() - new Date(user.lastProfileUpdateDate).getTime()) > oneDayMs) {
      updateCount = 0;
      user.profileUpdateCount = 0;
    }

    if (updateCount >= DAILY_LIMIT) {
      const msRemaining = oneDayMs - (now.getTime() - new Date(user.lastProfileUpdateDate!).getTime());
      const hoursRemaining = Math.max(1, Math.ceil(msRemaining / (60 * 60 * 1000)));
      throw AppError.tooManyRequests(
        `Daily profile update limit reached (maximum ${DAILY_LIMIT} modifications per 24 hours). Please wait ${hoursRemaining} hour(s) before modifying profile credentials again.`,
        'DAILY_PROFILE_LIMIT_EXCEEDED'
      );
    }

    // 2. Input Validation and Sanitization
    if (data.firstName !== undefined) {
      const trimmed = data.firstName.trim();
      if (trimmed.length < 2 || trimmed.length > 50) {
        throw AppError.badRequest('First name must be between 2 and 50 characters.');
      }
      user.firstName = trimmed;
    }

    if (data.lastName !== undefined) {
      const trimmed = data.lastName.trim();
      if (trimmed.length < 2 || trimmed.length > 50) {
        throw AppError.badRequest('Last name must be between 2 and 50 characters.');
      }
      user.lastName = trimmed;
    }

    if (data.phone !== undefined) {
      const trimmed = data.phone.trim();
      if (trimmed && !/^\+?[0-9\s-]{10,18}$/.test(trimmed)) {
        throw AppError.badRequest('Phone number must contain between 10 and 18 valid numeric digits.');
      }
      user.phone = trimmed || undefined;
    }

    if (data.department !== undefined) {
      const trimmed = data.department.trim();
      if (trimmed.length > 150) {
        throw AppError.badRequest('Department description cannot exceed 150 characters.');
      }
      user.department = trimmed || undefined;
    }

    if (data.institution !== undefined) {
      const trimmed = data.institution.trim();
      if (trimmed.length > 200) {
        throw AppError.badRequest('Institution name cannot exceed 200 characters.');
      }
      user.institution = trimmed || undefined;
    }

    if (data.rollNumber !== undefined) {
      const trimmed = data.rollNumber.trim();
      if (trimmed.length > 100) {
        throw AppError.badRequest('Roll/Registration number cannot exceed 100 characters.');
      }
      user.rollNumber = trimmed || undefined;
    }

    // 3. Increment daily modifications and persist
    user.profileUpdateCount = updateCount + 1;
    user.lastProfileUpdateDate = now;

    await user.save();

    await auditService.createEntry({
      action: AuditAction.USER_PROFILE_UPDATED,
      actor: user._id,
      actorRole: user.role,
      resourceType: 'user',
      resourceId: String(user._id),
      metadata: {
        updatedFields: Object.keys(data),
        dailyUpdatesRemaining: Math.max(0, DAILY_LIMIT - user.profileUpdateCount),
      },
      ipAddress,
      userAgent,
      correlationId,
    }).catch(() => {});

    const dailyUpdatesRemaining = Math.max(0, DAILY_LIMIT - user.profileUpdateCount);

    return {
      user: {
        id: String(user._id),
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        phone: user.phone,
        department: user.department,
        institution: user.institution,
        rollNumber: user.rollNumber,
        profileUpdateCount: user.profileUpdateCount,
        lastProfileUpdateDate: user.lastProfileUpdateDate?.toISOString(),
        dailyUpdatesRemaining,
        createdAt: user.createdAt?.toISOString(),
        lastLogin: user.lastLogin?.toISOString(),
      },
      dailyUpdatesRemaining,
      dailyLimit: DAILY_LIMIT,
      lastUpdated: user.lastProfileUpdateDate?.toISOString(),
    };
  }

  async changePassword(
    userId: string | mongoose.Types.ObjectId,
    input: { currentPassword: string; newPassword: string },
    ipAddress?: string,
    userAgent?: string,
    correlationId?: string
  ) {
    if (!input.currentPassword || !input.newPassword) {
      throw AppError.badRequest('Current password and new password are both required.');
    }

    if (input.newPassword.length < 8) {
      throw AppError.badRequest('New password must be at least 8 characters long.', 'PASSWORD_TOO_SHORT');
    }

    if (input.currentPassword === input.newPassword) {
      throw AppError.badRequest('New password cannot be identical to your current password.', 'PASSWORD_IDENTICAL');
    }

    const user = await User.findById(userId);
    if (!user) {
      throw AppError.notFound('User account not found.', 'USER_NOT_FOUND');
    }

    const isMatch = await user.comparePassword(input.currentPassword);
    if (!isMatch) {
      throw AppError.badRequest('Current password is incorrect. Please verify your credentials.', 'INVALID_CURRENT_PASSWORD');
    }

    const salt = await bcrypt.genSalt(env.BCRYPT_SALT_ROUNDS);
    user.passwordHash = await bcrypt.hash(input.newPassword, salt);
    await user.save();

    await auditService.createEntry({
      action: AuditAction.USER_PASSWORD_CHANGED,
      actor: user._id,
      actorRole: user.role,
      resourceType: 'user',
      resourceId: String(user._id),
      metadata: {
        message: 'Account password changed successfully',
      },
      ipAddress,
      userAgent,
      correlationId,
    }).catch(() => {});

    return {
      message: 'Password updated successfully.',
    };
  }
}

export const authService = new AuthService();
