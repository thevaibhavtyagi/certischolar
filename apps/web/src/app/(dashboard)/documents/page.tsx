'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { UploadCloud } from 'lucide-react';
import { PageHeader } from '../../../components/common/page-header';
import { DocumentList } from '../../../components/documents/document-list';
import { ReviewDesk } from '../../../components/review/review-desk';
import { Button } from '../../../components/ui/button';
import { useAuth } from '../../../hooks/use-auth';

function DocumentsPageContent() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const isOfficer = user?.role === 'verification_officer';
  const isAdmin = user?.role === 'admin';
  const isReviewFilter = searchParams.get('filter') === 'review';

  // If user is a student, render standard student document vault
  if (!isOfficer && !isAdmin) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="My documents"
          description="Everything you've uploaded, and where each file stands."
        >
          <Link href="/documents/upload">
            <Button className="bg-lens-600 hover:bg-lens-700 text-white gap-2 shadow-cs-1">
              <UploadCloud className="h-4 w-4" />
              <span>Upload document</span>
            </Button>
          </Link>
        </PageHeader>

        <DocumentList />
      </div>
    );
  }

  // Verification Officer / Admin: Review desk vs All documents controlled by sidebar navigation
  if (isReviewFilter) {
    return <ReviewDesk />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="All documents vault"
        description="Complete institution archive across all students and intake cycles."
      >
        <Link href="/documents/upload">
          <Button size="sm" className="bg-lens-600 hover:bg-lens-700 text-white gap-1.5 text-xs">
            <UploadCloud className="h-3.5 w-3.5" />
            <span>Upload document</span>
          </Button>
        </Link>
      </PageHeader>
      <DocumentList />
    </div>
  );
}

export default function DocumentsPage() {
  return (
    <Suspense fallback={null}>
      <DocumentsPageContent />
    </Suspense>
  );
}
