'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { ApplicationDecisionWorkspace } from '../../../../components/scholarships/application-decision-workspace';
import { RoleGuard } from '../../../../components/auth/role-guard';

export default function ApplicationDetailPage() {
  const params = useParams();
  const id = (params?.id as string) || '';

  if (!id) {
    return null;
  }

  return (
    <RoleGuard allowedRoles={['scholarship_officer', 'admin']}>
      <ApplicationDecisionWorkspace applicationId={id} />
    </RoleGuard>
  );
}
