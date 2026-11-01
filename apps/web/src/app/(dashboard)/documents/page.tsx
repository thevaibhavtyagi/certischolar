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
        title="Document Management"
        description="Filter, inspect, view, download, or revoke access to uploaded academic credentials."
      >
        <Link href="/documents/upload">
          <Button className="bg-indigo-600 hover:bg-indigo-700 gap-2 shadow-sm">
            <UploadCloud className="h-4 w-4" />
            <span>Upload Document</span>
          </Button>
        </Link>
      </PageHeader>

      <DocumentList />
    </div>
  );
}
