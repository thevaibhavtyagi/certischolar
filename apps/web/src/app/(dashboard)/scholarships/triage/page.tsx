'use client';

import React from 'react';
import { ScholarshipOfficerDesk } from '../../../../components/scholarships/scholarship-officer-desk';
import { RoleGuard } from '../../../../components/auth/role-guard';

export default function ScholarshipTriagePage() {
  return (
    <RoleGuard allowedRoles={['scholarship_officer', 'admin']}>
      <div className="space-y-6">
        <ScholarshipOfficerDesk />
      </div>
    </RoleGuard>
  );
}
