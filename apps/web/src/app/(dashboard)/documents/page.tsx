'use client';

import React from 'react';
import Link from 'next/link';
import { UploadCloud } from 'lucide-react';
import { PageHeader } from '../../../components/common/page-header';
import { DocumentList } from '../../../components/documents/document-list';
import { Button } from '../../../components/ui/button';

export default function DocumentsPage() {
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
