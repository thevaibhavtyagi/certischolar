import { describe, it, expect } from 'vitest';
import {
  UserRole,
  isRouteAllowedForRole,
  getRequiredRoleForRoute,
  decodeJwtPayload,
  isPublicRoute,
  normalizePath,
} from '../rbac';

describe('RBAC & Route Protection Suite', () => {
  describe('normalizePath', () => {
    it('normalizes paths with trailing slashes and query strings', () => {
      expect(normalizePath('/admin/audit/')).toBe('/admin/audit');
      expect(normalizePath('/admin/audit?filter=all')).toBe('/admin/audit');
      expect(normalizePath('/dashboard#top')).toBe('/dashboard');
      expect(normalizePath('/')).toBe('/');
    });
  });

  describe('isPublicRoute', () => {
    it('recognizes public routes', () => {
      expect(isPublicRoute('/')).toBe(true);
      expect(isPublicRoute('/login')).toBe(true);
      expect(isPublicRoute('/register')).toBe(true);
      expect(isPublicRoute('/403')).toBe(true);
      expect(isPublicRoute('/trust')).toBe(true);
    });

    it('rejects protected routes as public', () => {
      expect(isPublicRoute('/dashboard')).toBe(false);
      expect(isPublicRoute('/admin/audit')).toBe(false);
      expect(isPublicRoute('/admin/rules')).toBe(false);
      expect(isPublicRoute('/documents')).toBe(false);
    });
  });

  describe('decodeJwtPayload', () => {
    it('safely decodes a valid JWT payload', () => {
      // payload: { "userId": "123", "role": "student", "email": "test@certischolar.com" }
      const token = 'header.eyJ1c2VySWQiOiIxMjMiLCJyb2xlIjoic3R1ZGVudCIsImVtYWlsIjoidGVzdEBjZXJ0aXNjaG9sYXIuY29tIn0.signature';
      const payload = decodeJwtPayload(token);
      expect(payload).toBeDefined();
      expect(payload?.userId).toBe('123');
      expect(payload?.role).toBe('student');
      expect(payload?.email).toBe('test@certischolar.com');
    });

    it('returns null for invalid or malformed tokens', () => {
      expect(decodeJwtPayload('')).toBeNull();
      expect(decodeJwtPayload('invalid')).toBeNull();
      expect(decodeJwtPayload('header.invalid-base-64-json.sig')).toBeNull();
    });
  });

  describe('isRouteAllowedForRole - Student Role', () => {
    const role = UserRole.STUDENT;

    it('DENIES access to any /admin/* route for student', () => {
      expect(isRouteAllowedForRole('/admin', role)).toBe(false);
      expect(isRouteAllowedForRole('/admin/audit', role)).toBe(false);
      expect(isRouteAllowedForRole('/admin/rules', role)).toBe(false);
      expect(isRouteAllowedForRole('/admin/configuration', role)).toBe(false);
      expect(isRouteAllowedForRole('/admin/health', role)).toBe(false);
      expect(isRouteAllowedForRole('/admin/reports', role)).toBe(false);
      expect(isRouteAllowedForRole('/audit', role)).toBe(false);
      expect(isRouteAllowedForRole('/reports', role)).toBe(false);
    });

    it('DENIES access to verification review workspace for student', () => {
      expect(isRouteAllowedForRole('/documents/doc_123/review', role)).toBe(false);
    });

    it('DENIES access to officer triage desk and decision workspace for student', () => {
      expect(isRouteAllowedForRole('/scholarships/triage', role)).toBe(false);
      expect(isRouteAllowedForRole('/applications/app_123', role)).toBe(false);
    });

    it('ALLOWS access to student-authorized surfaces', () => {
      expect(isRouteAllowedForRole('/dashboard', role)).toBe(true);
      expect(isRouteAllowedForRole('/documents', role)).toBe(true);
      expect(isRouteAllowedForRole('/documents/upload', role)).toBe(true);
      expect(isRouteAllowedForRole('/documents/doc_123', role)).toBe(true);
      expect(isRouteAllowedForRole('/recommendations', role)).toBe(true);
      expect(isRouteAllowedForRole('/timeline', role)).toBe(true);
      expect(isRouteAllowedForRole('/scholarships', role)).toBe(true);
      expect(isRouteAllowedForRole('/profile', role)).toBe(true);
    });
  });

  describe('isRouteAllowedForRole - Verification Officer Role', () => {
    const role = UserRole.VERIFICATION_OFFICER;

    it('DENIES access to /admin/* configuration and rules for verification officer', () => {
      expect(isRouteAllowedForRole('/admin', role)).toBe(false);
      expect(isRouteAllowedForRole('/admin/rules', role)).toBe(false);
      expect(isRouteAllowedForRole('/admin/configuration', role)).toBe(false);
      expect(isRouteAllowedForRole('/admin/health', role)).toBe(false);
    });

    it('DENIES access to scholarship officer decision workspace and triage', () => {
      expect(isRouteAllowedForRole('/scholarships/triage', role)).toBe(false);
      expect(isRouteAllowedForRole('/applications/app_123', role)).toBe(false);
    });

    it('ALLOWS access to verification review workspace, audit, reports, and verification surfaces', () => {
      expect(isRouteAllowedForRole('/documents/doc_123/review', role)).toBe(true);
      expect(isRouteAllowedForRole('/audit', role)).toBe(true);
      expect(isRouteAllowedForRole('/reports', role)).toBe(true);
      expect(isRouteAllowedForRole('/admin/audit', role)).toBe(true);
      expect(isRouteAllowedForRole('/admin/reports', role)).toBe(true);
      expect(isRouteAllowedForRole('/dashboard', role)).toBe(true);
      expect(isRouteAllowedForRole('/documents', role)).toBe(true);
      expect(isRouteAllowedForRole('/profile', role)).toBe(true);
    });
  });

  describe('isRouteAllowedForRole - Scholarship Officer Role', () => {
    const role = UserRole.SCHOLARSHIP_OFFICER;

    it('DENIES access to /admin/* management and verification review workspace', () => {
      expect(isRouteAllowedForRole('/admin', role)).toBe(false);
      expect(isRouteAllowedForRole('/admin/rules', role)).toBe(false);
      expect(isRouteAllowedForRole('/admin/configuration', role)).toBe(false);
      expect(isRouteAllowedForRole('/documents/doc_123/review', role)).toBe(false);
    });

    it('ALLOWS access to awards desk, triage, operational reports, and application decision workspace', () => {
      expect(isRouteAllowedForRole('/scholarships/triage', role)).toBe(true);
      expect(isRouteAllowedForRole('/reports', role)).toBe(true);
      expect(isRouteAllowedForRole('/admin/reports', role)).toBe(true);
      expect(isRouteAllowedForRole('/audit', role)).toBe(false);
      expect(isRouteAllowedForRole('/applications/app_123', role)).toBe(true);
      expect(isRouteAllowedForRole('/dashboard', role)).toBe(true);
      expect(isRouteAllowedForRole('/scholarships', role)).toBe(true);
      expect(isRouteAllowedForRole('/documents', role)).toBe(true);
    });
  });

  describe('isRouteAllowedForRole - Admin Role', () => {
    const role = UserRole.ADMIN;

    it('ALLOWS universal access to all surfaces', () => {
      expect(isRouteAllowedForRole('/admin', role)).toBe(true);
      expect(isRouteAllowedForRole('/admin/audit', role)).toBe(true);
      expect(isRouteAllowedForRole('/admin/rules', role)).toBe(true);
      expect(isRouteAllowedForRole('/admin/configuration', role)).toBe(true);
      expect(isRouteAllowedForRole('/admin/health', role)).toBe(true);
      expect(isRouteAllowedForRole('/documents/doc_123/review', role)).toBe(true);
      expect(isRouteAllowedForRole('/scholarships/triage', role)).toBe(true);
      expect(isRouteAllowedForRole('/applications/app_123', role)).toBe(true);
      expect(isRouteAllowedForRole('/dashboard', role)).toBe(true);
      expect(isRouteAllowedForRole('/documents', role)).toBe(true);
    });
  });

  describe('getRequiredRoleForRoute', () => {
    it('returns appropriate labels for restricted surfaces', () => {
      expect(getRequiredRoleForRoute('/audit')).toBe('Verification Officer or Administrator');
      expect(getRequiredRoleForRoute('/reports')).toBe('Staff Officer or Administrator');
      expect(getRequiredRoleForRoute('/admin/rules')).toBe('System Administrator');
      expect(getRequiredRoleForRoute('/admin/configuration')).toBe('System Administrator');
      expect(getRequiredRoleForRoute('/admin/audit')).toBe('Verification Officer or Administrator');
      expect(getRequiredRoleForRoute('/admin/reports')).toBe('Staff Officer or Administrator');
      expect(getRequiredRoleForRoute('/documents/123/review')).toBe('Verification Officer');
      expect(getRequiredRoleForRoute('/scholarships/triage')).toBe('Scholarship Officer');
      expect(getRequiredRoleForRoute('/documents/upload')).toBe('Student');
    });
  });
});
