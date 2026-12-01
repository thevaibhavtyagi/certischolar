import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import {
  AuditAction,
  NotificationPriority,
  NotificationType,
  UserRole,
  type AdminCreateStaffInput,
  type ProvisionStaffResponse,
  type QueryStaffDirectoryInput,
  type ResetStaffCredentialsInput,
  type ResetStaffCredentialsResponse,
  type StaffListResponse,
  type StaffMemberSummary,
  type UpdateStaffRoleInput,
  type UpdateStaffStatusInput,
} from '@certischolar/shared';
import { User, type UserDocument } from '../models/user.model.js';
import { Invitation } from '../models/invitation.model.js';
import { RefreshToken } from '../models/refresh-token.model.js';
import { auditService } from './audit.service.js';
import { notificationService } from './notification.service.js';
import { emailService } from './email.service.js';
import { generateStrongPassword } from '../utils/password-generator.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';

export interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
  correlationId?: string;
}

const ONBOARDING_SETUP_TTL_HOURS = 72;

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function serializeStaffMember(user: UserDocument): StaffMemberSummary {
  return {
    id: String(user._id),
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    department: user.department,
    institution: user.institution,
    phone: user.phone,
    isActive: user.isActive,
    mustChangePassword: Boolean(user.mustChangePassword),
    invitedBy: user.invitedBy ? String(user.invitedBy) : undefined,
    lastLogin: user.lastLogin?.toISOString(),
    passwordChangedAt: user.passwordChangedAt?.toISOString(),
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

function createOnboardingTokenPair(): { rawToken: string; hashedToken: string; expiresAt: Date } {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + ONBOARDING_SETUP_TTL_HOURS * 60 * 60 * 1000);
  return { rawToken, hashedToken, expiresAt };
}

function validateValidTargetId(targetUserId: string): void {
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    throw AppError.badRequest('Invalid staff member identifier.', 'INVALID_USER_ID');
  }
}

export class StaffManagementService {
  private async ensureAnotherActiveAdminExists(excludeUserId: mongoose.Types.ObjectId): Promise<void> {
    const remainingAdmins = await User.countDocuments({
      role: UserRole.ADMIN,
      isActive: true,
      _id: { $ne: excludeUserId },
    });

    if (remainingAdmins === 0) {
      throw AppError.conflict(
        'Cannot suspend or demote the last active system administrator.',
        'LAST_ADMIN_PROTECTED'
      );
    }
  }

  private async getTargetStaffUser(targetUserId: string): Promise<UserDocument> {
    validateValidTargetId(targetUserId);
    const target = await User.findById(targetUserId);
    if (!target) {
      throw AppError.notFound('Staff account not found.', 'USER_NOT_FOUND');
    }
    if (target.role === UserRole.STUDENT) {
      throw AppError.badRequest(
        'Student applicant accounts cannot be modified via institutional staff governance endpoints.',
        'NOT_STAFF_MEMBER'
      );
    }
    return target;
  }

