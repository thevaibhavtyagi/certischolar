'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  FileCheck2,
  AlertTriangle,
  Tag,
  FileSpreadsheet,
  FileText,
  ShieldAlert,
  CheckCircle2,
  Eye,
  Download,
  UserCheck,
  Calculator,
  Building2,
  MoreVertical,
  Clock,
} from 'lucide-react';
import { toast } from 'sonner';
import { useDocumentAccess } from '../../hooks/use-documents';
import { useReviewQueueStats } from '../../hooks/use-review';
import { DocumentStatusBadge } from '../documents/document-status-badge';
import { ClassificationBadge } from '../documents/classification-badge';
import { VerificationStatusBadge } from '../verification/verification-status-badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import {
  DashboardMetricSkeleton,
  TableSkeleton,
} from '../common/skeleton-loaders';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { formatBytes, formatDate } from '../../lib/utils';
import { DocumentStatus, type DocumentItem, type User } from '../../types';

interface OfficerDashboardProps {
  user: User | null;
  documents: DocumentItem[];
  isLoading: boolean;
  onOpenOcr: (doc: DocumentItem) => void;
  onOpenFields: (doc: DocumentItem) => void;
  onOpenClassification: (doc: DocumentItem) => void;
  onOpenReview?: (doc: DocumentItem) => void;
  onOpenAcademic?: (doc: DocumentItem) => void;
  onOpenVerification?: (doc: DocumentItem) => void;
}

type TriageTab = 'all' | 'math_discrepancy' | 'type_mismatch' | 'low_confidence';

