'use client';

import React from 'react';
import { GovernanceDashboard } from '../../../components/admin/governance-dashboard';
import { RoleGuard } from '../../../components/auth/role-guard';

export default function AdminPage() {
  return (
    <RoleGuard allowedRoles={['admin']}>
      <GovernanceDashboard />
    </RoleGuard>
  );
}
