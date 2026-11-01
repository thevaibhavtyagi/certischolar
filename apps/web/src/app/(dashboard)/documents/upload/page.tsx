'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { PageHeader } from '../../../../components/common/page-header';
import { DocumentUploadZone } from '../../../../components/documents/document-upload-zone';
import { Button } from '../../../../components/ui/button';

export default function DocumentUploadPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 mb-2">
        <Link href="/documents">
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-500 hover:text-slate-900">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Documents</span>
          </Button>
        </Link>
      </div>

      <PageHeader
        title="Secure Document Intake"
        description="Submit marksheets, identity certificates, or income documents for ClamAV quarantine scanning and automated OCR verification."
      />

      <DocumentUploadZone />
    </div>
  );
}
