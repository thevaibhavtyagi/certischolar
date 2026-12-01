import type { EmailDispatchStatus, UserRole } from '@certischolar/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import {
  buildPasswordResetEmail,
  buildStaffInviteEmail,
  buildStaffOnboardingEmail,
} from '../templates/email-templates.js';

const BREVO_API_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';
const BREVO_REQUEST_TIMEOUT_MS = 8000;
const RELAY_REQUEST_TIMEOUT_MS = 12000;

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
  expiryMinutes?: number;
}

interface OutboundEmailParams {
  toEmail: string;
  toName?: string;
  subject: string;
  htmlContent: string;
  textContent: string;
  category: 'password_reset' | 'staff_invite' | 'staff_onboarding';
}

/**
 * Reusable server-side transactional email client supporting:
 * 1. Primary HTTPS Relay (Google Apps Script Web App over Port 443) when EMAIL_RELAY_URL + EMAIL_RELAY_SECRET are set
 * 2. Brevo Transactional Email REST API (`https://api.brevo.com/v3/smtp/email`) when BREVO_API_KEY is set
 *
 * Strictly zero SMTP usage; never logs secrets, API keys, or reset tokens.
 */
class EmailService {
  isRelayConfigured(): boolean {
    return Boolean(
      env.EMAIL_RELAY_URL &&
        env.EMAIL_RELAY_URL.startsWith('https://') &&
        env.EMAIL_RELAY_SECRET
    );
  }

  isBrevoConfigured(): boolean {
    return Boolean(env.BREVO_API_KEY && env.BREVO_SENDER_EMAIL);
  }

  isConfigured(): boolean {
    return this.isRelayConfigured() || this.isBrevoConfigured();
  }

  getActiveProvider(): 'google_relay' | 'brevo' | 'disabled' {
    if (this.isRelayConfigured()) return 'google_relay';
    if (this.isBrevoConfigured()) return 'brevo';
    return 'disabled';
  }

  private getNotConfiguredStatus(): EmailDispatchStatus {
    return {
      attempted: false,
      delivered: false,
      provider: 'disabled',
      reason: 'EMAIL_NOT_CONFIGURED',
    };
  }

  private classifyBrevoHttpError(status: number, bodyText: string): string {
    if (status === 403 && /not yet activated|permission_denied|closed/i.test(bodyText)) {
      return 'ACCOUNT_NOT_ACTIVATED';
    }
    if (status === 401 || status === 403) {
      return 'INVALID_CREDENTIALS';
    }
    if (status === 429 || /credit|quota|limit/i.test(bodyText)) {
      return 'QUOTA_EXCEEDED';
    }
    if (status === 400) {
      return 'INVALID_REQUEST';
    }
    return `BREVO_HTTP_${status}`;
  }

  private async dispatchViaGoogleRelay(params: OutboundEmailParams): Promise<EmailDispatchStatus> {
    const relayUrl = env.EMAIL_RELAY_URL;
    const relaySecret = env.EMAIL_RELAY_SECRET;
    if (!relayUrl || !relaySecret) {
      return this.getNotConfiguredStatus();
    }

    const bodyPayload = {
      secret: relaySecret,
      to: params.toEmail,
      senderName: env.BREVO_SENDER_NAME || 'CertiScholar',
      subject: params.subject,
      htmlContent: params.htmlContent,
      textContent: params.textContent,
    };

    try {
      const response = await fetch(relayUrl, {
        method: 'POST',
        redirect: 'follow',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify(bodyPayload),
        signal: AbortSignal.timeout(RELAY_REQUEST_TIMEOUT_MS),
      });

      const contentType = response.headers.get('content-type') || '';
      const rawText = await response.text().catch(() => '');

      if (!response.ok) {
        logger.error('HTTPS mail relay HTTP failure', {
          category: params.category,
          statusCode: response.status,
        });
        return {
          attempted: true,
          delivered: false,
          provider: 'google_relay',
          reason: `RELAY_HTTP_${response.status}`,
        };
      }

      if (!contentType.includes('application/json') && /<html/i.test(rawText)) {
        logger.error('HTTPS mail relay returned HTML login page instead of JSON', {
          category: params.category,
          reason: 'RELAY_ACCESS_MISCONFIGURED',
        });
        return {
          attempted: true,
          delivered: false,
          provider: 'google_relay',
          reason: 'RELAY_ACCESS_MISCONFIGURED',
        };
      }

      let parsed: { ok?: boolean; error?: string; quotaRemaining?: number } = {};
      try {
        parsed = JSON.parse(rawText);
      } catch {
        logger.error('HTTPS mail relay returned malformed JSON', {
          category: params.category,
        });
        return {
          attempted: true,
          delivered: false,
          provider: 'google_relay',
          reason: 'INVALID_RELAY_RESPONSE',
        };
      }

      if (parsed.ok) {
        logger.info('Transactional email delivered via Google Apps Script HTTPS relay', {
          category: params.category,
          recipientDomain: params.toEmail.split('@')[1] || 'unknown',
          quotaRemaining: parsed.quotaRemaining,
        });
        return {
          attempted: true,
          delivered: true,
          provider: 'google_relay',
          messageId:
            parsed.quotaRemaining !== undefined
              ? `relay-quota-${parsed.quotaRemaining}`
              : 'relay-delivered',
        };
      }

      const errCode = parsed.error || 'DELIVERY_FAILED';
      const normalizedReason =
        errCode === 'UNAUTHORIZED'
          ? 'INVALID_CREDENTIALS'
          : /limit|quota|maximum/i.test(errCode)
            ? 'QUOTA_EXCEEDED'
            : 'DELIVERY_FAILED';

      logger.error('HTTPS mail relay rejected message', {
        category: params.category,
        reason: normalizedReason,
      });

      return {
        attempted: true,
        delivered: false,
        provider: 'google_relay',
        reason: normalizedReason,
      };
    } catch (err) {
      const isTimeout =
        err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
      logger.error('HTTPS mail relay network error', {
        category: params.category,
        reason: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
      });
      return {
        attempted: true,
        delivered: false,
        provider: 'google_relay',
        reason: isTimeout ? 'TIMEOUT' : 'DELIVERY_FAILED',
      };
    }
  }

