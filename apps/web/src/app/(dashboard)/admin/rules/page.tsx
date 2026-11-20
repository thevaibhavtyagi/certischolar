'use client';

import React from 'react';
import { RuleBuilderHarness } from '../../../../components/admin/rule-builder-harness';
import { RoleGuard } from '../../../../components/auth/role-guard';

export default function AdminRulesPage() {
  return (
    <RoleGuard allowedRoles={['admin']}>
      <RuleBuilderHarness />
    </RoleGuard>
  );
}
