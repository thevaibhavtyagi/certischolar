'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  FileText,
  ShieldCheck,
  Clock,
  UploadCloud,
  AlertTriangle,
  ArrowRight,
  GraduationCap,
  Sparkles,
  Eye,
  Download,
  RotateCcw,
  Upload,
  Building2,
  CheckCircle2,
  FileCheck,
  ChevronRight,
  ExternalLink,
  Award,
} from 'lucide-react';
import { toast } from 'sonner';
import { useDocumentAccess } from '../../hooks/use-documents';
import { useResubmitDocument } from '../../hooks/use-review';
import { useRecommendations } from '../../hooks/use-recommendations';
import { useApplications } from '../../hooks/use-applications';
import { DocumentStatusBadge } from '../documents/document-status-badge';
import { ClassificationBadge } from '../documents/classification-badge';
import { VerificationStatusBadge } from '../verification/verification-status-badge';
import { EmptyState } from '../documents/empty-state';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Progress } from '../ui/progress';
import {
  DashboardMetricSkeleton,
  TableSkeleton,
  CardListSkeleton,
} from '../common/skeleton-loaders';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../ui/dialog';
import { formatBytes, formatDate } from '../../lib/utils';
import { DocumentStatus, type DocumentItem, type User } from '../../types';

interface StudentDashboardProps {
  user: User | null;
  documents: DocumentItem[];
  isLoading: boolean;
  onOpenOcr: (doc: DocumentItem) => void;
  onOpenFields: (doc: DocumentItem) => void;
  onOpenClassification: (doc: DocumentItem) => void;
  onOpenAcademic?: (doc: DocumentItem) => void;
  onOpenVerification?: (doc: DocumentItem) => void;
}

