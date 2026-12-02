'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Award,
  Sliders,
  Layers,
  ClipboardList,
  ExternalLink,
} from 'lucide-react';
import { Button } from '../ui/button';
import { AwardsDesk } from '../scholarships/awards-desk';
import { DocumentStatusBadge } from '../documents/document-status-badge';
import { ClassificationBadge } from '../documents/classification-badge';
import { VerificationStatusBadge } from '../verification/verification-status-badge';
import { formatBytes, formatDate } from '../../lib/utils';
import type { DocumentItem, User } from '../../types';

interface ScholarshipDashboardProps {
  user: User | null;
  documents: DocumentItem[];
  isLoading: boolean;
  onOpenOcr: (doc: DocumentItem) => void;
  onOpenFields: (doc: DocumentItem) => void;
  onOpenClassification: (doc: DocumentItem) => void;
  onOpenAcademic?: (doc: DocumentItem) => void;
  onOpenVerification?: (doc: DocumentItem) => void;
}

export function ScholarshipDashboard({
  documents,
  isLoading: _isLoading,
  onOpenFields,
  onOpenAcademic: _onOpenAcademic,
  onOpenVerification: _onOpenVerification,
}: ScholarshipDashboardProps) {
  const [viewMode, setViewMode] = useState<'awards_desk' | 'vault'>('awards_desk');

  return (
    <div className="space-y-6 font-sans">
      {/* Top Console Navigation Bar */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('awards_desk')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
              viewMode === 'awards_desk'
                ? 'bg-white text-ink-900 shadow-2xs font-semibold'
                : 'text-slate-600 hover:text-ink-900'
            }`}
          >
            <Award className="h-3.5 w-3.5 text-seal-600" />
            <span>Awards desk</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('vault')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
              viewMode === 'vault'
                ? 'bg-white text-ink-900 shadow-2xs font-semibold'
                : 'text-slate-600 hover:text-ink-900'
            }`}
          >
            <Layers className="h-3.5 w-3.5 text-slate-500" />
            <span>Document evidence vault</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/scholarships">
            <Button
              variant="outline"
              size="sm"
              className="text-xs h-8 text-slate-700 hover:text-ink-900 gap-1.5 border-slate-300"
            >
              <Sliders className="h-3.5 w-3.5 text-slate-500" />
              <span>Manage schemes</span>
            </Button>
          </Link>
          <Link href="/scholarships/triage">
            <Button
              size="sm"
              className="text-xs h-8 bg-lens-600 hover:bg-lens-700 text-white gap-1.5"
            >
              <ClipboardList className="h-3.5 w-3.5" />
              <span>Triage board</span>
            </Button>
          </Link>
        </div>
      </div>

      {viewMode === 'awards_desk' ? (
        /* Blueprint Page 78: Awards Desk */
        <AwardsDesk />
      ) : (
        /* Document Evidence Vault View */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-ink-900">
                Document evidence archive
              </h2>
              <p className="text-xs text-slate-500">
                Institutional candidate documents verified for active scholarship evaluations.
              </p>
            </div>
            <Link href="/documents">
              <Button variant="outline" size="sm" className="h-8 text-xs border-slate-300">
                Open Candidate Records
              </Button>
            </Link>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
            {documents.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No institutional candidate documents available yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-mono uppercase text-slate-500">
                      <th className="py-2.5 px-4 font-medium">Document</th>
                      <th className="py-2.5 px-4 font-medium">Category</th>
                      <th className="py-2.5 px-4 font-medium">Status</th>
                      <th className="py-2.5 px-4 font-medium">Authority</th>
                      <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {documents.map((doc) => (
                      <tr key={doc.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4">
                          <Link
                            href={`/documents/${doc.id}`}
                            className="font-semibold text-ink-900 hover:text-lens-600 transition-colors block"
                          >
                            {doc.originalFilename}
                          </Link>
                          <div className="text-[11px] font-mono text-slate-400">
                            {formatBytes(doc.fileSizeBytes || 0)} · {formatDate(doc.createdAt)}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <ClassificationBadge category={doc.detectedCategory || (doc as any).documentType} />
                        </td>
                        <td className="py-3 px-4">
                          <DocumentStatusBadge status={doc.status} />
                        </td>
                        <td className="py-3 px-4">
                          <VerificationStatusBadge
                            status={(doc as any).verificationStatus || 'PENDING'}
                            isSimulated={(doc as any).verificationStatus === 'VERIFIED' && doc.status !== 'verified'}
                          />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onOpenFields(doc)}
                              className="h-7 px-2.5 text-xs text-slate-700 hover:bg-slate-50"
                            >
                              Inspect M4/M6
                            </Button>
                            <Link href={`/documents/${doc.id}`}>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs text-lens-700 hover:text-lens-800 hover:bg-lens-50 gap-1"
                              >
                                <ExternalLink className="h-3 w-3" />
                                <span>Detail</span>
                              </Button>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
