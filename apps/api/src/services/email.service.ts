import type { EmailDispatchStatus, UserRole } from '@certischolar/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export interface StaffProvisionEmailPayload {
  recipientEmail: string;
  recipientName: string;
  role: UserRole;
  department: string;
  signInUrl: string;
  onboardingSetupLink?: string;
}

export interface StaffInviteEmailPayload {
  recipientEmail: string;
  recipientName?: string;
  role: UserRole;
  department: string;
  inviteCode: string;
  activationUrl: string;
  expiresAt: Date;
}

export interface PasswordResetEmailPayload {
  recipientEmail: string;
  recipientName?: string;
  resetUrl: string;
  expiresInMinutes: number;
}

/**
 * Transactional email service interface prepared for Brevo / SMTP integration.
 * Runs safely with non-blocking graceful fallback when mail credentials are not yet configured.
 */
class EmailService {
  isConfigured(): boolean {
    if (env.EMAIL_PROVIDER === 'brevo') {
      return Boolean(env.BREVO_API_KEY && env.EMAIL_FROM_ADDRESS);
    }
    if (env.EMAIL_PROVIDER === 'smtp') {
      return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS && env.EMAIL_FROM_ADDRESS);
    }
    return false;
  }

  private disabledStatus(): EmailDispatchStatus {
    return {
      attempted: false,
      delivered: false,
      provider: env.EMAIL_PROVIDER,
      reason: 'EMAIL_NOT_CONFIGURED',
    };
  }

  async sendStaffOnboardingEmail(payload: StaffProvisionEmailPayload): Promise<EmailDispatchStatus> {
    if (!this.isConfigured()) {
      logger.debug('Email provider disabled; skipping onboarding email dispatch', {
        email: payload.recipientEmail,
        role: payload.role,
      });
      return this.disabledStatus();
    }

    // Live Brevo/SMTP provider transport will be wired once Brevo credentials are configured
    return this.disabledStatus();
  }

  async sendStaffInviteEmail(payload: StaffInviteEmailPayload): Promise<EmailDispatchStatus> {
    if (!this.isConfigured()) {
      logger.debug('Email provider disabled; skipping staff invitation email dispatch', {
        email: payload.recipientEmail,
        role: payload.role,
      });
      return this.disabledStatus();
    }

    return this.disabledStatus();
  }

  async sendPasswordResetEmail(payload: PasswordResetEmailPayload): Promise<EmailDispatchStatus> {
    if (!this.isConfigured()) {
      logger.debug('Email provider disabled; skipping password reset email dispatch', {
        email: payload.recipientEmail,
      });
      return this.disabledStatus();
    }

    return this.disabledStatus();
  }
}

export const emailService = new EmailService();
