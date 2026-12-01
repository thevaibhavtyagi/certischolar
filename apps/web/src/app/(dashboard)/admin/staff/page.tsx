'use client';

import React from 'react';
import { AdminStaffManager } from '../../../../components/admin/admin-staff-manager';
import { RoleGuard } from '../../../../components/auth/role-guard';

export default function AdminStaffPage() {
  return (
    <RoleGuard allowedRoles={['admin']}>
      <AdminStaffManager />
    </RoleGuard>
  );
}
