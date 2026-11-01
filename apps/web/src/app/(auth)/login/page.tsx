'use client';

import React, { Suspense } from 'react';
import { AuthContainer } from '../../../components/auth/auth-container';
import { LoadingSpinner } from '../../../components/common/loading-spinner';

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <LoadingSpinner size="lg" />
        </div>
      }
    >
      <AuthContainer initialMode="login" />
    </Suspense>
  );
}
