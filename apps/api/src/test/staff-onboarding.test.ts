import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { AuditAction, UserRole } from '@certischolar/shared';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { User } from '../models/user.model.js';
import { Invitation } from '../models/invitation.model.js';
import { RefreshToken } from '../models/refresh-token.model.js';
import { auditService } from '../services/audit.service.js';
import { notificationService } from '../services/notification.service.js';
import { authService } from '../services/auth.service.js';
import { emailService } from '../services/email.service.js';
import { staffManagementService } from '../services/staff-management.service.js';
import { generateInviteCode, generateStrongPassword } from '../utils/password-generator.js';

describe('Phase 1: Staff Onboarding, Provisioning & Security Hardening', () => {
  const adminId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439001');
  const officerId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439002');
  const studentId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439003');
  const inviteId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439004');

  const signToken = (id: mongoose.Types.ObjectId, role: UserRole, email: string) =>
    jwt.sign({ userId: String(id), role, email }, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. CSPRNG Password & Invite Code Generation', () => {
    it('generates strong unambiguous passwords containing all required character classes', () => {
      const seen = new Set<string>();
      for (let i = 0; i < 150; i += 1) {
        const pw = generateStrongPassword(20);
        expect(pw).toHaveLength(20);
        expect(/[A-Z]/.test(pw)).toBe(true);
        expect(/[a-z]/.test(pw)).toBe(true);
        expect(/[2-9]/.test(pw)).toBe(true);
        expect(/[!@#$%^&*\-_=+?]/.test(pw)).toBe(true);
        expect(/[IOlo01]/.test(pw)).toBe(false);
        seen.add(pw);
      }
      expect(seen.size).toBe(150);
    });

    it('generates unique 60-bit non-ambiguous institutional invite codes', () => {
      const seen = new Set<string>();
      for (let i = 0; i < 150; i += 1) {
        const code = generateInviteCode(
          i % 2 === 0 ? UserRole.VERIFICATION_OFFICER : UserRole.SCHOLARSHIP_OFFICER
        );
        expect(code).toMatch(/^INV-(VO|SO)-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
        seen.add(code);
      }
      expect(seen.size).toBe(150);
    });
  });

  describe('2. Direct Officer Account Provisioning (StaffManagementService)', () => {
    it('provisions an officer with auto-generated password, hash, setup token, notification & audit log', async () => {
      vi.spyOn(User, 'findOne').mockResolvedValue(null);
      const saveSpy = vi.spyOn(User.prototype, 'save').mockImplementation(async function (this: any) {
        this.createdAt = this.createdAt || new Date();
        this.updatedAt = this.updatedAt || new Date();
        return this;
      });
      const notifSpy = vi.spyOn(notificationService, 'createNotification').mockResolvedValue({} as any);
      const auditSpy = vi.spyOn(auditService, 'createEntry').mockResolvedValue();

      const res = await staffManagementService.provisionStaffAccount(
        { id: String(adminId), email: 'admin@certischolar.com', role: UserRole.ADMIN },
        {
          firstName: 'Meera',
          lastName: 'Nair',
          email: 'MEERA.NAIR@INSTITUTE.EDU',
          role: UserRole.VERIFICATION_OFFICER,
          department: 'CBSE Verification Desk',
          autoGeneratePassword: true,
          requirePasswordChange: true,
          sendOnboardingEmail: false,
        }
      );

      expect(saveSpy).toHaveBeenCalledTimes(1);
      expect(res.user.email).toBe('meera.nair@institute.edu');
      expect(res.user.role).toBe(UserRole.VERIFICATION_OFFICER);
      expect(res.user.department).toBe('CBSE Verification Desk');
      expect(res.user.mustChangePassword).toBe(true);
      expect(res.user.isActive).toBe(true);
      expect(res.temporaryPassword).toHaveLength(20);
      expect(res.onboardingSetupLink).toContain('/reset-password?token=');
      expect(res.emailDispatch).toEqual({
        attempted: false,
        delivered: false,
        provider: emailService.getActiveProvider(),
        reason: 'SKIPPED_BY_ADMIN',
      });
      expect(notifSpy).toHaveBeenCalledTimes(1);
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AuditAction.STAFF_USER_PROVISIONED,
          resourceType: 'user',
        })
      );
      // Ensure raw temporary password never enters audit metadata
      const auditPayload = JSON.stringify(auditSpy.mock.calls[0]![0]);
      expect(auditPayload).not.toContain(res.temporaryPassword);
    });

    it('rejects duplicate email provisioning with 409 CONFLICT', async () => {
      vi.spyOn(User, 'findOne').mockResolvedValue({ _id: officerId } as any);

      await expect(
        staffManagementService.provisionStaffAccount(
          { id: String(adminId), email: 'admin@certischolar.com', role: UserRole.ADMIN },
          {
            firstName: 'Dup',
            lastName: 'User',
            email: 'existing@certischolar.com',
            role: UserRole.VERIFICATION_OFFICER,
            department: 'Verification Cell',
            autoGeneratePassword: true,
            requirePasswordChange: true,
            sendOnboardingEmail: false,
          }
        )
      ).rejects.toThrow(/already exists/i);
    });
  });

  describe('3. Staff Lifecycle Safeguards & Credential Rotation', () => {
    it('prevents self-suspension and protects the last active administrator', async () => {
      const selfAdmin = {
        _id: adminId,
        email: 'admin@certischolar.com',
        role: UserRole.ADMIN,
        isActive: true,
      };
      vi.spyOn(User, 'findById').mockResolvedValueOnce(selfAdmin as any);

      await expect(
        staffManagementService.updateStaffStatus(
          { id: String(adminId), email: 'admin@certischolar.com', role: UserRole.ADMIN },
          String(adminId),
          { isActive: false }
        )
      ).rejects.toThrow(/cannot suspend or deactivate their own/i);

      const secondAdminId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439099');
      vi.spyOn(User, 'findById').mockResolvedValueOnce({
        _id: secondAdminId,
        email: 'onlyadmin@certischolar.com',
        role: UserRole.ADMIN,
        isActive: true,
      } as any);
      vi.spyOn(User, 'countDocuments').mockResolvedValueOnce(0);

      await expect(
        staffManagementService.updateStaffStatus(
          { id: String(adminId), email: 'admin@certischolar.com', role: UserRole.ADMIN },
          String(secondAdminId),
          { isActive: false }
        )
      ).rejects.toThrow(/last active system administrator/i);
    });

    it('revokes all active refresh tokens immediately when suspending an officer', async () => {
      const saveFn = vi.fn().mockResolvedValue(undefined);
      const mockOfficer = {
        _id: officerId,
        email: 'officer@certischolar.com',
        firstName: 'Vikram',
        lastName: 'Mehta',
        role: UserRole.VERIFICATION_OFFICER,
        department: 'CBSE Cell',
        isActive: true,
        mustChangePassword: false,
        createdAt: new Date(),
        updatedAt: new Date(),
        save: saveFn,
      };

      vi.spyOn(User, 'findById').mockResolvedValue(mockOfficer as any);
      const revokeSpy = vi.spyOn(RefreshToken, 'updateMany').mockResolvedValue({ modifiedCount: 2 } as any);
      const auditSpy = vi.spyOn(auditService, 'createEntry').mockResolvedValue();

      const updated = await staffManagementService.updateStaffStatus(
        { id: String(adminId), email: 'admin@certischolar.com', role: UserRole.ADMIN },
        String(officerId),
        { isActive: false, reason: 'Contract ended' }
      );

      expect(updated.isActive).toBe(false);
      expect(saveFn).toHaveBeenCalledTimes(1);
      expect(revokeSpy).toHaveBeenCalledWith(
        { userId: officerId, isRevoked: false },
        { isRevoked: true }
      );
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({ action: AuditAction.STAFF_USER_STATUS_CHANGED })
      );
    });

    it('issues fresh temporary credentials, forces password rotation & revokes old sessions', async () => {
      const saveFn = vi.fn().mockResolvedValue(undefined);
      const mockOfficer = {
        _id: officerId,
        email: 'officer@certischolar.com',
        firstName: 'Vikram',
        lastName: 'Mehta',
        role: UserRole.VERIFICATION_OFFICER,
        passwordHash: 'old-hash',
        isActive: true,
        mustChangePassword: false,
        save: saveFn,
      };

      vi.spyOn(User, 'findById').mockResolvedValue(mockOfficer as any);
      const revokeSpy = vi.spyOn(RefreshToken, 'updateMany').mockResolvedValue({ modifiedCount: 1 } as any);
      const auditSpy = vi.spyOn(auditService, 'createEntry').mockResolvedValue();

      const result = await staffManagementService.resetStaffCredentials(
        { id: String(adminId), email: 'admin@certischolar.com', role: UserRole.ADMIN },
        String(officerId),
        { requirePasswordChange: true, sendResetEmail: false }
      );

      expect(mockOfficer.mustChangePassword).toBe(true);
      expect(mockOfficer.passwordHash).not.toBe('old-hash');
      expect(result.temporaryPassword).toHaveLength(20);
      expect(revokeSpy).toHaveBeenCalledTimes(1);
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({ action: AuditAction.STAFF_PASSWORD_RESET_ISSUED })
      );
    });
  });

  describe('4. Auth Invitation Atomic Consumption & Admin Escalation Closure', () => {
    it('closes ADMIN privilege escalation via public registration even when role defaults to student and releases claim', async () => {
      vi.spyOn(User, 'findOne').mockResolvedValue(null);
      vi.spyOn(Invitation, 'findOneAndUpdate').mockResolvedValue({
        _id: inviteId,
        code: 'INV-AD-SUPER2026',
        role: UserRole.ADMIN,
        department: 'Platform Ops',
        maxUses: 50,
        useCount: 1,
      } as any);
      const rollbackSpy = vi.spyOn(Invitation, 'findByIdAndUpdate').mockResolvedValue({} as any);

      await expect(
        authService.register({
          email: 'attacker@evil.test',
          password: 'Password123!',
          firstName: 'Mallory',
          lastName: 'Test',
          role: UserRole.STUDENT,
          inviteCode: 'INV-AD-SUPER2026',
        })
      ).rejects.toThrow(/Administrator accounts cannot be self-registered/i);

      expect(rollbackSpy).toHaveBeenCalledWith(inviteId, {
        $inc: { useCount: -1 },
        $set: { isUsed: false },
      });
    });

    it('rejects email-bound invite mismatch and atomically releases the slot', async () => {
      vi.spyOn(User, 'findOne').mockResolvedValue(null);
      vi.spyOn(Invitation, 'findOneAndUpdate').mockResolvedValue({
        _id: inviteId,
        code: 'INV-VO-TEST1234',
        role: UserRole.VERIFICATION_OFFICER,
        email: 'intended@board.gov.in',
        department: 'State Verification Board',
        maxUses: 1,
        useCount: 1,
      } as any);
      const rollbackSpy = vi.spyOn(Invitation, 'findByIdAndUpdate').mockResolvedValue({} as any);

      await expect(
        authService.register({
          email: 'wrongperson@gmail.com',
          password: 'Password123!',
          firstName: 'Other',
          lastName: 'User',
          role: UserRole.VERIFICATION_OFFICER,
          inviteCode: 'INV-VO-TEST1234',
        })
      ).rejects.toThrow(/reserved for the institutional email/i);

      expect(rollbackSpy).toHaveBeenCalledTimes(1);
    });

    it('copies department and invitedBy on valid officer invite redemption and logs audit entries', async () => {
      vi.spyOn(User, 'findOne').mockResolvedValue(null);
      const invSaveSpy = vi.fn().mockResolvedValue(undefined);
      const mockInvite = {
        _id: inviteId,
        code: 'INV-VO-VALID999',
        role: UserRole.VERIFICATION_OFFICER,
        email: 'kavita@board.gov.in',
        department: 'State Academic Verification Cell',
        createdBy: adminId,
        maxUses: 1,
        useCount: 1,
        isUsed: false,
        save: invSaveSpy,
      };
      vi.spyOn(Invitation, 'findOneAndUpdate').mockResolvedValue(mockInvite as any);
      vi.spyOn(User.prototype, 'save').mockImplementation(async function (this: any) {
        this._id = officerId;
        return this;
      });
      vi.spyOn(RefreshToken, 'create').mockResolvedValue({} as any);
      const auditSpy = vi.spyOn(auditService, 'createEntry').mockResolvedValue();

      const res = await authService.register({
        email: 'kavita@board.gov.in',
        password: 'StrongPassword#2026',
        firstName: 'Kavita',
        lastName: 'Rao',
        role: UserRole.VERIFICATION_OFFICER,
        inviteCode: 'INV-VO-VALID999',
      });

      expect(res.user.role).toBe(UserRole.VERIFICATION_OFFICER);
      expect(res.user.department).toBe('State Academic Verification Cell');
      expect(mockInvite.isUsed).toBe(true);
      expect(invSaveSpy).toHaveBeenCalledTimes(1);
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({ action: AuditAction.INVITATION_REDEEMED })
      );
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({ action: AuditAction.USER_REGISTERED })
      );
    });
  });

  describe('5. HTTP RBAC & Validation Guardrails (Supertest)', () => {
    const app = createApp();

    it('rejects unauthenticated requests to /api/v1/admin/staff with 401', async () => {
      const res = await request(app).get('/api/v1/admin/staff');
      expect(res.status).toBe(401);
    });

    it('forbids student and officer tokens on /api/v1/admin/staff with 403', async () => {
      vi.spyOn(User, 'findById')
        .mockResolvedValueOnce({
          _id: studentId,
          email: 'student@certischolar.com',
          role: UserRole.STUDENT,
          isActive: true,
        } as any)
        .mockResolvedValueOnce({
          _id: officerId,
          email: 'officer@certischolar.com',
          role: UserRole.VERIFICATION_OFFICER,
          isActive: true,
        } as any);

      const studentToken = signToken(studentId, UserRole.STUDENT, 'student@certischolar.com');
      const officerToken = signToken(
        officerId,
        UserRole.VERIFICATION_OFFICER,
        'officer@certischolar.com'
      );

      const r1 = await request(app)
        .get('/api/v1/admin/staff')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(r1.status).toBe(403);

      const r2 = await request(app)
        .post('/api/v1/admin/staff')
        .set('Authorization', `Bearer ${officerToken}`)
        .send({ firstName: 'Test', lastName: 'User', email: 't@x.com', role: 'verification_officer', department: 'Cell' });
      expect(r2.status).toBe(403);
    });

    it('blocks issuing admin public invitation links via POST /api/v1/auth/invitations', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue({
        _id: adminId,
        email: 'admin@certischolar.com',
        role: UserRole.ADMIN,
        isActive: true,
      } as any);

      const adminToken = signToken(adminId, UserRole.ADMIN, 'admin@certischolar.com');
      const res = await request(app)
        .post('/api/v1/auth/invitations')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          role: UserRole.ADMIN,
          department: 'Root Ops',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns paginated directory cleanly for authenticated admin', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue({
        _id: adminId,
        email: 'admin@certischolar.com',
        role: UserRole.ADMIN,
        isActive: true,
      } as any);

      vi.spyOn(staffManagementService, 'listStaffDirectory').mockResolvedValue({
        staff: [],
        summary: {
          totalStaff: 3,
          activeStaff: 3,
          suspendedStaff: 0,
          pendingPasswordChange: 1,
          verificationOfficers: 1,
          scholarshipOfficers: 1,
          admins: 1,
          activeInvitations: 2,
        },
        pagination: { total: 0, page: 1, limit: 25, totalPages: 1 },
      });

      const adminToken = signToken(adminId, UserRole.ADMIN, 'admin@certischolar.com');
      const res = await request(app)
        .get('/api/v1/admin/staff?role=verification_officer')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.summary.totalStaff).toBe(3);
    });
  });
});
