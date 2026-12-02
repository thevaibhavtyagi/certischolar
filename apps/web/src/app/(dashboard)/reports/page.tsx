'use client';

import React from 'react';
import { OperationalReportingDashboard } from '../../../components/reporting/operational-reporting-dashboard';
import { RoleGuard } from '../../../components/auth/role-guard';

export default function ReportsPage() {
  return (
    <RoleGuard allowedRoles={['admin', 'verification_officer', 'scholarship_officer']}>
      <div className="space-y-6">
        <OperationalReportingDashboard />
      </div>
    </RoleGuard>
  );
}
