'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { ApplicationDecisionWorkspace } from '../../../../components/scholarships/application-decision-workspace';

export default function ApplicationDetailPage() {
  const params = useParams();
  const id = (params?.id as string) || '';

  if (!id) {
    return null;
  }

  return <ApplicationDecisionWorkspace applicationId={id} />;
}
