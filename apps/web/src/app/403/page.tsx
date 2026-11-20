'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AccessDeniedView } from '../../components/auth/access-denied-view';

function AccessDeniedContent() {
  const searchParams = useSearchParams();
  const from = searchParams?.get('from') || undefined;
  const required = searchParams?.get('required') || undefined;
  const role = searchParams?.get('role') || undefined;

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
