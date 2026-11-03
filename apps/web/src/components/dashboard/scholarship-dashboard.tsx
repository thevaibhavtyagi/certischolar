'use client';

import React from 'react';
import Link from 'next/link';
import {
  Award,
  BookOpen,
  Calculator,
  FileSpreadsheet,
  DollarSign,
  ShieldCheck,
  ArrowRight,
  Eye,
  Download,
  Building2,
  MoreVertical,
  FileText,
} from 'lucide-react';
import { toast } from 'sonner';
import { useDocumentAccess } from '../../hooks/use-documents';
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
  user,
  documents,
  isLoading,
  onOpenOcr,
  onOpenFields,
  onOpenClassification: _onOpenClassification,
  onOpenAcademic,
  onOpenVerification,
}: ScholarshipDashboardProps) {
  const accessMutation = useDocumentAccess();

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

  const marksheetCount = documents.filter(
    (d) => d.detectedCategory === 'academic_marksheet' || d.documentType === 'marksheet'
  ).length;

  const incomeCount = documents.filter(
    (d) => d.detectedCategory === 'income_certificate' || d.documentType === 'income_certificate'
  ).length;

  const identityCount = documents.filter(
    (d) => d.detectedCategory === 'identity_document' || d.documentType === 'identity'
  ).length;

  const consistencyFlaggedCount = documents.filter(
    (d) => d.extractionReviewReason === 'validation_failed' || d.status === DocumentStatus.REVIEW_PENDING
  ).length;

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-2.5 py-0.5 gap-1">
              <Award className="h-3.5 w-3.5" />
              Scholarship Officer Console
            </Badge>
            <span className="text-xs text-slate-500 font-mono">{user?.email}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Eligibility & Academic Verification Console
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Evaluate candidate documents, inspect recomputed percentage calculations, and monitor verified income certificates.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link href="/scholarships/triage">
            <Button className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2 shadow-sm">
              <Award className="h-4 w-4" />
              <span>Award & Triage Desk (M8)</span>
            </Button>
          </Link>
          <Link href="/documents">
            <Button variant="outline" className="border-slate-300 text-slate-700 gap-2">
              <BookOpen className="h-4 w-4" />
              <span>Candidate Records</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Metrics Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-slate-200/80 shadow-xs hover:border-blue-200 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Academic Marksheets
            </CardTitle>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <BookOpen className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">{marksheetCount}</div>
            <p className="text-xs text-slate-500 mt-1">Class XII & Degree marksheets</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-xs hover:border-emerald-200 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Income Certificates
            </CardTitle>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <DollarSign className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">{incomeCount}</div>
            <p className="text-xs text-slate-500 mt-1">Tahsildar family income proofs</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-xs hover:border-indigo-200 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Government ID Proofs
            </CardTitle>
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
              <ShieldCheck className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-indigo-600">{identityCount}</div>
            <p className="text-xs text-slate-500 mt-1">Aadhaar & identity records</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-xs hover:border-amber-200 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Discrepancies Caught
            </CardTitle>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <Calculator className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">{consistencyFlaggedCount}</div>
            <p className="text-xs text-slate-500 mt-1">Recomputed marks != printed %</p>
          </CardContent>
        </Card>
      </div>

      {/* Recomputation & Authenticity Guidance Banner */}
      <div className="rounded-xl bg-slate-900 text-white p-6 relative overflow-hidden shadow-sm border border-slate-800">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 text-xs font-semibold">
            <Calculator className="h-3.5 w-3.5" />
            <span>Automated Mark Recomputation Active (M4)</span>
          </div>
          <h3 className="text-lg font-bold">Explainable Academic Evaluation</h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            CertiScholar cross-checks candidate claimed percentages against recomputed subject totals. Whenever a printed percentage contradicts the arithmetic sum of subject marks, the document is intercepted and tagged with <code className="bg-slate-800 text-amber-300 px-1 py-0.5 rounded">validation_failed</code> for human officer arbitration before any scholarship can be awarded.
          </p>
        </div>
      </div>

      {/* Candidate Documents Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Extracted Candidate Documents</h2>
            <p className="text-xs text-slate-500">Structured data with bounding box coordinates</p>
          </div>
          <Link
            href="/documents"
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1"
          >
            <span>View All Records</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <Card className="border-slate-200/80 shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-slate-400">Loading candidate documents...</div>
          ) : documents.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No candidate documents found.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {documents.slice(0, 6).map((doc) => (
                <div
                  key={doc.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600 shrink-0">
                      <FileSpreadsheet className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-sm text-slate-900 truncate">
                          {doc.originalFilename}
                        </p>
                        {doc.detectedCategory && (
                          <ClassificationBadge category={doc.detectedCategory} />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 mt-1">
                        <span className="capitalize font-medium text-slate-600 whitespace-nowrap">
                          {(doc.documentType || 'document').replace('_', ' ')}
                        </span>
                        <span className="text-slate-300">•</span>
                        <span className="whitespace-nowrap">{formatBytes(doc.fileSizeBytes || 0)}</span>
                        <span className="text-slate-300">•</span>
                        <span className="whitespace-nowrap">{formatDate(doc.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Status & Verification Badges */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <DocumentStatusBadge status={doc.status} />
                    {doc.verificationStatus && (
                      <VerificationStatusBadge
                        status={doc.verificationStatus}
                        isSimulated={doc.verificationStatus === 'VERIFIED' && doc.status !== 'verified'}
                      />
                    )}
                  </div>

                  {/* Clean Actions for Scholarship Evaluator */}
                  <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onOpenFields(doc)}
                      className="h-8 px-3 text-xs text-blue-700 hover:bg-blue-50 border-blue-200 font-medium rounded-lg"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5 mr-1 text-blue-600" />
                      <span>Inspect Dossier</span>
                    </Button>

                    {onOpenAcademic && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onOpenAcademic(doc)}
                        className="h-8 px-2.5 text-xs text-indigo-700 bg-indigo-50/50 hover:bg-indigo-100 border-indigo-200 hidden sm:flex rounded-lg"
                        title="Academic Calculation & Consistency Report (M6)"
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
                        className="h-8 px-2.5 text-xs text-emerald-700 bg-emerald-50/50 hover:bg-emerald-100 border-emerald-200 hidden sm:flex rounded-lg"
                        title="Authorised Document Verification (M7)"
                      >
                        <Building2 className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                        <span>Authority</span>
                      </Button>
                    )}

                    {/* Secondary Actions Menu */}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 rounded-lg">
                          <MoreVertical className="h-4 w-4" />
                          <span className="sr-only">Actions</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem onClick={() => handleAccess(doc, 'view')} className="gap-2 cursor-pointer">
                          <Eye className="h-3.5 w-3.5 text-slate-500" />
                          <span>Preview Original</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleAccess(doc, 'download')} className="gap-2 cursor-pointer">
                          <Download className="h-3.5 w-3.5 text-slate-500" />
                          <span>Download Original</span>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => onOpenOcr(doc)} className="gap-2 cursor-pointer">
                          <FileText className="h-3.5 w-3.5 text-slate-500" />
                          <span>Raw OCR Text</span>
                        </DropdownMenuItem>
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
