import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { AuditAction, UserRole } from '@certischolar/shared';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { User } from '../models/user.model.js';
import { RefreshToken } from '../models/refresh-token.model.js';
import { auditService } from '../services/audit.service.js';
import { authService } from '../services/auth.service.js';
import { emailService } from '../services/email.service.js';
import {
  buildPasswordResetEmail,
  buildStaffInviteEmail,
  buildStaffOnboardingEmail,
} from '../templates/email-templates.js';

describe('Phase 2: Brevo Transactional Email REST API & OWASP Password Reset', () => {
  const userId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439055');
  const origApiKey = env.BREVO_API_KEY;
  const origRelayUrl = env.EMAIL_RELAY_URL;
  const origRelaySecret = env.EMAIL_RELAY_SECRET;
  const origFrontendUrl = env.FRONTEND_URL;

  beforeEach(() => {
    vi.restoreAllMocks();
    (env as { BREVO_API_KEY?: string }).BREVO_API_KEY = 'xkeysib-test-secret-do-not-log';
    (env as { EMAIL_RELAY_URL?: string }).EMAIL_RELAY_URL = undefined;
    (env as { EMAIL_RELAY_SECRET?: string }).EMAIL_RELAY_SECRET = undefined;
    (env as { FRONTEND_URL?: string }).FRONTEND_URL = 'https://certischolar-lac.vercel.app';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    (env as { BREVO_API_KEY?: string }).BREVO_API_KEY = origApiKey;
    (env as { EMAIL_RELAY_URL?: string }).EMAIL_RELAY_URL = origRelayUrl;
    (env as { EMAIL_RELAY_SECRET?: string }).EMAIL_RELAY_SECRET = origRelaySecret;
    (env as { FRONTEND_URL?: string }).FRONTEND_URL = origFrontendUrl;
  });

  describe('1. Branded Email Templates (Charcoal, Warm Orange, White)', () => {
    it('renders responsive CertiScholar password reset email with 15-min expiry and escapes XSS input', () => {
      const resetUrl = 'https://certischolar-lac.vercel.app/reset-password?token=abc123xyz';
      const tpl = buildPasswordResetEmail({
        recipientName: '<script>alert(1)</script>',
        resetUrl,
        expiryMinutes: 15,
      });

      expect(tpl.subject).toBe('Reset your CertiScholar password');
      expect(tpl.htmlContent).toContain('#18181b');
      expect(tpl.htmlContent).toContain('#e27335');
      expect(tpl.htmlContent).toContain('CertiScholar');
      expect(tpl.htmlContent).toContain('Reset Password');
      expect(tpl.htmlContent).toContain('15 minutes');
      expect(tpl.htmlContent).toContain(resetUrl);
      expect(tpl.htmlContent).not.toContain('<script>alert(1)</script>');
      expect(tpl.htmlContent).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
      expect(tpl.textContent).toContain(resetUrl);
      expect(tpl.textContent).toContain('15 minutes');
    });

    it('renders staff invitation and direct onboarding templates cleanly', () => {
      const invite = buildStaffInviteEmail({
        recipientName: 'Kavita Rao',
        recipientEmail: 'kavita@board.gov.in',
        role: UserRole.VERIFICATION_OFFICER,
        department: 'CBSE Verification Desk',
        inviteCode: 'INV-VO-ABCD-EFGH-JKLM',
        activationUrl: 'https://certischolar-lac.vercel.app/register?invite=INV-VO-ABCD-EFGH-JKLM',
        expiresAt: new Date('2026-12-10T00:00:00Z'),
      });
      expect(invite.htmlContent).toContain('INV-VO-ABCD-EFGH-JKLM');
      expect(invite.htmlContent).toContain('CBSE Verification Desk');

      const onboarding = buildStaffOnboardingEmail({
        recipientName: 'Arjun Mehta',
        recipientEmail: 'arjun@board.gov.in',
        role: UserRole.SCHOLARSHIP_OFFICER,
        department: 'State Scholarship Board',
        signInUrl: 'https://certischolar-lac.vercel.app/login',
        onboardingSetupLink: 'https://certischolar-lac.vercel.app/reset-password?token=setup123&onboarding=1',
      });
      expect(onboarding.htmlContent).toContain('Set Permanent Password');
      expect(onboarding.htmlContent).toContain('Scholarship Officer');
    });
  });

  describe('2. Brevo REST API Transport & Graceful Error Handling', () => {
    it('sends POST JSON to https://api.brevo.com/v3/smtp/email with api-key header and verified sender', async () => {
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ messageId: '<brevo-msg-001>' }), { status: 201 })
      );
      vi.stubGlobal('fetch', fetchMock);
      const infoSpy = vi.spyOn(logger, 'info');

      const status = await emailService.sendPasswordResetEmail({
        recipientEmail: 'student@example.edu',
        recipientName: 'Aarav Sharma',
        resetUrl: 'https://certischolar-lac.vercel.app/reset-password?token=secret-tok',
        expiryMinutes: 15,
      });

      expect(status).toEqual({
        attempted: true,
        delivered: true,
        provider: 'brevo',
        messageId: '<brevo-msg-001>',
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0]!;
      expect(url).toBe('https://api.brevo.com/v3/smtp/email');
      expect(init.method).toBe('POST');
      expect(init.headers['api-key']).toBe('xkeysib-test-secret-do-not-log');
      const sentBody = JSON.parse(init.body);
      expect(sentBody.sender).toEqual({
        name: env.BREVO_SENDER_NAME,
        email: env.BREVO_SENDER_EMAIL,
      });
      expect(sentBody.to).toEqual([{ email: 'student@example.edu', name: 'Aarav Sharma' }]);

      // Ensure logs never include API key or raw reset token
      const loggedStr = JSON.stringify(infoSpy.mock.calls);
      expect(loggedStr).not.toContain('xkeysib-test-secret-do-not-log');
      expect(loggedStr).not.toContain('secret-tok');
    });

    it('handles Brevo 401 invalid credentials & 429 quota exceeded without leaking API key', async () => {
      const errSpy = vi.spyOn(logger, 'error');
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValueOnce(new Response('Unauthorized key', { status: 401 }))
      );

      const badCreds = await emailService.sendPasswordResetEmail({
        recipientEmail: 'a@example.com',
        resetUrl: 'https://certischolar-lac.vercel.app/reset-password?token=tok1',
      });
      expect(badCreds).toEqual({
        attempted: true,
        delivered: false,
        provider: 'brevo',
        reason: 'INVALID_CREDENTIALS',
      });

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValueOnce(new Response('Quota limit reached', { status: 429 }))
      );
      const quotaErr = await emailService.sendPasswordResetEmail({
        recipientEmail: 'a@example.com',
        resetUrl: 'https://certischolar-lac.vercel.app/reset-password?token=tok2',
      });
      expect(quotaErr).toEqual({
        attempted: true,
        delivered: false,
        provider: 'brevo',
        reason: 'QUOTA_EXCEEDED',
      });

      const loggedStr = JSON.stringify(errSpy.mock.calls);
      expect(loggedStr).not.toContain('xkeysib-test-secret-do-not-log');
      expect(loggedStr).not.toContain('tok1');
      expect(loggedStr).not.toContain('tok2');
    });

    it('retries once cleanly on transient Brevo 502 error', async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(new Response('Bad Gateway', { status: 502 }))
        .mockResolvedValueOnce(new Response(JSON.stringify({ messageId: '<retry-ok>' }), { status: 201 }));
      vi.stubGlobal('fetch', fetchMock);

      const status = await emailService.sendPasswordResetEmail({
        recipientEmail: 'retry@example.edu',
        resetUrl: 'https://certischolar-lac.vercel.app/reset-password?token=tok3',
      });

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(status.delivered).toBe(true);
    });

    it('classifies Brevo 403 unactivated sending cleanly without misleading credential errors', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              message: 'Unable to send email. Your SMTP account is not yet activated.',
              code: 'permission_denied',
            }),
            { status: 403 }
          )
        )
      );

      const status = await emailService.sendPasswordResetEmail({
        recipientEmail: 'a@example.com',
        resetUrl: 'https://certischolar-lac.vercel.app/reset-password?token=tok403',
      });
      expect(status).toEqual({
        attempted: true,
        delivered: false,
        provider: 'brevo',
        reason: 'ACCOUNT_NOT_ACTIVATED',
      });
    });

    it('prefers Google Apps Script HTTPS relay over Brevo when configured and handles success & misconfig cleanly', async () => {
      (env as { EMAIL_RELAY_URL?: string }).EMAIL_RELAY_URL = 'https://script.google.com/macros/s/test-deploy/exec';
      (env as { EMAIL_RELAY_SECRET?: string }).EMAIL_RELAY_SECRET = 'super-relay-secret-999';

      const infoSpy = vi.spyOn(logger, 'info');
      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, quotaRemaining: 98 }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      );
      vi.stubGlobal('fetch', fetchMock);

      const okStatus = await emailService.sendPasswordResetEmail({
        recipientEmail: 'student@example.edu',
        recipientName: 'Aarav Sharma',
        resetUrl: 'https://certischolar-lac.vercel.app/reset-password?token=relay-tok-123',
      });

      expect(okStatus).toEqual({
        attempted: true,
        delivered: true,
        provider: 'google_relay',
        messageId: 'relay-quota-98',
      });
      const [calledUrl, reqInit] = fetchMock.mock.calls[0]!;
      expect(calledUrl).toBe('https://script.google.com/macros/s/test-deploy/exec');
      const sentPayload = JSON.parse(reqInit.body);
      expect(sentPayload.secret).toBe('super-relay-secret-999');
      expect(sentPayload.to).toBe('student@example.edu');
      expect(sentPayload.htmlContent).toContain('Reset Password');

      // Logs must never leak relay secret or reset token
      const loggedStr = JSON.stringify(infoSpy.mock.calls);
      expect(loggedStr).not.toContain('super-relay-secret-999');
      expect(loggedStr).not.toContain('relay-tok-123');

      // HTML redirect page (when access isn't set to Anyone) handled cleanly
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValueOnce(
          new Response('<html><title>Sign in - Google Accounts</title></html>', {
            status: 200,
            headers: { 'content-type': 'text/html' },
          })
        )
      );
      const htmlErr = await emailService.sendPasswordResetEmail({
        recipientEmail: 'student@example.edu',
        resetUrl: 'https://certischolar-lac.vercel.app/reset-password?token=relay-tok-456',
      });
      expect(htmlErr).toEqual({
        attempted: true,
        delivered: false,
        provider: 'google_relay',
        reason: 'RELAY_ACCESS_MISCONFIGURED',
      });

      // Unauthorized secret handled cleanly
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValueOnce(
          new Response(JSON.stringify({ ok: false, error: 'UNAUTHORIZED' }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          })
        )
      );
      const unauthErr = await emailService.sendPasswordResetEmail({
        recipientEmail: 'student@example.edu',
        resetUrl: 'https://certischolar-lac.vercel.app/reset-password?token=relay-tok-789',
      });
      expect(unauthErr).toEqual({
        attempted: true,
        delivered: false,
        provider: 'google_relay',
        reason: 'INVALID_CREDENTIALS',
      });
    });
  });

  describe('3. OWASP Password Reset Flow (Hashing, 15m Expiry, Enumeration, Session Invalidation)', () => {
    it('prevents user enumeration by returning uniform 200 response for missing/inactive accounts without emailing', async () => {
      const sendSpy = vi.spyOn(emailService, 'sendPasswordResetEmail');
      vi.spyOn(User, 'findOne')
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ _id: userId, isActive: false } as any);

      const missingRes = await authService.forgotPassword('nobody@example.com');
      const inactiveRes = await authService.forgotPassword('suspended@example.com');

      expect(sendSpy).not.toHaveBeenCalled();
      expect(missingRes.resetToken).toBeUndefined();
      expect(inactiveRes.resetToken).toBeUndefined();
      expect(missingRes.message).toBe(inactiveRes.message);
    });

    it('hashes reset token with SHA-256, sets 15-min expiration, sends Brevo email, and hides raw token when configured', async () => {
      const saveSpy = vi.fn().mockResolvedValue(undefined);
      const mockUser: any = {
        _id: userId,
        email: 'aarav@example.edu',
        firstName: 'Aarav',
        lastName: 'Sharma',
        isActive: true,
        save: saveSpy,
      };
      vi.spyOn(User, 'findOne').mockResolvedValue(mockUser);

      let capturedResetUrl = '';
      vi.spyOn(emailService, 'sendPasswordResetEmail').mockImplementation(async (payload) => {
        capturedResetUrl = payload.resetUrl;
        return { attempted: true, delivered: true, provider: 'brevo', messageId: '<id>' };
      });

      const beforeMs = Date.now();
      const res = await authService.forgotPassword('aarav@example.edu');

      expect(saveSpy).toHaveBeenCalledTimes(1);
      expect(res.resetToken).toBeUndefined();
      expect((res as { emailSent?: boolean }).emailSent).toBeUndefined();
      expect(capturedResetUrl.startsWith('https://certischolar-lac.vercel.app/reset-password?token=')).toBe(
        true
      );

      // Extract raw token from emailed URL and prove DB only stored its SHA-256 hash
      const rawToken = decodeURIComponent(capturedResetUrl.split('?token=')[1]!);
      expect(mockUser.resetPasswordToken).not.toBe(rawToken);
      const expectedHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      expect(mockUser.resetPasswordToken).toBe(expectedHash);

      const expiryDiffMs = mockUser.resetPasswordExpires.getTime() - beforeMs;
      expect(expiryDiffMs).toBeGreaterThanOrEqual(14 * 60 * 1000);
      expect(expiryDiffMs).toBeLessThanOrEqual(16 * 60 * 1000);
    });

    it('verifies token cleanly, rejects weak passwords, invalidates sessions, and logs audit entry on reset', async () => {
      const rawToken = 'valid-token-example-xyz';
      const hashed = crypto.createHash('sha256').update(rawToken).digest('hex');
      const saveSpy = vi.fn().mockResolvedValue(undefined);
      const mockUser: any = {
        _id: userId,
        email: 'aarav@example.edu',
        role: UserRole.STUDENT,
        isActive: true,
        mustChangePassword: true,
        passwordHash: 'old-bcrypt-hash',
        resetPasswordToken: hashed,
        resetPasswordExpires: new Date(Date.now() + 10 * 60 * 1000),
        save: saveSpy,
      };

      vi.spyOn(User, 'findOne').mockReturnValue({
        select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue({ _id: userId }) }),
      } as any);
      const verifyOk = await authService.verifyResetToken(rawToken);
      expect(verifyOk).toEqual({ valid: true });

      // Weak password rejected
      await expect(authService.resetPassword(rawToken, 'weakpass')).rejects.toThrow(
        /uppercase letters, lowercase letters, and at least one number/i
      );

      vi.spyOn(User, 'findOne').mockResolvedValue(mockUser);
      const revokeSpy = vi.spyOn(RefreshToken, 'updateMany').mockResolvedValue({ modifiedCount: 3 } as any);
      const auditSpy = vi.spyOn(auditService, 'createEntry').mockResolvedValue();

      const resetRes = await authService.resetPassword(rawToken, 'StrongReset#2026');
      expect(resetRes.message).toMatch(/successfully updated/i);
      expect(saveSpy).toHaveBeenCalledTimes(1);
      expect(mockUser.resetPasswordToken).toBeUndefined();
      expect(mockUser.resetPasswordExpires).toBeUndefined();
      expect(mockUser.mustChangePassword).toBe(false);
      expect(mockUser.passwordHash).not.toBe('old-bcrypt-hash');
      expect(revokeSpy).toHaveBeenCalledWith({ userId }, { isRevoked: true });
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AuditAction.USER_PASSWORD_CHANGED,
          resourceType: 'user',
        })
      );
      expect(JSON.stringify(auditSpy.mock.calls)).not.toContain(rawToken);
      expect(JSON.stringify(auditSpy.mock.calls)).not.toContain('StrongReset#2026');
    });

    it('exposes /auth/verify-reset-token and uniform /auth/forgot-password over HTTP', async () => {
      const app = createApp();
      vi.spyOn(User, 'findOne').mockResolvedValue(null);

      const forgotRes = await request(app)
        .post('/api/v1/auth/forgot-password')
        .send({ email: 'nonexistent@example.edu' });
      expect(forgotRes.status).toBe(200);
      expect(forgotRes.body.data.resetToken).toBeUndefined();

      vi.spyOn(User, 'findOne').mockReturnValue({
        select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(null) }),
      } as any);
      const verifyRes = await request(app)
        .post('/api/v1/auth/verify-reset-token')
        .send({ token: 'invalid-tok' });
      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.data).toEqual({ valid: false });
    });
  });
});
