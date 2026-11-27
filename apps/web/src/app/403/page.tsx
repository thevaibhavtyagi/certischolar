'use client';

import React, { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AccessDeniedView } from '../../components/auth/access-denied-view';
import { useAuth } from '../../hooks/use-auth';
import { isRouteAllowedForRole } from '../../lib/rbac';

function AccessDeniedContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading } = useAuth();
  const from = searchParams?.get('from') || undefined;
  const required = searchParams?.get('required') || undefined;
  const role = searchParams?.get('role') || undefined;

  useEffect(() => {
    if (!isLoading && user && from && isRouteAllowedForRole(from, user.role)) {
      router.replace(from);
    }
  }, [isLoading, user, from, router]);

  return (
    <AccessDeniedView
      attemptedPath={from}
      requiredRole={required}
      userRole={role}
    />
  );
}

export default function AccessDeniedPage() {
  return (
    <Suspense
      fallback={
        <AccessDeniedView />
      }
    >
      <AccessDeniedContent />
    </Suspense>
  );
}
