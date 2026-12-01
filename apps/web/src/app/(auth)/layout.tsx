import React from 'react';
import { AuthBrandShell } from '../../components/auth/AuthBrandShell';

export default function AuthRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AuthBrandShell>{children}</AuthBrandShell>;
}
