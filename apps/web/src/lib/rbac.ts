/**
 * CertiScholar Role-Based Access Control (RBAC) System
 * Defines route permissions, role hierarchies, and universal token decoding
 * per CertiScholar UI/UX Implementation Blueprint §7 & §8.
 */

export enum UserRole {
  STUDENT = 'student',
  VERIFICATION_OFFICER = 'verification_officer',
  SCHOLARSHIP_OFFICER = 'scholarship_officer',
  ADMIN = 'admin',
}

export interface JwtPayload {
  userId?: string;
  id?: string;
  email?: string;
  role?: string;
  exp?: number;
  iat?: number;
  [key: string]: unknown;
}

/**
 * Universal safe JWT payload decoder.
 * Operates cleanly across Next.js Edge Runtime, Node.js, and browser environments.
 */
export function decodeJwtPayload(token: string): JwtPayload | null {
  try {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length < 2) return null;

    const base64Url = parts[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');

    // In modern Edge/browser/Node, atob is globally defined
    const binaryStr = atob(padded);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    const decoded = new TextDecoder('utf-8').decode(bytes);
    return JSON.parse(decoded) as JwtPayload;
  } catch {
    return null;
  }
}

/**
 * Normalizes route path by stripping trailing slashes and query parameters.
 */
export function normalizePath(pathname: string): string {
  if (!pathname) return '/';
  const noQuery = pathname.split('?')[0] || '';
  const clean = noQuery.split('#')[0] || '';
  if (clean.length > 1 && clean.endsWith('/')) {
    return clean.slice(0, -1);
  }
  return clean || '/';
}

/**
 * List of always-public routes accessible without authentication.
 */
export const PUBLIC_ROUTES = [
  '/',
  '/trust',
  '/domain-test',
  '/403',
  '/404',
  '/500',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
];

/**
 * Checks if a given route is public.
 */
export function isPublicRoute(pathname: string): boolean {
  const norm = normalizePath(pathname);
  return PUBLIC_ROUTES.some((route) => norm === route || norm.startsWith('/api/'));
}

/**
 * Validates whether a specific user role is authorized to access a target pathname.
 * Default policy: STRICT DENY for unknown restricted routes.
 */
export function isRouteAllowedForRole(pathname: string, role?: string | null): boolean {
  const norm = normalizePath(pathname);

  // 1. Public routes are always accessible
  if (isPublicRoute(norm)) {
    return true;
  }

  // 2. Unauthenticated users cannot access any private route
  if (!role) {
    return false;
  }

  const userRole = role.toLowerCase();

  // 3. System Administrator has full institutional governance oversight across all surfaces
  if (userRole === UserRole.ADMIN) {
    return true;
  }

  // 4. Shared Institutional Oversight Routes (/audit, /reports)
  // Role-clean URLs for Verification Officers and Scholarship Officers (Admins also permitted)
  if (norm === '/audit' || norm.startsWith('/audit/')) {
    return userRole === UserRole.VERIFICATION_OFFICER;
  }
  if (norm === '/reports' || norm.startsWith('/reports/')) {
    return (
      userRole === UserRole.VERIFICATION_OFFICER ||
      userRole === UserRole.SCHOLARSHIP_OFFICER
    );
  }

  // 5. Administrator Governance Domain (/admin/*)
  // Students are 100% forbidden from any /admin route
  if (norm.startsWith('/admin')) {
    if (userRole === UserRole.STUDENT) {
      return false;
    }
    // Backwards-compatible aliases while Admin exclusively governs /admin/*
    if (norm === '/admin/reports' || norm.startsWith('/admin/reports/')) {
      return (
        userRole === UserRole.VERIFICATION_OFFICER ||
        userRole === UserRole.SCHOLARSHIP_OFFICER
      );
    }
    if (norm === '/admin/audit' || norm.startsWith('/admin/audit/')) {
      return userRole === UserRole.VERIFICATION_OFFICER;
    }
    // All other admin management routes (/admin, /admin/rules, /admin/configuration, /admin/health, /admin/scholarships)
    // are strictly Administrator only
    return false;
  }

  // 5. Verification Officer Workspace (/documents/:id/review)
  if (norm.startsWith('/documents/') && norm.endsWith('/review')) {
    return userRole === UserRole.VERIFICATION_OFFICER;
  }

  // 6. Scholarship Officer Triage Desk (/scholarships/triage)
  if (norm.startsWith('/scholarships/triage')) {
    return userRole === UserRole.SCHOLARSHIP_OFFICER;
  }

  // 7. Scholarship Officer Decision Workspace (/applications/:id)
  // Individual decision workspaces are restricted to scholarship officers & admins
  if (norm.startsWith('/applications/') && norm !== '/applications') {
    return userRole === UserRole.SCHOLARSHIP_OFFICER;
  }

  // 8. Student-dedicated Intake & Discovery surfaces
  if (
    norm === '/documents/upload' ||
    norm === '/recommendations' ||
    norm === '/timeline'
  ) {
    return userRole === UserRole.STUDENT;
  }

  // 9. Common Authenticated Surfaces (Role-adapted rendering internally)
  // - /dashboard: adapted for student, verification officer, scholarship officer
  // - /profile: personal security settings
  // - /documents: student documents vs officer triage lanes vs admin repository
  // - /documents/:id: student preview vs officer document detail
  // - /scholarships: catalog
  // - /applications: candidate application roster
  if (
    norm === '/dashboard' ||
    norm === '/profile' ||
    norm === '/force-password-change' ||
    norm === '/documents' ||
    norm.startsWith('/documents/') ||
    norm === '/scholarships' ||
    norm === '/applications'
  ) {
    return true;
  }

  // Default: Reject unauthorized routes
  return false;
}

/**
 * Returns human-readable required role for display in 403 message.
 */
export function getRequiredRoleForRoute(pathname: string): string {
  const norm = normalizePath(pathname);

  if (norm === '/reports' || norm.startsWith('/reports/') || norm === '/admin/reports' || norm.startsWith('/admin/reports/')) {
    return 'Staff Officer or Administrator';
  }
  if (norm === '/audit' || norm.startsWith('/audit/') || norm === '/admin/audit' || norm.startsWith('/admin/audit/')) {
    return 'Verification Officer or Administrator';
  }
  if (norm.startsWith('/admin')) {
    return 'System Administrator';
  }
  if (norm.startsWith('/documents/') && norm.endsWith('/review')) {
    return 'Verification Officer';
  }
  if (norm.startsWith('/scholarships/triage') || (norm.startsWith('/applications/') && norm !== '/applications')) {
    return 'Scholarship Officer';
  }
  if (norm === '/documents/upload' || norm === '/recommendations' || norm === '/timeline') {
    return 'Student';
  }
  return 'Authorized Institutional Staff';
}
