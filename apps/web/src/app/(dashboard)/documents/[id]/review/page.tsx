'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { ReviewWorkspace } from '../../../../../components/review/review-workspace';
import { RoleGuard } from '../../../../../components/auth/role-guard';

export default function DocumentReviewPage() {
  const params = useParams();
  const documentId = (params?.id as string) || '';

  if (!documentId) {
    return null;
  }

  return (
    <RoleGuard allowedRoles={['verification_officer', 'admin']}>
      <ReviewWorkspace documentId={documentId} />
    </RoleGuard>
  );
}
