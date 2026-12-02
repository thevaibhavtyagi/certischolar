'use client';

import React from 'react';
import { OperationalReportingDashboard } from '../../../../components/reporting/operational-reporting-dashboard';
import { RoleGuard } from '../../../../components/auth/role-guard';

export default function AdminReportsPage() {
  return (
    <RoleGuard allowedRoles={['admin', 'verification_officer', 'scholarship_officer']}>
      <div className="space-y-6 max-w-7xl mx-auto">
        <OperationalReportingDashboard />
      </div>
    </RoleGuard>
  );
}
