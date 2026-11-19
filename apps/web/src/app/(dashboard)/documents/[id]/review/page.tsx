'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { ReviewWorkspace } from '../../../../../components/review/review-workspace';

export default function DocumentReviewPage() {
  const params = useParams();
  const documentId = (params?.id as string) || '';

  if (!documentId) {
    return null;
  }

  return <ReviewWorkspace documentId={documentId} />;
}
