import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  isPublicRoute,
  isRouteAllowedForRole,
  getRequiredRoleForRoute,
  decodeJwtPayload,
  normalizePath,
} from './lib/rbac';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const normalized = normalizePath(pathname);

  // 1. Skip API proxying or internal assets
  if (normalized.startsWith('/api/')) {
    return NextResponse.next();
  }

  // 2. Extract JWT auth token from cookies
  const token =
    request.cookies.get('cs_token')?.value ||
    request.cookies.get('cs_access_token')?.value ||
    request.cookies.get('token')?.value;

  // 3. Decode & cryptographically inspect JWT payload
  const payload = token ? decodeJwtPayload(token) : null;
  const isTokenExpired = Boolean(payload?.exp && payload.exp * 1000 < Date.now());
  const isValidSession = Boolean(payload && !isTokenExpired);
  const userRole = isValidSession && payload?.role ? String(payload.role).toLowerCase() : null;

  const isAuthRoute =
    normalized === '/login' ||
    normalized === '/register' ||
    normalized === '/forgot-password' ||
    normalized === '/reset-password';

  // 4. If visiting auth route while already authenticated with valid session, redirect to dashboard
  if (isAuthRoute && isValidSession) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  // 5. If visiting an always-public route, permit immediately
  if (isPublicRoute(normalized)) {
    return NextResponse.next();
  }

  // 6. If user is unauthenticated or token has expired, enforce strict login redirect
  if (!isValidSession) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('callbackUrl', pathname);
    if (isTokenExpired) {
      loginUrl.searchParams.set('expired', 'true');
    }
    const response = NextResponse.redirect(loginUrl);
    if (token) {
      response.cookies.delete('cs_token');
      response.cookies.delete('cs_access_token');
      response.cookies.delete('cs_role');
      response.cookies.delete('token');
    }
    return response;
  }

  // 7. Role-Based Authorization Enforcement
  // Check if active user role is authorized for the target pathname
  const isAllowed = isRouteAllowedForRole(normalized, userRole);

  if (!isAllowed) {
    const forbiddenUrl = new URL('/403', request.url);
    forbiddenUrl.searchParams.set('from', pathname);
    forbiddenUrl.searchParams.set('required', getRequiredRoleForRoute(normalized));
    if (userRole) {
      forbiddenUrl.searchParams.set('role', userRole);
    }
    return NextResponse.redirect(forbiddenUrl);
  }

  // 8. Session is valid and authorized
  const response = NextResponse.next();

  // Keep fast-path role cookie synchronized with verified token
  if (userRole && request.cookies.get('cs_role')?.value !== userRole) {
    response.cookies.set('cs_role', userRole, {
      path: '/',
      maxAge: 604800,
      sameSite: 'lax',
    });
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - images and fonts (svg, png, jpg, jpeg, gif, webp, ico, woff, woff2)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2)$).*)',
  ],
};
