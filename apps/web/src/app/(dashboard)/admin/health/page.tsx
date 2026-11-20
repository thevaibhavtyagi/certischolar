'use client';

import React from 'react';
import { AdminConfigurationSuite } from '../../../../components/admin/admin-configuration-suite';
import { RoleGuard } from '../../../../components/auth/role-guard';

export default function AdminHealthPage() {
  return (
    <RoleGuard allowedRoles={['admin']}>
      <AdminConfigurationSuite initialTab="health" />
    </RoleGuard>
  );
}
