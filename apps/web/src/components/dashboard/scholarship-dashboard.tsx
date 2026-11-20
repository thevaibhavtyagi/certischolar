'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Award,
  Sliders,
  Layers,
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
              <span>Scholarship schemes</span>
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
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ink-900">
                Document evidence archive
              </h2>
              <p className="text-xs text-slate-500">
                Institutional documents verified for active scholarship evaluations.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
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
                        <div className="font-semibold text-ink-900">{doc.originalFilename}</div>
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
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onOpenFields(doc)}
                          className="h-7 px-2.5 text-xs text-slate-700 hover:bg-slate-50"
                        >
                          Inspect M4/M6
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
