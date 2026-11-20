'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  FileText,
  UploadCloud,
  AlertTriangle,
  Upload,
  ChevronRight,
  Sparkles,
  RotateCcw,
  Eye,
  Award,
} from 'lucide-react';
import { toast } from 'sonner';
import { useResubmitDocument } from '../../hooks/use-review';
import { useRecommendations } from '../../hooks/use-recommendations';
import { useApplications } from '../../hooks/use-applications';
import { useTimeline } from '../../hooks/use-timeline';
import { StatusChip } from '../domain/StatusChip';
import { TrustRail } from '../domain/TrustRail';
import { PipelineStrip } from '../domain/PipelineStrip';
import { getDocumentPresentation } from '../../lib/presentation';
import { formatCurrency, formatIndianDate } from '../../lib/format';
import { formatBytes } from '../../lib/utils';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../ui/dialog';
import { DocumentStatus, type DocumentItem, type User } from '../../types';

interface StudentDashboardProps {
  user: User | null;
  documents: DocumentItem[];
  isLoading?: boolean;
  onOpenOcr: (doc: DocumentItem) => void;
  onOpenFields: (doc: DocumentItem) => void;
  onOpenClassification: (doc: DocumentItem) => void;
  onOpenAcademic?: (doc: DocumentItem) => void;
  onOpenVerification?: (doc: DocumentItem) => void;
}

