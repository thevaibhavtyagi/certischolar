'use client';

import React from 'react';
import { MotionConfig } from 'framer-motion';
import { QueryProvider } from './query-provider';
import { AuthProvider } from './auth-provider';
import { Toaster } from '../components/ui/toast';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <QueryProvider>
        <AuthProvider>
          {children}
          <Toaster />
        </AuthProvider>
      </QueryProvider>
    </MotionConfig>
  );
}

export * from './auth-provider';
export * from './query-provider';
