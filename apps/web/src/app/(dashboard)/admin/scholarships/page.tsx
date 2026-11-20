'use client';

import React from 'react';
import { AdminScholarshipManager } from '../../../../components/scholarships/admin-scholarship-manager';
import { RoleGuard } from '../../../../components/auth/role-guard';

export default function AdminScholarshipsPage() {
  return (
    <RoleGuard allowedRoles={['admin']}>
      <div className="space-y-6">
        <AdminScholarshipManager />
      </div>
    </RoleGuard>
  );
}
