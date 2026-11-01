'use client';

import React from 'react';
import Link from 'next/link';
import {
  FileCheck2,
  AlertTriangle,
  Tag,
  FileSpreadsheet,
  FileText,
  ShieldAlert,
  CheckCircle2,
  ArrowRight,
  Edit3,
  Eye,
  Download,
  UserCheck,
  Calculator,
  Building2,
  MoreVertical,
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

export function OfficerDashboard({
  user,
  documents,
  isLoading,
  onOpenOcr,
  onOpenFields,
  onOpenClassification,
  onOpenReview,
  onOpenAcademic,
  onOpenVerification,
}: OfficerDashboardProps) {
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
      Boolean(d.classificationReviewReason)
  );

  const pendingReviewCount = queueStats?.pendingCount ?? documents.filter(
    (d) => d.status === DocumentStatus.REVIEW_PENDING
  ).length;

  const typeMismatchCount = queueStats?.typeMismatchCount ?? documents.filter(
    (d) => d.classificationReviewReason === 'type_mismatch'
  ).length;

  const cleanExtractedCount = documents.filter(
    (d) => d.status === DocumentStatus.EXTRACTED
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

      {/* Authenticity Principle Banner */}
      <div className="p-4 bg-slate-900 text-white rounded-xl flex items-start gap-3 shadow-sm border border-slate-800">
        <ShieldAlert className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="text-xs leading-relaxed">
          <span className="font-semibold text-amber-300">EduRev Core Authenticity Mandate:</span>{' '}
          OCR and internal consistency checks do not prove document authenticity. Authenticity can only come from an authorised issuing authority or trusted credential source. The system presents output as extraction and consistency assessment, never as verified genuine, unless an authorised provider responds.
        </div>
      </div>

      {/* Human Review Queue Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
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
          <Link
            href="/documents"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
          >
            <span>View All Records</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <Card className="border-slate-200/80 shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-slate-400">Loading review queue...</div>
          ) : reviewQueue.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto" />
              <h3 className="font-semibold text-sm text-slate-800">Queue is Clear!</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                No documents currently require human review. All ingested documents have passed OCR, classification, and field validation.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {reviewQueue.map((doc) => (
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
                  <div className="flex items-center gap-2 shrink-0 self-start lg:self-center">
                    <Button
                      variant="default"
                      size="sm"
                      onClick={() => (onOpenReview ? onOpenReview(doc) : onOpenFields(doc))}
                      className="h-8 px-3 text-xs bg-amber-600 hover:bg-amber-700 text-white gap-1.5 shadow-xs font-semibold rounded-lg"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>Review Dossier</span>
                    </Button>

                    {onOpenAcademic && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onOpenAcademic(doc)}
                        className="h-8 px-2.5 text-xs text-indigo-700 hover:bg-indigo-50 border-indigo-200 hidden sm:flex"
                        title="Academic Calculation Audit (M6)"
                      >
                        <Calculator className="h-3.5 w-3.5 mr-1 text-indigo-600" />
                        <span>Math</span>
                      </Button>
                    )}

                    {onOpenVerification && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onOpenVerification(doc)}
                        className="h-8 px-2.5 text-xs text-emerald-700 hover:bg-emerald-50 border-emerald-200 hidden sm:flex"
                        title="Authorised Authority Verification (M7)"
                      >
                        <Building2 className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                        <span>Verify</span>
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
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem onClick={() => handleAccess(doc, 'view')} className="gap-2 cursor-pointer">
                          <Eye className="h-3.5 w-3.5 text-slate-500" />
                          <span>Preview Original</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleAccess(doc, 'download')} className="gap-2 cursor-pointer">
                          <Download className="h-3.5 w-3.5 text-slate-500" />
                          <span>Download Original</span>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => onOpenFields(doc)} className="gap-2 cursor-pointer">
                          <FileSpreadsheet className="h-3.5 w-3.5 text-indigo-500" />
                          <span>Inspect Fields (M4)</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => onOpenClassification(doc)} className="gap-2 cursor-pointer">
                          <Edit3 className="h-3.5 w-3.5 text-purple-500" />
                          <span>Override Category (M3)</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => onOpenOcr(doc)} className="gap-2 cursor-pointer">
                          <FileText className="h-3.5 w-3.5 text-slate-500" />
                          <span>Raw OCR Text (M2)</span>
                        </DropdownMenuItem>
                        {onOpenAcademic && (
                          <DropdownMenuItem onClick={() => onOpenAcademic(doc)} className="gap-2 cursor-pointer sm:hidden">
                            <Calculator className="h-3.5 w-3.5 text-indigo-500" />
                            <span>Math Calculations (M6)</span>
                          </DropdownMenuItem>
                        )}
                        {onOpenVerification && (
                          <DropdownMenuItem onClick={() => onOpenVerification(doc)} className="gap-2 cursor-pointer sm:hidden">
                            <Building2 className="h-3.5 w-3.5 text-emerald-500" />
                            <span>Authority Verification (M7)</span>
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
