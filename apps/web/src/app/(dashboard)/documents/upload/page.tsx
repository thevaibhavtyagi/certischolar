'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { DocumentUploadZone } from '../../../../components/documents/document-upload-zone';
import { Button } from '../../../../components/ui/button';

export default function DocumentUploadPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200/80 pb-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium tracking-tight text-ink-900">
            Upload documents
          </h1>
          <p className="text-sm text-slate-500 mt-0.5 font-sans">
            We’ll read each file and tell you if anything needs fixing.
          </p>
        </div>

        <Link href="/documents">
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-500 hover:text-ink-900">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>My documents</span>
          </Button>
        </Link>
      </div>

      <DocumentUploadZone />
    </div>
  );
}
