'use client';

import React from 'react';
import { AdminConfigurationSuite } from '../../../../components/admin/admin-configuration-suite';
import { RoleGuard } from '../../../../components/auth/role-guard';

export default function AdminConfigurationPage() {
  return (
    <RoleGuard allowedRoles={['admin']}>
      <AdminConfigurationSuite initialTab="profiles" />
    </RoleGuard>
  );
}