  async listStaffDirectory(query: QueryStaffDirectoryInput = {}): Promise<StaffListResponse> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 25));
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {
      role: { $in: [UserRole.VERIFICATION_OFFICER, UserRole.SCHOLARSHIP_OFFICER, UserRole.ADMIN] },
    };

    if (query.role && query.role !== 'all') {
      filter.role = query.role;
    }

    if (query.status === 'active') {
      filter.isActive = true;
    } else if (query.status === 'suspended') {
      filter.isActive = false;
    } else if (query.status === 'pending_password') {
      filter.mustChangePassword = true;
    }

    if (query.search && query.search.trim()) {
      const pattern = new RegExp(escapeRegex(query.search.trim()), 'i');
      filter.$or = [
        { firstName: pattern },
        { lastName: pattern },
        { email: pattern },
        { department: pattern },
      ];
    }

    const now = new Date();
    const [
      staffDocs,
      total,
      allStaffDocs,
      activeInvitations,
    ] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
      User.find({
        role: { $in: [UserRole.VERIFICATION_OFFICER, UserRole.SCHOLARSHIP_OFFICER, UserRole.ADMIN] },
      })
        .select('role isActive mustChangePassword')
        .lean(),
      Invitation.countDocuments({
        revokedAt: { $exists: false },
        expiresAt: { $gt: now },
        $expr: { $lt: ['$useCount', '$maxUses'] },
      }),
    ]);

    const summary = {
      totalStaff: allStaffDocs.length,
      activeStaff: allStaffDocs.filter((u) => u.isActive).length,
      suspendedStaff: allStaffDocs.filter((u) => !u.isActive).length,
      pendingPasswordChange: allStaffDocs.filter((u) => Boolean(u.mustChangePassword)).length,
      verificationOfficers: allStaffDocs.filter((u) => u.role === UserRole.VERIFICATION_OFFICER).length,
      scholarshipOfficers: allStaffDocs.filter((u) => u.role === UserRole.SCHOLARSHIP_OFFICER).length,
      admins: allStaffDocs.filter((u) => u.role === UserRole.ADMIN).length,
      activeInvitations,
    };

    return {
      staff: staffDocs.map(serializeStaffMember),
      summary,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async provisionStaffAccount(
    adminUser: { id: string; email: string; role: string },
    input: AdminCreateStaffInput,
    meta: RequestMeta = {}
  ): Promise<ProvisionStaffResponse> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      throw AppError.conflict(
        'An account with this email address already exists.',
        'EMAIL_ALREADY_EXISTS'
      );
    }

    const suppliedPassword =
      typeof input.password === 'string' && input.password.trim().length > 0
        ? input.password
        : undefined;
    const temporaryPassword: string =
      suppliedPassword || generateStrongPassword(20);

    const salt = await bcrypt.genSalt(env.BCRYPT_SALT_ROUNDS);
    const passwordHash = await bcrypt.hash(temporaryPassword, salt);

    const { rawToken, hashedToken, expiresAt } = createOnboardingTokenPair();
    const requirePasswordChange = input.requirePasswordChange ?? true;

    const user = new User({
      email: normalizedEmail,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      role: input.role,
      department: input.department.trim(),
      institution: input.institution?.trim() || undefined,
      passwordHash,
      isActive: true,
      mustChangePassword: requirePasswordChange,
      invitedBy: new mongoose.Types.ObjectId(adminUser.id),
      resetPasswordToken: hashedToken,
      resetPasswordExpires: expiresAt,
    });

    await user.save();

    const frontendBase = (env.FRONTEND_URL || env.WEB_URL).replace(/\/+$/, '');
    const onboardingSetupLink = `${frontendBase}/reset-password?token=${rawToken}&onboarding=1`;
    const signInUrl = `${frontendBase}/login`;

    const emailDispatch = input.sendOnboardingEmail
      ? await emailService.sendStaffOnboardingEmail({
          recipientEmail: user.email,
          recipientName: `${user.firstName} ${user.lastName}`.trim(),
          role: user.role,
          department: user.department || '',
          signInUrl,
          onboardingSetupLink,
        })
      : {
          attempted: false,
          delivered: false,
          provider: emailService.getActiveProvider(),
          reason: 'SKIPPED_BY_ADMIN',
        };

    await notificationService.createNotification({
      recipientId: user._id,
      actorId: adminUser.id,
      type: NotificationType.SYSTEM_ALERT,
      title: 'Welcome to CertiScholar Governance',
      message: requirePasswordChange
        ? `Your ${user.role.replace('_', ' ')} workspace has been provisioned for ${user.department}. Please update your temporary password on first sign-in.`
        : `Your ${user.role.replace('_', ' ')} workspace has been provisioned for ${user.department}.`,
      link: requirePasswordChange ? '/profile' : '/dashboard',
      priority: NotificationPriority.HIGH,
      metadata: { provisionedBy: adminUser.email, role: user.role },
    });

    await auditService.createEntry({
      action: AuditAction.STAFF_USER_PROVISIONED,
      actor: adminUser.id,
      actorRole: adminUser.role,
      resourceType: 'user',
      resourceId: String(user._id),
      metadata: {
        email: user.email,
        role: user.role,
        department: user.department,
        mustChangePassword: requirePasswordChange,
        provisionedByEmail: adminUser.email,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    });

    return {
      user: serializeStaffMember(user),
      temporaryPassword,
      onboardingSetupLink,
      onboardingExpiresAt: expiresAt.toISOString(),
      emailDispatch,
    };
  }

  async updateStaffStatus(
    adminUser: { id: string; email: string; role: string },
    targetUserId: string,
    input: UpdateStaffStatusInput,
    meta: RequestMeta = {}
  ): Promise<StaffMemberSummary> {
    const target = await this.getTargetStaffUser(targetUserId);

    if (String(target._id) === adminUser.id) {
      throw AppError.forbidden(
        'Administrators cannot suspend or deactivate their own active account.',
        'SELF_ACTION_FORBIDDEN'
      );
    }

    if (!input.isActive && target.role === UserRole.ADMIN && target.isActive) {
      await this.ensureAnotherActiveAdminExists(target._id);
    }

    const previousState = target.isActive;
    target.isActive = input.isActive;
    target.statusUpdatedAt = new Date();
    target.statusUpdatedBy = new mongoose.Types.ObjectId(adminUser.id);
    await target.save();

    if (!input.isActive) {
      await RefreshToken.updateMany(
        { userId: target._id, isRevoked: false },
        { isRevoked: true }
      );
    }

    await auditService.createEntry({
      action: AuditAction.STAFF_USER_STATUS_CHANGED,
      actor: adminUser.id,
      actorRole: adminUser.role,
      resourceType: 'user',
      resourceId: String(target._id),
      metadata: {
        email: target.email,
        previousIsActive: previousState,
        newIsActive: input.isActive,
        reason: input.reason,
        updatedByEmail: adminUser.email,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    });

    return serializeStaffMember(target);
  }

  async updateStaffRole(
    adminUser: { id: string; email: string; role: string },
    targetUserId: string,
    input: UpdateStaffRoleInput,
    meta: RequestMeta = {}
  ): Promise<StaffMemberSummary> {
    const target = await this.getTargetStaffUser(targetUserId);

    if (String(target._id) === adminUser.id && input.role !== target.role) {
      throw AppError.forbidden(
        'Administrators cannot alter their own governance role.',
        'SELF_ACTION_FORBIDDEN'
      );
    }

    if (target.role === UserRole.ADMIN && input.role !== UserRole.ADMIN && target.isActive) {
      await this.ensureAnotherActiveAdminExists(target._id);
    }

    const previousRole = target.role;
    const previousDepartment = target.department;

    target.role = input.role;
    if (input.department !== undefined) {
      target.department = input.department.trim();
    }
    await target.save();

    if (previousRole !== input.role) {
      await notificationService.createNotification({
        recipientId: target._id,
        actorId: adminUser.id,
        type: NotificationType.SYSTEM_ALERT,
        title: 'Institutional Role Updated',
        message: `Your platform role has been updated from ${previousRole.replace('_', ' ')} to ${input.role.replace('_', ' ')}.`,
        link: '/dashboard',
        priority: NotificationPriority.HIGH,
      });
    }

    await auditService.createEntry({
      action: AuditAction.STAFF_USER_ROLE_UPDATED,
      actor: adminUser.id,
      actorRole: adminUser.role,
      resourceType: 'user',
      resourceId: String(target._id),
      metadata: {
        email: target.email,
        previousRole,
        newRole: input.role,
        previousDepartment,
        newDepartment: target.department,
        updatedByEmail: adminUser.email,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    });

    return serializeStaffMember(target);
  }

  async resetStaffCredentials(
    adminUser: { id: string; email: string; role: string },
    targetUserId: string,
    input: ResetStaffCredentialsInput = {},
    meta: RequestMeta = {}
  ): Promise<ResetStaffCredentialsResponse> {
    const target = await this.getTargetStaffUser(targetUserId);

    if (String(target._id) === adminUser.id) {
      throw AppError.badRequest(
        'Please update your own password from Profile & Security settings.',
        'USE_PROFILE_PASSWORD_CHANGE'
      );
    }

    const suppliedPassword =
      typeof input.customPassword === 'string' && input.customPassword.trim().length > 0
        ? input.customPassword
        : undefined;
    const temporaryPassword: string = suppliedPassword || generateStrongPassword(20);
    const salt = await bcrypt.genSalt(env.BCRYPT_SALT_ROUNDS);
    const { rawToken, hashedToken, expiresAt } = createOnboardingTokenPair();
    const requirePasswordChange = input.requirePasswordChange ?? true;

    target.passwordHash = await bcrypt.hash(temporaryPassword, salt);
    target.mustChangePassword = requirePasswordChange;
    target.resetPasswordToken = hashedToken;
    target.resetPasswordExpires = expiresAt;
    await target.save();

    // Terminate all existing refresh sessions immediately
    await RefreshToken.updateMany(
      { userId: target._id, isRevoked: false },
      { isRevoked: true }
    );

    const frontendBase = (env.FRONTEND_URL || env.WEB_URL).replace(/\/+$/, '');
    const onboardingSetupLink = `${frontendBase}/reset-password?token=${rawToken}&onboarding=1`;
    const emailDispatch = input.sendResetEmail
      ? await emailService.sendPasswordResetEmail({
          recipientEmail: target.email,
          recipientName: `${target.firstName} ${target.lastName}`.trim(),
          resetUrl: onboardingSetupLink,
          expiryMinutes: ONBOARDING_SETUP_TTL_HOURS * 60,
        })
      : {
          attempted: false,
          delivered: false,
          provider: emailService.getActiveProvider(),
          reason: 'SKIPPED_BY_ADMIN',
        };

    await auditService.createEntry({
      action: AuditAction.STAFF_PASSWORD_RESET_ISSUED,
      actor: adminUser.id,
      actorRole: adminUser.role,
      resourceType: 'user',
      resourceId: String(target._id),
      metadata: {
        email: target.email,
        mustChangePassword: requirePasswordChange,
        issuedByEmail: adminUser.email,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    });

    return {
      userId: String(target._id),
      email: target.email,
      temporaryPassword,
      onboardingSetupLink,
      onboardingExpiresAt: expiresAt.toISOString(),
      emailDispatch,
    };
  }
}

export const staffManagementService = new StaffManagementService();
