'use client';

import React from 'react';
import { AuditTrailExplorer } from '../../../../components/audit/audit-trail-explorer';
import { RoleGuard } from '../../../../components/auth/role-guard';

export default function AdminAuditPage() {
  return (
    <RoleGuard allowedRoles={['admin']}>
      <div className="space-y-6">
        <AuditTrailExplorer />
      </div>
    </RoleGuard>
  );
}