export function StudentDashboard({
  user,
  documents,
  onOpenFields,
}: StudentDashboardProps) {
  const resubmitMutation = useResubmitDocument();
  const { recommendations } = useRecommendations({ limit: 3 });
  const { data: appsData } = useApplications();
  const { events: timelineEvents } = useTimeline({ limit: 5 });
  const applications = appsData?.applications || [];

  const [resubmittingDoc, setResubmittingDoc] = useState<DocumentItem | null>(null);
  const [replacementFile, setReplacementFile] = useState<File | null>(null);
  const [selectedReturnedNote, setSelectedReturnedNote] = useState<DocumentItem | null>(null);

  // Identify returned documents or action required items
  const returnedDocuments = documents.filter(
    (d) =>
      d.status === DocumentStatus.RETURNED_FOR_CORRECTION ||
      (d as any).status === 'returned_for_correction'
  );

  const returnedDoc = returnedDocuments[0] || null;

  const handleConfirmResubmit = async () => {
    if (!resubmittingDoc || !replacementFile) return;
    try {
      await resubmitMutation.mutateAsync({
        documentId: resubmittingDoc.id,
        file: replacementFile,
      });
      setResubmittingDoc(null);
      setReplacementFile(null);
      toast.success('Document resubmitted successfully. It is now re-queued for security scanning.');
    } catch {
      // handled in hook
    }
  };

  // Time-aware greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const firstName = user?.firstName || 'Scholar';
  const primaryApplication = applications[0] || null;

  // Dynamically calculate pipeline stages based on real application & document lifecycle
  const pipelineCompletedStages = React.useMemo(() => {
    if (!primaryApplication) return [];
    const status = String(primaryApplication.status).toUpperCase();
    if (status === 'AWARDED') {
      return ['Secure', 'Read', 'Classify', 'Extract', 'Review', 'Check', 'Authority'] as const;
    }
    if (status === 'REJECTED') {
      return ['Secure', 'Read', 'Classify', 'Extract', 'Review'] as const;
    }
    const hasVerified = documents.some((d) => d.status === DocumentStatus.VERIFIED);
    const hasReviewed = documents.some((d) => d.status === DocumentStatus.REVIEWED);
    const hasExtracted = documents.some((d) => d.status === DocumentStatus.EXTRACTED);

    if (hasVerified) return ['Secure', 'Read', 'Classify', 'Extract', 'Review', 'Check'] as const;
    if (hasReviewed) return ['Secure', 'Read', 'Classify', 'Extract', 'Review'] as const;
    if (hasExtracted) return ['Secure', 'Read', 'Classify', 'Extract'] as const;
    if (documents.length > 0) return ['Secure', 'Read'] as const;
    return ['Secure'] as const;
  }, [primaryApplication, documents]);

  const pipelineCurrentStage = React.useMemo(() => {
    if (!primaryApplication) return 'Secure' as const;
    const hasVerified = documents.some((d) => d.status === DocumentStatus.VERIFIED);
    const hasReviewed = documents.some((d) => d.status === DocumentStatus.REVIEWED);
    const hasExtracted = documents.some((d) => d.status === DocumentStatus.EXTRACTED);

    if (hasVerified) return 'Authority' as const;
    if (hasReviewed) return 'Check' as const;
    if (hasExtracted) return 'Review' as const;
    if (documents.length > 0) return 'Classify' as const;
    return 'Read' as const;
  }, [primaryApplication, documents]);

  return (
    <div className="space-y-6">
      {/* 1. Header & Greeting (Blueprint §6.2 p. 64) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif text-ink-900 tracking-tight">
            {getGreeting()}, {firstName}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {returnedDoc
              ? 'One or more documents require your immediate attention.'
              : 'Here is where your scholarship application and credentials stand.'}
          </p>
        </div>

        <Link href="/documents/upload">
          <Button className="bg-lens-600 hover:bg-lens-700 text-white gap-2 shadow-cs-1">
            <UploadCloud className="h-4 w-4" />
            <span>Upload document</span>
          </Button>
        </Link>
      </div>

      {/* 2. Next Best Action Callout (Blueprint §6.2 p. 64) */}
      {returnedDoc ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 sm:p-5 text-ink-900 transition-all shadow-cs-1">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-amber-100 text-amber-800 rounded-lg shrink-0 mt-0.5">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-800 font-mono">
                    Action Needed
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-xs text-slate-600">
                    Uploaded {formatIndianDate(returnedDoc.createdAt)}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-ink-900">
                  Your {returnedDoc.documentType?.replace('_', ' ') || 'document'} was returned
                </h3>
                <p className="text-sm text-slate-700 italic border-l-2 border-amber-400 pl-3 py-0.5">
                  &ldquo;{(returnedDoc as any).reviewFeedback?.instructions || (returnedDoc as any).reviewFeedback?.reason || 'The bottom of the document is unclear or cropped. Please upload a clear, complete copy with all 4 corners visible.'}&rdquo;
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedReturnedNote(returnedDoc)}
                className="text-xs text-slate-700 border-slate-300 hover:bg-white"
              >
                See full note
              </Button>
              <Button
                size="sm"
                onClick={() => setResubmittingDoc(returnedDoc)}
                className="bg-lens-600 hover:bg-lens-700 text-white text-xs gap-1.5 shadow-cs-1"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload replacement</span>
              </Button>
            </div>
          </div>
        </div>
      ) : documents.length === 0 ? (
        <div className="rounded-xl border border-lens-200 bg-lens-50/60 p-4 sm:p-5 text-ink-900 shadow-cs-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-lens-100 text-lens-700 rounded-lg shrink-0">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-lens-700 font-mono">
                  Get Started
                </span>
                <h3 className="text-sm sm:text-base font-semibold text-ink-900 mt-0.5">
                  Upload your marksheet to unlock personalized scholarship recommendations
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  CertiScholar deterministically calculates eligibility against merit and need criteria.
                </p>
              </div>
            </div>

            <Link href="/documents/upload">
              <Button size="sm" className="bg-lens-600 hover:bg-lens-700 text-white text-xs gap-1.5 shrink-0 shadow-cs-1">
                <UploadCloud className="h-3.5 w-3.5" />
                <span>Upload marksheet</span>
              </Button>
            </Link>
          </div>
        </div>
      ) : null}

      {/* 3. Primary Application Card with PipelineStrip & TrustRail (Blueprint §6.2 p. 64) */}
      {primaryApplication ? (
        <Card className="border border-slate-200/90 shadow-cs-1 bg-white overflow-hidden rounded-xl">
          <CardHeader className="py-3.5 px-5 bg-slate-50/80 border-b border-slate-200/80 flex flex-row items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 font-semibold">
                Active Application
              </span>
              <CardTitle className="text-base font-bold text-ink-900">
                {primaryApplication.scholarshipName ||
                  (primaryApplication.scholarshipId as any)?.name ||
                  'Scholarship Application'}
              </CardTitle>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 hidden sm:inline">
                Updated {primaryApplication.updatedAt ? formatIndianDate(primaryApplication.updatedAt) : 'recently'}
              </span>
              <Badge className="bg-lens-50 text-lens-800 border-lens-200 text-xs font-semibold px-2.5 py-0.5">
                {primaryApplication.status === 'AWARDED'
                  ? 'Awarded'
                  : primaryApplication.status === 'REJECTED'
                  ? 'Rejected'
                  : 'Under Review'}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="p-5 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="text-sm text-slate-600">
                Submitted on{' '}
                <span className="font-semibold text-ink-900 font-mono">
                  {primaryApplication.createdAt
                    ? formatIndianDate(primaryApplication.createdAt)
                    : formatIndianDate(new Date())}
                </span>{' '}
                · Application #{' '}
                <span className="font-semibold text-ink-900 font-mono">
                  {primaryApplication.applicationNumber || 'APP-2026'}
                </span>
              </div>

              {/* Trust Rail Level Indicator */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 font-medium">Confidence Rail:</span>
                <TrustRail
                  tier={
                    documents.some((d) => d.status === DocumentStatus.VERIFIED)
                      ? 'Confirmed'
                      : documents.some((d) => d.status === DocumentStatus.REVIEWED || d.status === DocumentStatus.EXTRACTED)
                      ? 'Checked'
                      : 'Read'
                  }
                  size="sm"
                />
              </div>
            </div>

            {/* 7-Stage Pipeline Strip */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-medium">Verification & Eligibility Pipeline:</span>
                <span className="font-mono text-[11px] text-lens-700">
                  {documents.some((d) => d.status === DocumentStatus.VERIFIED)
                    ? 'Authority check completed'
                    : 'Stage: Human Review & Consistency'}
                </span>
              </div>
              <PipelineStrip
                currentStage={pipelineCurrentStage}
                completedStages={pipelineCompletedStages as any}
              />
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border border-dashed border-slate-200/90 shadow-cs-1 bg-white overflow-hidden rounded-xl">
          <CardContent className="p-6 text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
              <Award className="w-5 h-5 text-slate-400" />
            </div>
            <div>
              <h3 className="font-serif text-base font-semibold text-ink-900">
                No active scholarship applications
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto leading-relaxed">
                You haven&apos;t submitted any scholarship applications yet. Upload your credentials to evaluate eligibility and apply.
              </p>
            </div>
            <div className="pt-1">
              <Link href="/scholarships">
                <Button variant="outline" size="sm" className="text-xs text-lens-700 hover:text-lens-800 border-lens-200 hover:bg-lens-50/50 shadow-cs-1">
                  Explore scholarships
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 4. Your Documents (Rows, not tiles — Blueprint §6.2 p. 64) */}
      <Card className="border border-slate-200/90 shadow-cs-1 bg-white overflow-hidden rounded-xl">
        <CardHeader className="py-3.5 px-5 bg-slate-50/80 border-b border-slate-200/80 flex flex-row items-center justify-between">
          <div className="space-y-0.5">
            <CardTitle className="text-base font-bold text-ink-900">Your documents</CardTitle>
            <p className="text-xs text-slate-500">
              Uploaded academic credentials, proofs, and certificates.
            </p>
          </div>
          <Link
            href="/documents"
            className="text-xs font-semibold text-lens-700 hover:text-lens-800 flex items-center gap-1 transition-colors"
          >
            <span>View all ({documents.length})</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>

        <CardContent className="p-0 divide-y divide-slate-100">
          {documents.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No documents uploaded yet. Upload your marksheet to get started.
            </div>
          ) : (
            documents.slice(0, 4).map((doc) => {
              const presentation = getDocumentPresentation(doc);
              const isReturned =
                doc.status === DocumentStatus.RETURNED_FOR_CORRECTION ||
                (doc as any).status === 'returned_for_correction';

              return (
                <div
                  key={doc.id || (doc as any).publicId}
                  className={`p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    isReturned
                      ? 'bg-amber-50/40 hover:bg-amber-50/70'
                      : 'hover:bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`p-2 rounded-lg shrink-0 ${
                        isReturned
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-semibold text-ink-900 truncate">
                          {doc.originalFilename}
                        </h4>
                        <span className="text-[11px] font-mono text-slate-400">
                          {formatBytes(doc.fileSizeBytes || (doc as any).fileSize || 0)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {doc.documentType?.replace('_', ' ').toUpperCase() || 'DOCUMENT'} · Uploaded{' '}
                        {formatIndianDate(doc.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 sm:gap-4 shrink-0 justify-between sm:justify-end">
                    <StatusChip presentation={presentation} size="sm" />
                    <TrustRail tier={presentation.trustTier} size="sm" showLabels={false} />

                    {isReturned ? (
                      <Button
                        size="sm"
                        onClick={() => setResubmittingDoc(doc)}
                        className="bg-lens-600 hover:bg-lens-700 text-white text-xs gap-1.5 shadow-cs-1"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Upload again</span>
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onOpenFields(doc)}
                        className="text-xs text-slate-700 border-slate-300 hover:bg-white"
                      >
                        <Eye className="h-3.5 w-3.5 mr-1" />
                        <span>Details</span>
                      </Button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* 5. Best Matches & Recent Activity Grid (Blueprint §6.2 p. 64) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Best Matches (Top 3 Recommendations) */}
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-ink-900">Best matches</h3>
            <Link
              href="/recommendations"
              className="text-xs font-semibold text-lens-700 hover:text-lens-800 flex items-center gap-1 transition-colors"
            >
              <span>See all recommendations</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {documents.length === 0 ? (
            <Card className="border border-dashed border-slate-200/90 shadow-cs-1 bg-white rounded-xl p-6 text-center">
              <Sparkles className="w-6 h-6 text-slate-400 mx-auto mb-2" />
              <h4 className="text-xs font-bold text-ink-900">Unlock personalized matches</h4>
              <p className="text-[11px] text-slate-500 mt-1 max-w-xs mx-auto">
                Upload your marksheet to evaluate eligibility and calculate personalized match scores.
              </p>
              <div className="mt-3">
                <Link href="/documents/upload">
                  <Button size="sm" variant="outline" className="text-xs text-lens-700 border-lens-200 hover:bg-lens-50/50 shadow-cs-1">
                    Upload marksheet
                  </Button>
                </Link>
              </div>
            </Card>
          ) : recommendations.length === 0 ? (
            <Card className="border border-dashed border-slate-200/90 shadow-cs-1 bg-white rounded-xl p-6 text-center text-xs text-slate-500">
              No matching scholarships found.
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {recommendations.slice(0, 3).map((rec) => {
                const score = Math.round(rec.compositeScore || (rec as any).matchScore || 75);
                const grant = rec.grantAmount || 50000;
                const title = rec.scholarshipName || 'Merit Scholarship';
                const statusTag =
                  rec.recommendationCategory === 'STRONG_MATCH'
                    ? 'Eligible'
                    : rec.recommendationCategory === 'ALREADY_APPLIED'
                    ? 'Applied'
                    : rec.recommendationCategory === 'INCOMPLETE_DOCUMENTS'
                    ? 'Documents needed'
                    : '1 condition away';

                return (
                  <Card
                    key={rec.scholarshipId || (rec as any).id}
                    className="border border-slate-200/90 shadow-cs-1 bg-white hover:border-lens-300 transition-all rounded-xl p-4 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-lens-700">
                          {formatCurrency(grant)}
                        </span>
                        <Badge
                          className={`text-[10px] font-semibold px-2 py-0.2 ${
                            statusTag === 'Eligible'
                              ? 'bg-seal-50 text-seal-700 border-seal-200'
                              : statusTag === 'Applied'
                              ? 'bg-slate-100 text-slate-700 border-slate-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {statusTag}
                        </Badge>
                      </div>

                      <h4 className="text-xs font-bold text-ink-900 line-clamp-2">{title}</h4>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between mt-3">
                      <div className="text-[11px] text-slate-500">Match score</div>
                      <div className="flex items-center gap-1.5">
                        <div className="h-7 w-7 rounded-full border-2 border-lens-500 bg-lens-50 flex items-center justify-center font-mono text-xs font-bold text-lens-800">
                          {score}
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Right 1 Col: Recent Activity Feed (Blueprint §6.2 p. 64) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-ink-900">Recent activity</h3>
            <Link
              href="/timeline"
              className="text-xs font-semibold text-lens-700 hover:text-lens-800 flex items-center gap-1 transition-colors"
            >
              <span>Timeline</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <Card className="border border-slate-200/90 shadow-cs-1 bg-white rounded-xl p-4 divide-y divide-slate-100">
            {timelineEvents.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                No recent timeline activity.
              </div>
            ) : (
              timelineEvents.slice(0, 4).map((evt: any) => (
                <div key={evt.id || evt._id} className="py-2.5 first:pt-0 last:pb-0 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <h5 className="text-xs font-semibold text-ink-900 truncate">
                      {evt.title || evt.action?.replace(/_/g, ' ') || 'Document event recorded'}
                    </h5>
                    <span className="text-[10px] text-slate-400 font-mono shrink-0">
                      {evt.timestamp ? formatIndianDate(evt.timestamp) : 'recent'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">
                    {evt.description || `Event logged by ${evt.actorName || 'System'}`}
                  </p>
                </div>
              ))
            )}
          </Card>
        </div>
      </div>

      {/* Resubmit Dialog for Returned Document */}
      {resubmittingDoc && (
        <Dialog open={Boolean(resubmittingDoc)} onOpenChange={() => setResubmittingDoc(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-ink-900 flex items-center gap-2">
                <RotateCcw className="h-5 w-5 text-lens-600" />
                <span>Upload Replacement Document</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Replacing: <span className="font-semibold text-slate-700">{resubmittingDoc.originalFilename}</span>
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                <span className="font-bold block mb-1">Officer&apos;s Return Note:</span>
                {(resubmittingDoc as any).reviewFeedback?.instructions ||
                  (resubmittingDoc as any).reviewFeedback?.reason ||
                  'Please provide a complete, clear scan with all edges legible.'}
              </div>

              <div className="border-2 border-dashed border-slate-300 rounded-xl p-5 text-center space-y-2 hover:border-lens-500 transition-colors bg-slate-50/50">
                <input
                  type="file"
                  id="replacement-file-input"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setReplacementFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
                <label
                  htmlFor="replacement-file-input"
                  className="cursor-pointer block space-y-1.5"
                >
                  <UploadCloud className="h-8 w-8 text-lens-600 mx-auto" />
                  <span className="text-xs font-semibold text-ink-900 block">
                    {replacementFile ? replacementFile.name : 'Choose replacement file'}
                  </span>
                  <span className="text-[11px] text-slate-400 block font-mono">
                    PDF, JPG, or PNG up to 10MB
                  </span>
                </label>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setResubmittingDoc(null)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={!replacementFile || resubmitMutation.isPending}
                onClick={handleConfirmResubmit}
                className="bg-lens-600 hover:bg-lens-700 text-white text-xs gap-1.5"
              >
                {resubmitMutation.isPending ? 'Uploading...' : 'Submit replacement'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* View Returned Note Full Dialog */}
      {selectedReturnedNote && (
        <Dialog open={Boolean(selectedReturnedNote)} onOpenChange={() => setSelectedReturnedNote(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-ink-900 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>Verification Officer Feedback</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Document: {selectedReturnedNote.originalFilename}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-3 text-sm">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 space-y-1">
                <div className="text-xs font-bold text-amber-800">Review Decision: Returned for Correction</div>
                <p className="text-xs leading-relaxed">
                  {(selectedReturnedNote as any).reviewFeedback?.instructions ||
                    (selectedReturnedNote as any).reviewFeedback?.reason ||
                    'The document provided does not satisfy clarity requirements. Please re-scan and ensure all margins, signatures, and dates are visible.'}
                </p>
              </div>

              {(selectedReturnedNote as any).reviewFeedback?.flaggedFields && (
                <div className="text-xs text-slate-600 space-y-1">
                  <span className="font-semibold block">Specific fields flagged:</span>
                  <div className="flex flex-wrap gap-1">
                    {(selectedReturnedNote as any).reviewFeedback.flaggedFields.map((field: string) => (
                      <Badge key={field} variant="outline" className="text-[11px] font-mono">
                        {field}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                size="sm"
                onClick={() => {
                  setSelectedReturnedNote(null);
                  setResubmittingDoc(selectedReturnedNote);
                }}
                className="bg-lens-600 hover:bg-lens-700 text-white text-xs gap-1.5"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload replacement now</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
