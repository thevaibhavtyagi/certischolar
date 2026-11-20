'use client';

import React from 'react';
import { useAuth } from '../../hooks/use-auth';
import { AccessDeniedView } from './access-denied-view';
import { LoadingSpinner } from '../common/loading-spinner';

interface RoleGuardProps {
  allowedRoles: string[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

/**
 * Defense-in-depth component-level Role Guard.
 * Renders AccessDeniedView if active user role is not within allowedRoles.
 */
export function RoleGuard({ allowedRoles, children, fallback }: RoleGuardProps) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <LoadingSpinner size="md" text="Verifying permissions..." />
      </div>
    );
  }

  const role = user?.role?.toLowerCase();
  const isAllowed = Boolean(
    role && (role === 'admin' || allowedRoles.map((r) => r.toLowerCase()).includes(role))
  );

  if (!isAllowed) {
    if (fallback) return <>{fallback}</>;
    return (
      <AccessDeniedView
        userRole={role}
        requiredRole={allowedRoles.map((r) => r.replace(/_/g, ' ')).join(' or ')}
      />
    );
  }

  return <>{children}</>;
}

export default RoleGuard;