export function StudentDashboard({
  user,
  documents,
  isLoading,
  onOpenFields,
  onOpenVerification,
}: StudentDashboardProps) {
  const accessMutation = useDocumentAccess();
  const resubmitMutation = useResubmitDocument();
  const { recommendations, isLoading: isRecsLoading } = useRecommendations({ limit: 3 });
  const { data: appsData } = useApplications();
  const applications = appsData?.applications || [];

  const [resubmittingDoc, setResubmittingDoc] = useState<DocumentItem | null>(null);
  const [replacementFile, setReplacementFile] = useState<File | null>(null);

  const returnedDocuments = documents.filter(
    (d) => d.status === DocumentStatus.RETURNED_FOR_CORRECTION || (d as any).status === 'returned_for_correction'
  );

  const handleConfirmResubmit = async () => {
    if (!resubmittingDoc || !replacementFile) return;
    try {
      await resubmitMutation.mutateAsync({
        documentId: resubmittingDoc.id,
        file: replacementFile,
      });
      setResubmittingDoc(null);
      setReplacementFile(null);
    } catch {
      // handled in hook
    }
  };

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

  const totalCount = documents.length;

  const cleanCount = documents.filter(
    (d) =>
      d.status === DocumentStatus.STORED ||
      d.status === DocumentStatus.SCAN_CLEAN ||
      d.status === DocumentStatus.READY_FOR_OCR ||
      d.status === DocumentStatus.OCR_COMPLETE ||
      d.status === DocumentStatus.CLASSIFIED ||
      d.status === DocumentStatus.EXTRACTED ||
      d.status === DocumentStatus.PROCESSING_COMPLETE ||
      d.status === DocumentStatus.REVIEWED ||
      d.status === DocumentStatus.VERIFIED
  ).length;

  const inQuarantineCount = documents.filter(
    (d) =>
      d.status === DocumentStatus.QUARANTINED ||
      d.status === DocumentStatus.SCANNING ||
      d.status === DocumentStatus.UPLOADED ||
      d.status === DocumentStatus.OCR_PROCESSING ||
      d.status === DocumentStatus.CLASSIFYING ||
      d.status === DocumentStatus.EXTRACTING
  ).length;

  const reviewOrFlaggedCount = documents.filter(
    (d) =>
      d.status === DocumentStatus.REVIEW_PENDING ||
      d.status === DocumentStatus.SCAN_INFECTED ||
      d.status === DocumentStatus.SCAN_FAILED ||
      d.status === DocumentStatus.REJECTED
  ).length;

  // Document Readiness Checklist Calculation
  const marksheetDoc = documents.find(
    (d) => d.detectedCategory === 'academic_marksheet' || d.documentType === 'marksheet'
  );
  const incomeDoc = documents.find(
    (d) => d.detectedCategory === 'income_certificate' || d.documentType === 'income_certificate'
  );
  const identityDoc = documents.find(
    (d) => d.detectedCategory === 'identity_document' || d.documentType === 'identity'
  );

  const hasMarksheet = Boolean(marksheetDoc);
  const hasIncomeCert = Boolean(incomeDoc);
  const hasIdentity = Boolean(identityDoc);

  const checklistCount = (hasMarksheet ? 1 : 0) + (hasIncomeCert ? 1 : 0) + (hasIdentity ? 1 : 0);
  const readinessPct = Math.round((checklistCount / 3) * 100);

  // Application Pipeline Stepper Stage
  let activeStep = 1;
  if (totalCount > 0) activeStep = 2;
  if (cleanCount > 0) activeStep = 3;
  if (documents.some((d) => d.verificationStatus === 'VERIFIED' || d.status === DocumentStatus.VERIFIED || d.status === DocumentStatus.REVIEWED)) {
    activeStep = 4;
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Student Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-2.5 py-0.5 gap-1">
              <GraduationCap className="h-3.5 w-3.5" />
              Student Portal
            </Badge>
            <span className="text-xs text-slate-500 font-mono">{user?.email}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Welcome back, {user?.firstName || 'Scholar'}!
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Submit, track, and verify your scholarship credentials through our explainable OCR intake pipeline.
          </p>
        </div>

        <Link href="/documents/upload">
          <Button className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2 shadow-sm shrink-0">
            <UploadCloud className="h-4 w-4" />
            <span>Upload Document</span>
          </Button>
        </Link>
      </div>

      {/* Metric Cards Grid */}
      {isLoading ? (
        <DashboardMetricSkeleton />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-slate-200/80 shadow-xs hover:border-indigo-200 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-[13px] font-semibold text-slate-500 uppercase tracking-wider">
                My Submissions
              </CardTitle>
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                <FileText className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">{totalCount}</div>
              <p className="text-[13px] text-slate-500 mt-1">Total documents uploaded</p>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-xs hover:border-emerald-200 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-[13px] font-semibold text-slate-500 uppercase tracking-wider">
                Verified Clean
              </CardTitle>
              <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                <ShieldCheck className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-600">{cleanCount}</div>
              <p className="text-[13px] text-slate-500 mt-1">Passed ClamAV antivirus</p>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-xs hover:border-blue-200 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-[13px] font-semibold text-slate-500 uppercase tracking-wider">
                In Processing
              </CardTitle>
              <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                <Clock className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{inQuarantineCount}</div>
              <p className="text-[13px] text-slate-500 mt-1">OCR, classification & extraction</p>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-xs hover:border-amber-200 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-[13px] font-semibold text-slate-500 uppercase tracking-wider">
                Under Review
              </CardTitle>
              <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
                <AlertTriangle className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-amber-600">{reviewOrFlaggedCount}</div>
              <p className="text-[13px] text-slate-500 mt-1">Pending officer validation</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Application Progress Stepper */}
      <Card className="border-slate-200 shadow-xs bg-white overflow-hidden">
        <CardHeader className="py-3.5 px-5 bg-slate-50 border-b border-slate-200 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-indigo-600" />
              <span>Scholarship Application Pipeline Status</span>
            </CardTitle>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Live tracking through intake, OCR, consistency check, and rule evaluation
            </p>
          </div>
          <Link href="/timeline" className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1">
            <span>Detailed Audit Timeline</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent className="p-5">
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 text-center">
            {[
              { num: 1, label: 'Document Intake', desc: 'Upload & ClamAV Scan' },
              { num: 2, label: 'OCR & Extraction', desc: 'Confidence & Bounding Boxes' },
              { num: 3, label: 'Review & Verify', desc: 'Officer & Authority Check' },
              { num: 4, label: 'Rule Engine (M8)', desc: 'Condition Evaluation' },
              { num: 5, label: 'Scholarship Award', desc: 'Disbursal & Grant Decision' },
            ].map((step) => {
              const isPast = step.num < activeStep;
              const isCurrent = step.num === activeStep;
              return (
                <div
                  key={step.num}
                  className={`p-3 rounded-xl border transition-all ${
                    isPast
                      ? 'border-emerald-200 bg-emerald-50/40 text-emerald-900'
                      : isCurrent
                      ? 'border-indigo-500 bg-indigo-50/50 text-indigo-950 ring-2 ring-indigo-200'
                      : 'border-slate-200 bg-slate-50 text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-center mb-1.5">
                    <span
                      className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold ${
                        isPast
                          ? 'bg-emerald-600 text-white'
                          : isCurrent
                          ? 'bg-indigo-600 text-white animate-pulse'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {isPast ? <CheckCircle2 className="h-4 w-4" /> : step.num}
                    </span>
                  </div>
                  <span className="font-bold text-xs block">{step.label}</span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">{step.desc}</span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Applied Scholarships Status Alert Card */}
      {applications.length > 0 && (
        <Card className="border-slate-200/90 shadow-xs bg-gradient-to-r from-slate-900 to-indigo-950 text-white overflow-hidden rounded-2xl">
          <CardHeader className="py-3.5 px-5 border-b border-slate-800 flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-amber-400/20 text-amber-300">
                <Award className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-bold text-white flex items-center gap-2">
                  <span>My Scholarship Applications</span>
                  <Badge className="bg-indigo-500/30 text-indigo-200 border border-indigo-400/30 text-[10px] font-semibold">
                    {applications.length} Active
                  </Badge>
                </CardTitle>
              </div>
            </div>
            <Link
              href="/applications"
              className="text-xs text-indigo-300 hover:text-white font-semibold flex items-center gap-1 transition-colors"
            >
              <span>View Application Status Desk</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-4 sm:p-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {applications.slice(0, 2).map((app: any) => {
                const isAwarded = app.status === 'AWARDED';
                const grantVal = app.awardedAmount || app.grantAmount || app.scholarshipId?.grantAmount || 0;
                return (
                  <div
                    key={app.id || app._id}
                    className="p-3.5 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-between gap-3 hover:border-slate-600 transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-bold text-indigo-300 bg-indigo-950/80 border border-indigo-700/60 px-1.5 py-0.5 rounded">
                          {app.applicationNumber}
                        </span>
                        <Badge
                          className={`text-[10px] font-bold ${
                            isAwarded
                              ? 'bg-emerald-600 text-white'
                              : 'bg-amber-600 text-white'
                          }`}
                        >
                          {isAwarded ? 'Awarded' : 'Under Review'}
                        </Badge>
                      </div>
                      <h4 className="text-xs font-bold text-white truncate">
                        {app.scholarshipName || app.scholarshipId?.name || 'Scholarship Scheme'}
                      </h4>
                      <p className="text-[11px] text-slate-300">
                        Benefit:{' '}
                        <span className="font-bold font-mono text-emerald-400">
                          ₹{grantVal.toLocaleString('en-IN')}
                        </span>
                      </p>
                    </div>

                    <Link href="/applications">
                      <Button
                        size="sm"
                        className="h-8 text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-semibold gap-1 shrink-0"
                      >
                        <span>Status</span>
                        <ArrowRight className="h-3 w-3" />
                      </Button>
                    </Link>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Two Column Layout: Document Intake Checklist & Top Recommendations Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Intake Checklist */}
        <div className="lg:col-span-6 space-y-4">
          <Card className="border-slate-200 shadow-xs h-full flex flex-col justify-between">
            <CardHeader className="pb-3 border-b border-slate-100">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <FileCheck className="h-4 w-4 text-emerald-600" />
                    <span>Intake Readiness Checklist</span>
                  </CardTitle>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Essential documents required to qualify for scholarship matching
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className={`text-xs font-semibold ${
                    readinessPct === 100
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                      : 'bg-amber-50 text-amber-700 border-amber-300'
                  }`}
                >
                  {readinessPct}% Complete
                </Badge>
              </div>
              <Progress value={readinessPct} className="h-2 mt-2 bg-slate-100" />
            </CardHeader>

            <CardContent className="pt-4 divide-y divide-slate-100 flex-1">
              {/* 1. Academic Marksheet */}
              <div className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                      hasMarksheet ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {hasMarksheet ? <CheckCircle2 className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-slate-900 block truncate">1. Academic Marksheet</span>
                    <span className="text-[11px] text-slate-500 block truncate">
                      {marksheetDoc ? marksheetDoc.originalFilename : 'Class XII or Higher Education Marks'}
                    </span>
                  </div>
                </div>
                {hasMarksheet ? (
                  <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]">
                    Extracted
                  </Badge>
                ) : (
                  <Link href="/documents/upload">
                    <Button size="sm" variant="outline" className="h-7 text-xs border-indigo-200 text-indigo-700">
                      Upload
                    </Button>
                  </Link>
                )}
              </div>

              {/* 2. Income Certificate */}
              <div className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                      hasIncomeCert ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {hasIncomeCert ? <CheckCircle2 className="h-4 w-4" /> : <Building2 className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-slate-900 block truncate">2. Income Certificate</span>
                    <span className="text-[11px] text-slate-500 block truncate">
                      {incomeDoc ? incomeDoc.originalFilename : 'Revenue Department / Tahsildar Proof'}
                    </span>
                  </div>
                </div>
                {hasIncomeCert ? (
                  <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]">
                    Extracted
                  </Badge>
                ) : (
                  <Link href="/documents/upload">
                    <Button size="sm" variant="outline" className="h-7 text-xs border-indigo-200 text-indigo-700">
                      Upload
                    </Button>
                  </Link>
                )}
              </div>

              {/* 3. Government Identity */}
              <div className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                      hasIdentity ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {hasIdentity ? <CheckCircle2 className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-slate-900 block truncate">3. Identity Document</span>
                    <span className="text-[11px] text-slate-500 block truncate">
                      {identityDoc ? identityDoc.originalFilename : 'Aadhaar / Voter ID / Passport'}
                    </span>
                  </div>
                </div>
                {hasIdentity ? (
                  <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]">
                    Extracted
                  </Badge>
                ) : (
                  <Link href="/documents/upload">
                    <Button size="sm" variant="outline" className="h-7 text-xs border-indigo-200 text-indigo-700">
                      Upload
                    </Button>
                  </Link>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Scholarship Recommendations Preview */}
        <div className="lg:col-span-6 space-y-4">
          <Card className="border-slate-200 shadow-xs h-full flex flex-col justify-between">
            <CardHeader className="pb-3 border-b border-slate-100 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-purple-600" />
                  <span>Explainable Scholarship Matches (M9)</span>
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Automated rule evaluation against your verified academic dossier
                </p>
              </div>
              <Link href="/recommendations" className="text-xs text-purple-600 hover:text-purple-800 font-semibold flex items-center gap-1">
                <span>View All</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </CardHeader>

            <CardContent className="pt-4 flex-1">
              {isRecsLoading ? (
                <CardListSkeleton count={2} />
              ) : recommendations.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <Sparkles className="h-8 w-8 text-purple-300 mx-auto" />
                  <p className="text-xs font-semibold text-slate-700">No active scholarship matches yet</p>
                  <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                    Complete your marksheet and income certificate upload to trigger automated matching.
                  </p>
                  <Link href="/scholarships">
                    <Button size="sm" variant="outline" className="text-xs h-7 mt-2">
                      Browse All Schemes
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {recommendations.slice(0, 2).map((rec) => (
                    <div
                      key={rec.scholarshipId}
                      className="p-3.5 rounded-xl border border-purple-100 bg-purple-50/30 flex items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-slate-900 truncate">
                            {rec.scholarshipName}
                          </span>
                          <Badge className="bg-purple-600 text-white text-[10px]">
                            {rec.recommendationCategory.replace('_', ' ')}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-slate-600">
                          Benefit: <strong>₹{(rec.grantAmount || 50000).toLocaleString('en-IN')}</strong> / year
                        </p>
                        <p className="text-[10px] text-slate-500 truncate">
                          Code: {rec.scholarshipCode} · Confidence: {Math.round((rec.compositeScore || 0.95) * 100)}%
                        </p>
                      </div>

                      <Link href="/recommendations">
                        <Button size="sm" className="h-7 text-xs bg-purple-600 hover:bg-purple-700 text-white gap-1 shrink-0">
                          <span>Review</span>
                          <ExternalLink className="h-3 w-3" />
                        </Button>
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Returned for Correction Action Required Alert */}
      {returnedDocuments.length > 0 && (
        <div className="p-5 rounded-2xl bg-amber-50 border-2 border-amber-300 space-y-3 shadow-xs animate-in fade-in">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-sm sm:text-base">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
            <span>Action Required: {returnedDocuments.length} Document(s) Returned for Correction</span>
          </div>
          <p className="text-xs text-amber-800">
            A verification officer reviewed your submission and requested a replacement. Please inspect the feedback instructions below and upload a clear document.
          </p>
          <div className="space-y-2">
            {returnedDocuments.map((doc) => (
              <div
                key={doc.id}
                className="p-3 bg-white rounded-xl border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-xs text-slate-900">{doc.originalFilename}</span>
                    <Badge variant="destructive" className="text-[10px]">Action Required</Badge>
                  </div>
                  {(doc as any).returnInstructions && (
                    <p className="text-xs text-slate-600 bg-amber-50/70 p-2 rounded border border-amber-100">
                      <strong>Officer Instructions:</strong> {(doc as any).returnInstructions}
                    </p>
                  )}
                </div>
                <Button
                  size="sm"
                  onClick={() => setResubmittingDoc(doc)}
                  className="bg-amber-600 hover:bg-amber-700 text-white text-xs gap-1.5 shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Resubmit Document</span>
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Documents Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">My Uploaded Documents</h2>
            <p className="text-xs text-slate-500">Live processing status and extracted results</p>
          </div>
          <Link
            href="/documents"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
          >
            <span>View All Documents</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <Card className="border-slate-200/80 shadow-xs overflow-hidden">
          {isLoading ? (
            <TableSkeleton rows={4} columns={4} />
          ) : documents.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No documents uploaded yet"
              description="Upload your academic marksheet, income certificate, or identity proof to get started."
              actionHref="/documents/upload"
              actionText="Upload Document"
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {documents.slice(0, 8).map((doc) => (
                <div
                  key={doc.id}
                  className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors border-b last:border-b-0 border-slate-100"
                >
                  {/* Left: Document Info */}
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                    <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600 shrink-0 mt-0.5 sm:mt-0">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <p className="font-bold text-sm text-slate-900 truncate">
                          {doc.originalFilename}
                        </p>
                        {doc.detectedCategory && (
                          <ClassificationBadge category={doc.detectedCategory} />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-medium">
                        <span className="capitalize text-slate-700 bg-slate-100 px-2 py-0.5 rounded font-mono text-[11px]">
                          {(doc.documentType || 'document').replace('_', ' ')}
                        </span>
                        <span className="text-slate-300">•</span>
                        <span>{formatBytes(doc.fileSizeBytes || 0)}</span>
                        <span className="text-slate-300">•</span>
                        <span className="whitespace-nowrap">{formatDate(doc.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Center: Status & Verification Badges */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <DocumentStatusBadge status={doc.status} />
                    {doc.verificationStatus && (
                      <VerificationStatusBadge
                        status={doc.verificationStatus}
                        isSimulated={doc.verificationStatus === 'VERIFIED' && doc.status !== 'verified'}
                      />
                    )}
                  </div>

                  {/* Right: Clean, Functional Student Actions */}
                  <div className="flex items-center gap-2 shrink-0 self-start md:self-center">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleAccess(doc, 'view')}
                      className="h-8 px-2.5 text-xs text-slate-600 hover:text-indigo-600 hover:bg-indigo-50/50 gap-1"
                      title="Preview Original Document"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Preview</span>
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleAccess(doc, 'download')}
                      className="h-8 px-2.5 text-xs text-slate-600 hover:text-indigo-600 hover:bg-indigo-50/50 gap-1"
                      title="Download Original Document"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Download</span>
                    </Button>

                    {/* Extracted Fields Dossier */}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onOpenFields(doc)}
                      className="h-8 px-3 text-xs bg-slate-50 hover:bg-indigo-50 text-indigo-700 border-indigo-200 gap-1 rounded-lg"
                      title="View Extracted Fields with Bounding Boxes"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                      <span>Extracted Data</span>
                    </Button>

                    {/* External Verification Modal Trigger */}
                    {onOpenVerification && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onOpenVerification(doc)}
                        className="h-8 px-2 text-xs text-emerald-700 hover:bg-emerald-50 rounded-lg"
                        title="View Official Verification Certificate"
                      >
                        <Building2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Resubmission Modal */}
      {resubmittingDoc && (
        <Dialog open={Boolean(resubmittingDoc)} onOpenChange={(open) => !open && setResubmittingDoc(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <RotateCcw className="h-5 w-5 text-amber-600" />
                <span>Resubmit Replacement Document</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Uploading a replacement will update <strong>{resubmittingDoc.originalFilename}</strong>, reset its review status, and re-enqueue ClamAV security scan.
              </DialogDescription>
            </DialogHeader>

            {(resubmittingDoc as any).returnInstructions && (
              <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-900">
                <strong className="block mb-1">Officer Instructions:</strong>
                <p className="text-slate-700">{(resubmittingDoc as any).returnInstructions}</p>
              </div>
            )}

            <div className="space-y-3 py-2">
              <label className="block text-xs font-semibold text-slate-700">
                Select Replacement File (PDF, PNG, JPG - max 10MB)
              </label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => setReplacementFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer border border-slate-200 rounded-lg p-2"
              />
              {replacementFile && (
                <p className="text-xs text-slate-500">
                  Selected: <strong>{replacementFile.name}</strong> ({formatBytes(replacementFile.size)})
                </p>
              )}
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setResubmittingDoc(null);
                  setReplacementFile(null);
                }}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={!replacementFile || resubmitMutation.isPending}
                onClick={handleConfirmResubmit}
                className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5"
              >
                <Upload className="h-4 w-4" />
                <span>{resubmitMutation.isPending ? 'Uploading...' : 'Upload & Resubmit'}</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
