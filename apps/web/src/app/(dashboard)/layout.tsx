'use client';

import React, { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '../../hooks/use-auth';
import { DashboardLayout } from '../../components/layout/dashboard-layout';
import { LoadingSpinner } from '../../components/common/loading-spinner';
import { isRouteAllowedForRole, getRequiredRoleForRoute } from '../../lib/rbac';
import { AccessDeniedView } from '../../components/auth/access-denied-view';

export default function DashboardRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const isAllowed = user ? isRouteAllowedForRole(pathname, user.role) : false;

  const mustChangePassword = Boolean(user?.mustChangePassword);

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        router.push(`/login?callbackUrl=${encodeURIComponent(pathname)}`);
      } else if (mustChangePassword) {
        router.replace('/force-password-change');
      } else if (user && !isAllowed) {
        const required = getRequiredRoleForRoute(pathname);
        router.replace(
          `/403?from=${encodeURIComponent(pathname)}&required=${encodeURIComponent(required)}&role=${encodeURIComponent(user.role)}`
        );
      }
    }
  }, [isLoading, isAuthenticated, mustChangePassword, user, isAllowed, pathname, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ink-900">
        <LoadingSpinner size="lg" text="Authenticating session..." className="text-white" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  if (mustChangePassword) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ink-900">
        <LoadingSpinner size="lg" text="Redirecting to permanent password setup..." className="text-white" />
      </div>
    );
  }

  // If user is authenticated but not authorized for this specific route,
  // do NOT mount DashboardLayout or children to prevent UI leakage and unauthorized API calls
  if (!isAllowed) {
    return (
      <AccessDeniedView
        attemptedPath={pathname}
        userRole={user?.role}
        requiredRole={getRequiredRoleForRoute(pathname)}
      />
    );
  }

  return <DashboardLayout>{children}</DashboardLayout>;
}
