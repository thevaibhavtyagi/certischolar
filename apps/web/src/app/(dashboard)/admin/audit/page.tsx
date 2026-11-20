'use client';

import React from 'react';
import { AuditTrailExplorer } from '../../../../components/audit/audit-trail-explorer';

export default function AdminAuditPage() {
  return (
    <div className="space-y-6">
      <AuditTrailExplorer />
    </div>
  );
}