export function OfficerDashboard({
  user,
  documents,
  isLoading,
  onOpenOcr,
  onOpenFields: _onOpenFields,
  onOpenClassification,
  onOpenReview: _onOpenReview,
  onOpenAcademic,
  onOpenVerification,
}: OfficerDashboardProps) {
  const [activeTab, setActiveTab] = useState<TriageTab>('all');
  const accessMutation = useDocumentAccess();
  const { data: queueStats } = useReviewQueueStats();

  const handleAccess = async (doc: DocumentItem, type: 'view' | 'download') => {
    try {
      const res = await accessMutation.mutateAsync({
        documentId: doc.id,
        accessType: type,
      });
      const targetUrl = res?.accessUrl || (res as any)?.url;
      if (targetUrl) {
        if (type === 'download') {
          const link = document.createElement('a');
          link.href = targetUrl;
          link.setAttribute('download', doc.originalFilename);
          link.target = '_blank';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          toast.success(`Downloading ${doc.originalFilename}`);
        } else {
          window.open(targetUrl, '_blank', 'noopener,noreferrer');
        }
      } else {
        toast.error('Unable to retrieve access URL');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Access request failed');
    }
  };

  // Filter documents needing human officer intervention
  const reviewQueue = documents.filter(
    (d) =>
      d.status === DocumentStatus.REVIEW_PENDING ||
      d.status === DocumentStatus.REVIEW_IN_PROGRESS ||
      Boolean(d.classificationReviewReason) ||
      Boolean(d.extractionReviewReason)
  );

  // Filtered by triage tab
  const filteredQueue = reviewQueue.filter((doc) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'math_discrepancy') {
      return (
        doc.extractionReviewReason === 'validation_failed' ||
        (doc as any).extractionReviewReason?.includes('validation')
      );
    }
    if (activeTab === 'type_mismatch') {
      return doc.classificationReviewReason === 'type_mismatch';
    }
    if (activeTab === 'low_confidence') {
      return (
        doc.extractionReviewReason === 'low_confidence' ||
        (doc as any).extractionReviewReason?.includes('confidence')
      );
    }
    return true;
  });

  const mathDiscrepancyCount = reviewQueue.filter(
    (d) =>
      d.extractionReviewReason === 'validation_failed' ||
      (d as any).extractionReviewReason?.includes('validation')
  ).length;

  const typeMismatchCount = reviewQueue.filter(
    (d) => d.classificationReviewReason === 'type_mismatch'
  ).length;

  const lowConfidenceCount = reviewQueue.filter(
    (d) =>
      d.extractionReviewReason === 'low_confidence' ||
      (d as any).extractionReviewReason?.includes('confidence')
  ).length;

  const pendingReviewCount = queueStats?.pendingCount ?? reviewQueue.length;
  const cleanExtractedCount = documents.filter(
    (d) => d.status === DocumentStatus.EXTRACTED || d.status === DocumentStatus.REVIEWED || d.status === DocumentStatus.VERIFIED
  ).length;
  const totalDocumentsCount = documents.length;

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Officer Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge className="bg-amber-600 hover:bg-amber-700 text-white text-xs px-2.5 py-0.5 gap-1">
              <FileCheck2 className="h-3.5 w-3.5" />
              Verification Officer Console
            </Badge>
            <span className="text-xs text-slate-500 font-mono">{user?.email}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Human Review & Exception Queue
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Inspect flagged documents, reconcile arithmetic consistency discrepancies, and audit classification overrides.
          </p>
        </div>

        <div className="flex gap-2">
          <Link href="/documents?status=review_pending">
            <Button className="bg-amber-600 hover:bg-amber-700 text-white gap-2 shadow-sm shrink-0">
              <AlertTriangle className="h-4 w-4" />
              <span>Pending Reviews ({pendingReviewCount})</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Metrics Bar */}
      {isLoading ? (
        <DashboardMetricSkeleton />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Needs Human Review */}
          <Card className="border-amber-300 bg-amber-50/30 shadow-xs hover:border-amber-400 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold text-amber-800 uppercase tracking-wider">
                Needs Officer Review
              </CardTitle>
              <div className="p-2 bg-amber-100 text-amber-700 rounded-lg">
                <AlertTriangle className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-amber-800">{pendingReviewCount}</div>
              <p className="text-xs text-amber-700 mt-1">Low confidence or validation flags</p>
            </CardContent>
          </Card>

          {/* Category Mismatches */}
          <Card className="border-slate-200/80 shadow-xs hover:border-purple-200 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Category Mismatches
              </CardTitle>
              <div className="p-2 bg-purple-50 text-purple-600 rounded-lg">
                <Tag className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-purple-700">{typeMismatchCount}</div>
              <p className="text-xs text-slate-500 mt-1">Declared type differs from OCR</p>
            </CardContent>
          </Card>

          {/* Clean Extracted */}
          <Card className="border-slate-200/80 shadow-xs hover:border-emerald-200 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Verified & Extracted
              </CardTitle>
              <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                <CheckCircle2 className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-emerald-700">{cleanExtractedCount}</div>
              <p className="text-xs text-slate-500 mt-1">Passed M1–M4 automated pipeline</p>
            </CardContent>
          </Card>

          {/* Total Handled */}
          <Card className="border-slate-200/80 shadow-xs hover:border-indigo-200 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Total Ingested
              </CardTitle>
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                <FileText className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-slate-900">{totalDocumentsCount}</div>
              <p className="text-xs text-slate-500 mt-1">Total documents in database</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Two Column Layout: Issuing Registry Health & Mandate Notice */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 p-4 bg-slate-900 text-white rounded-2xl flex items-start gap-3.5 shadow-sm border border-slate-800">
          <ShieldAlert className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed space-y-1">
            <div className="font-bold text-amber-300 uppercase tracking-wider text-[11px]">
              EduRev Core Authenticity Mandate (P12 Section 2)
            </div>
            <p className="text-slate-300">
              OCR and internal consistency checks do <em>not</em> prove document authenticity. Authenticity can only originate from an authorized issuing authority or trusted credential source. The system presents output as extraction and consistency assessment, never as verified genuine, unless an authorized provider responds.
            </p>
          </div>
        </div>

        <div className="lg:col-span-4 p-4 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-2">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
            Authority Registry Status
          </span>
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">DigiLocker NAD:</span>
              <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200">
                Online (Sim/Active)
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">CBSE Registry:</span>
              <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200">
                Online (Sim/Active)
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">State Revenue e-District:</span>
              <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200">
                Online (Sim/Active)
              </Badge>
            </div>
          </div>
        </div>
      </div>

      {/* Human Review Queue Table & Triage Tabs */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <span>Priority Exception & Review Queue</span>
              {reviewQueue.length > 0 && (
                <Badge variant="destructive" className="text-xs">
                  {reviewQueue.length} Flagged
                </Badge>
              )}
            </h2>
            <p className="text-xs text-slate-500">
              Documents requiring manual validation before downstream eligibility processing
            </p>
          </div>

          {/* Interactive Triage Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg text-xs self-start sm:self-center">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1 rounded-md font-medium transition-colors ${
                activeTab === 'all'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({reviewQueue.length})
            </button>
            <button
              onClick={() => setActiveTab('math_discrepancy')}
              className={`px-3 py-1 rounded-md font-medium transition-colors ${
                activeTab === 'math_discrepancy'
                  ? 'bg-white text-rose-700 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-rose-700'
              }`}
            >
              Math Flags ({mathDiscrepancyCount})
            </button>
            <button
              onClick={() => setActiveTab('type_mismatch')}
              className={`px-3 py-1 rounded-md font-medium transition-colors ${
                activeTab === 'type_mismatch'
                  ? 'bg-white text-purple-700 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-purple-700'
              }`}
            >
              Type Mismatch ({typeMismatchCount})
            </button>
            <button
              onClick={() => setActiveTab('low_confidence')}
              className={`px-3 py-1 rounded-md font-medium transition-colors ${
                activeTab === 'low_confidence'
                  ? 'bg-white text-amber-700 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-amber-700'
              }`}
            >
              Low Conf ({lowConfidenceCount})
            </button>
          </div>
        </div>

        <Card className="border-slate-200/80 shadow-xs overflow-hidden">
          {isLoading ? (
            <TableSkeleton rows={4} columns={5} />
          ) : filteredQueue.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto" />
              <h3 className="font-semibold text-sm text-slate-800">
                {activeTab === 'all' ? 'Queue is Clear!' : 'No items match this filter'}
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {activeTab === 'all'
                  ? 'No documents currently require human review. All ingested documents have passed automated extraction and validation.'
                  : 'No documents currently flagged under this specific category.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredQueue.map((doc) => {
                const isOver24h =
                  doc.createdAt &&
                  Date.now() - new Date(doc.createdAt).getTime() > 24 * 60 * 60 * 1000;

                return (
                  <div
                    key={doc.id}
                    className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-slate-900">
                          {doc.originalFilename}
                        </span>
                        <DocumentStatusBadge status={doc.status} />
                        {doc.verificationStatus && (
                          <VerificationStatusBadge
                            status={doc.verificationStatus}
                            isSimulated={doc.verificationStatus === 'VERIFIED' && doc.status !== 'verified'}
                          />
                        )}
                        {doc.detectedCategory && (
                          <ClassificationBadge
                            category={doc.detectedCategory}
                            mismatchDetected={doc.classificationReviewReason === 'type_mismatch'}
                            reviewReason={doc.classificationReviewReason}
                          />
                        )}
                        {isOver24h && (
                          <Badge variant="outline" className="text-[10px] bg-rose-50 text-rose-700 border-rose-300 gap-1">
                            <Clock className="h-3 w-3" />
                            <span>SLA Waiting &gt;24h</span>
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-slate-500 font-mono">ID: {doc.id}</span>
                        <span className="text-slate-300">•</span>
                        <span className="text-slate-500">Type: {doc.documentType}</span>
                        <span className="text-slate-300">•</span>
                        <span className="text-slate-500">{formatBytes(doc.fileSizeBytes || 0)}</span>
                        <span className="text-slate-300">•</span>
                        <span className="text-slate-500">{formatDate(doc.createdAt)}</span>
                      </div>

                      {/* Flag / Discrepancy Reason Callout */}
                      {(doc.extractionReviewReason || doc.classificationReviewReason) && (
                        <div className="p-2 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                          <span>
                            <strong>Flag Reason:</strong>{' '}
                            {doc.extractionReviewReason === 'validation_failed'
                              ? 'Arithmetic Discrepancy detected (Printed total marks / percentage mismatch)'
                              : doc.classificationReviewReason === 'type_mismatch'
                              ? `Declared type (${doc.documentType}) disagrees with detected category (${doc.detectedCategory})`
                              : doc.extractionReviewReason || doc.classificationReviewReason}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Clean, Organized Actions for Verification Officer */}
                    <div className="flex items-center flex-wrap gap-2 shrink-0 self-start lg:self-center">
                      <Link href={`/documents/${doc.id}/review`}>
                        <Button
                          variant="default"
                          size="sm"
                          className="h-8 px-3 text-xs bg-lens-600 hover:bg-lens-700 text-white gap-1.5 shadow-xs font-semibold rounded-lg"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>Review Workspace</span>
                        </Button>
                      </Link>

                      {onOpenVerification && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onOpenVerification(doc)}
                          className="h-8 px-2.5 text-xs text-emerald-700 hover:bg-emerald-50 border-emerald-200 flex items-center font-medium"
                          title="Authorised Authority Verification (M7)"
                        >
                          <Building2 className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                          <span>Verify</span>
                        </Button>
                      )}

                      {onOpenAcademic && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onOpenAcademic(doc)}
                          className="h-8 px-2.5 text-xs text-indigo-700 hover:bg-indigo-50 border-indigo-200 flex items-center"
                          title="Academic Calculation Audit (M6)"
                        >
                          <Calculator className="h-3.5 w-3.5 mr-1 text-indigo-600" />
                          <span>Math</span>
                        </Button>
                      )}

                      {/* Secondary Actions Dropdown */}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 rounded-lg">
                            <MoreVertical className="h-4 w-4" />
                            <span className="sr-only">Actions</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56">
                          {onOpenVerification && (
                            <DropdownMenuItem onClick={() => onOpenVerification(doc)} className="gap-2 cursor-pointer text-emerald-700 font-medium">
                              <Building2 className="h-4 w-4 text-emerald-600" />
                              <span>Authorised Verification (M7)</span>
                            </DropdownMenuItem>
                          )}
                          {onOpenAcademic && (
                            <DropdownMenuItem onClick={() => onOpenAcademic(doc)} className="gap-2 cursor-pointer text-indigo-700">
                              <Calculator className="h-4 w-4 text-indigo-600" />
                              <span>Academic Calculation (M6)</span>
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => handleAccess(doc, 'view')} className="gap-2 cursor-pointer">
                            <Eye className="h-4 w-4 text-slate-500" />
                            <span>Preview Document</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleAccess(doc, 'download')} className="gap-2 cursor-pointer">
                            <Download className="h-4 w-4 text-slate-500" />
                            <span>Download File</span>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => onOpenOcr(doc)} className="gap-2 cursor-pointer">
                            <FileSpreadsheet className="h-4 w-4 text-slate-500" />
                            <span>View OCR Raw Text</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => onOpenClassification(doc)} className="gap-2 cursor-pointer">
                            <Tag className="h-4 w-4 text-slate-500" />
                            <span>Edit Taxonomy</span>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
