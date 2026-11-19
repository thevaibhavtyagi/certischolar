'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { UploadCloud, Inbox, Layers } from 'lucide-react';
import { PageHeader } from '../../../components/common/page-header';
import { DocumentList } from '../../../components/documents/document-list';
import { ReviewDesk } from '../../../components/review/review-desk';
import { Button } from '../../../components/ui/button';
import { useAuth } from '../../../hooks/use-auth';

export default function DocumentsPage() {
  const { user } = useAuth();
  const isOfficer = user?.role === 'verification_officer';
  const isAdmin = user?.role === 'admin';

  // For verification officer, default to Review Desk; allow toggle if needed
  const [viewMode, setViewMode] = useState<'review_desk' | 'document_list'>(
    isOfficer ? 'review_desk' : 'document_list'
  );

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

  // Verification Officer / Admin View
  return (
    <div className="space-y-6">
      {/* Officer mode toggle (Review Desk vs All Vault) */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('review_desk')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
              viewMode === 'review_desk'
                ? 'bg-white text-ink-900 shadow-2xs font-semibold'
                : 'text-slate-600 hover:text-ink-900'
            }`}
          >
            <Inbox className="h-3.5 w-3.5" />
            <span>Review desk</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('document_list')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
              viewMode === 'document_list'
                ? 'bg-white text-ink-900 shadow-2xs font-semibold'
                : 'text-slate-600 hover:text-ink-900'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>All documents</span>
          </button>
        </div>

        {viewMode === 'document_list' && (
          <Link href="/documents/upload">
            <Button size="sm" className="bg-lens-600 hover:bg-lens-700 text-white gap-1.5 text-xs">
              <UploadCloud className="h-3.5 w-3.5" />
              <span>Upload document</span>
            </Button>
          </Link>
        )}
      </div>

      {viewMode === 'review_desk' ? (
        <ReviewDesk />
      ) : (
        <div className="space-y-6">
          <PageHeader
            title="All documents vault"
            description="Complete institution archive across all students and intake cycles."
          />
          <DocumentList />
        </div>
      )}
    </div>
  );
}