  private async dispatchViaBrevoApi(params: OutboundEmailParams): Promise<EmailDispatchStatus> {
    const apiKey = env.BREVO_API_KEY;
    if (!apiKey || !env.BREVO_SENDER_EMAIL) {
      return this.getNotConfiguredStatus();
    }

    const requestBody = {
      sender: {
        name: env.BREVO_SENDER_NAME,
        email: env.BREVO_SENDER_EMAIL,
      },
      to: [
        {
          email: params.toEmail,
          ...(params.toName?.trim() ? { name: params.toName.trim() } : {}),
        },
      ],
      subject: params.subject,
      htmlContent: params.htmlContent,
      textContent: params.textContent,
      tags: [`certischolar_${params.category}`],
    };

    const maxAttempts = 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const response = await fetch(BREVO_API_ENDPOINT, {
          method: 'POST',
          headers: {
            accept: 'application/json',
            'content-type': 'application/json',
            'api-key': apiKey,
          },
          body: JSON.stringify(requestBody),
          signal: AbortSignal.timeout(BREVO_REQUEST_TIMEOUT_MS),
        });

        if (response.ok) {
          const data = (await response.json().catch(() => ({}))) as { messageId?: string };
          logger.info('Transactional email delivered via Brevo REST API', {
            category: params.category,
            recipientDomain: params.toEmail.split('@')[1] || 'unknown',
            messageId: data.messageId,
          });
          return {
            attempted: true,
            delivered: true,
            provider: 'brevo',
            messageId: data.messageId,
          };
        }

        const errorBody = await response.text().catch(() => '');
        const reason = this.classifyBrevoHttpError(response.status, errorBody);

        if (response.status >= 500 && attempt < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 350));
          continue;
        }

        logger.error('Brevo transactional email rejected', {
          category: params.category,
          statusCode: response.status,
          reason,
        });

        return {
          attempted: true,
          delivered: false,
          provider: 'brevo',
          reason,
        };
      } catch (err) {
        const isTimeout =
          err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
        if (attempt < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 350));
          continue;
        }
        logger.error('Brevo transactional email network error', {
          category: params.category,
          reason: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
        });
        return {
          attempted: true,
          delivered: false,
          provider: 'brevo',
          reason: isTimeout ? 'TIMEOUT' : 'DELIVERY_FAILED',
        };
      }
    }

    return {
      attempted: true,
      delivered: false,
      provider: 'brevo',
      reason: 'DELIVERY_FAILED',
    };
  }

  private async dispatch(params: OutboundEmailParams): Promise<EmailDispatchStatus> {
    if (this.isRelayConfigured()) {
      return this.dispatchViaGoogleRelay(params);
    }
    if (this.isBrevoConfigured()) {
      return this.dispatchViaBrevoApi(params);
    }
    logger.warn('No email provider configured; skipping email dispatch', {
      category: params.category,
      recipientDomain: params.toEmail.split('@')[1] || 'unknown',
    });
    return this.getNotConfiguredStatus();
  }

  async sendPasswordResetEmail(payload: PasswordResetEmailPayload): Promise<EmailDispatchStatus> {
    if (!this.isConfigured()) {
      return this.getNotConfiguredStatus();
    }

    const template = buildPasswordResetEmail({
      recipientName: payload.recipientName,
      resetUrl: payload.resetUrl,
      expiryMinutes: payload.expiryMinutes ?? 15,
    });

    return this.dispatch({
      toEmail: payload.recipientEmail,
      toName: payload.recipientName,
      subject: template.subject,
      htmlContent: template.htmlContent,
      textContent: template.textContent,
      category: 'password_reset',
    });
  }

  async sendStaffInviteEmail(payload: StaffInviteEmailPayload): Promise<EmailDispatchStatus> {
    if (!this.isConfigured()) {
      return this.getNotConfiguredStatus();
    }

    const template = buildStaffInviteEmail({
      recipientName: payload.recipientName,
      recipientEmail: payload.recipientEmail,
      role: payload.role,
      department: payload.department,
      inviteCode: payload.inviteCode,
      activationUrl: payload.activationUrl,
      expiresAt: payload.expiresAt,
    });

    return this.dispatch({
      toEmail: payload.recipientEmail,
      toName: payload.recipientName,
      subject: template.subject,
      htmlContent: template.htmlContent,
      textContent: template.textContent,
      category: 'staff_invite',
    });
  }

  async sendStaffOnboardingEmail(payload: StaffProvisionEmailPayload): Promise<EmailDispatchStatus> {
    if (!this.isConfigured()) {
      return this.getNotConfiguredStatus();
    }

    const template = buildStaffOnboardingEmail({
      recipientName: payload.recipientName,
      recipientEmail: payload.recipientEmail,
      role: payload.role,
      department: payload.department,
      signInUrl: payload.signInUrl,
      onboardingSetupLink: payload.onboardingSetupLink,
    });

    return this.dispatch({
      toEmail: payload.recipientEmail,
      toName: payload.recipientName,
      subject: template.subject,
      htmlContent: template.htmlContent,
      textContent: template.textContent,
      category: 'staff_onboarding',
    });
  }
}

export const emailService = new EmailService();
