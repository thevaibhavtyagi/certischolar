'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldCheck,
  Check,
  Info,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Textarea } from '../ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog';
import { LoadingSpinner } from '../common/loading-spinner';
import { useApplication, useDecideApplication } from '../../hooks/use-applications';
import { useScholarship } from '../../hooks/use-scholarships';
import { formatCurrency, formatIndianDate } from '../../lib/format';
import { ExplainableEligibilityModal } from './explainable-eligibility-modal';
import {
  formatCriterionValue,
  resolveApplicationEvaluation,
  resolveScholarshipId,
  resolveScholarshipMeta,
} from './evaluation-helpers';
import { Eye } from 'lucide-react';
import { toast } from 'sonner';

interface ApplicationDecisionWorkspaceProps {
  applicationId: string;
}

export function ApplicationDecisionWorkspace({
  applicationId,
}: ApplicationDecisionWorkspaceProps) {
  const { data: application, isLoading, refetch } = useApplication(applicationId);
  const decideMutation = useDecideApplication();

  const [confirmModalOpen, setConfirmModalOpen] = useState<boolean>(false);
  const [rejectModalOpen, setRejectModalOpen] = useState<boolean>(false);
  const [explainModalOpen, setExplainModalOpen] = useState<boolean>(false);
  const [officerNote, setOfficerNote] = useState<string>('');
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [isTokenFlying, setIsTokenFlying] = useState<boolean>(false);

  const scholId = resolveScholarshipId(application);
  const { data: scholarship } = useScholarship(scholId, Boolean(scholId));

  if (isLoading) {
    return (
      <div className="min-h-[500px] flex items-center justify-center bg-slate-50">
        <LoadingSpinner size="lg" text="Loading applicant dossier and atomic quota..." />
      </div>
    );
  }

  if (!application) {
    return (
      <div className="p-8 text-center space-y-3">
        <h2 className="text-base font-semibold text-ink-900">Application not found</h2>
        <Link href="/dashboard">
          <Button variant="outline" size="sm">
            Return to Awards Desk
          </Button>
        </Link>
      </div>
    );
  }

  // Quota numbers
  const totalPlaces = scholarship?.maxRecipients || 10;
  const placesLeft = Math.max(0, totalPlaces - (scholarship?.currentAwardedCount || 0));
  const isScarce = placesLeft <= 3;

  // Evaluation details resolved from normalized backend response or populated reference
  const evalResult = resolveApplicationEvaluation(application);
  const schMeta = resolveScholarshipMeta(application);
  const score = evalResult?.eligibilityScore ?? 0;
  const criteria = evalResult?.criteriaEvaluations || [];

  const categoryBuckets = ['academic', 'financial', 'identity', 'eligibility'].map((cat) => {
    const matching = criteria.filter((c: any) =>
      cat === 'identity'
        ? c.category === 'identity' || c.category === 'category' || c.category === 'residency'
        : cat === 'eligibility'
        ? c.category === 'eligibility' || c.category === 'document'
        : c.category === cat
    );
    const passed = matching.filter((c: any) => c.isSatisfied).length;
    const total = matching.length;
    const pct = total > 0 ? Math.round((passed / total) * 100) : 0;
    const labels: Record<string, string> = {
      academic: 'Academic Merit',
      financial: 'Financial Need',
      identity: 'Identity & Category',
      eligibility: 'Document Rules',
    };
    return {
      key: cat,
      label: labels[cat] || cat,
      passed,
      total,
      pct,
    };
  });

  const hasUnprovidedCondition = criteria.some((c: any) => c.status === 'MISSING_DATA' || c.actualValue === null);

  const handleConfirmAward = async () => {
    setIsTokenFlying(true);
    try {
      await decideMutation.mutateAsync({
        id: applicationId,
        input: {
          status: 'AWARDED',
          remarks: officerNote.trim() || undefined,
          awardedAmount: application.grantAmount || scholarship?.grantAmount || 60000,
        },
      });
      setConfirmModalOpen(false);
      await refetch();
      toast.success('Scholarship Award Confirmed', {
        description: `Reserved 1 place atomically. Allocation persisted.`,
      });
    } catch {
      // toast in hook
    } finally {
      setIsTokenFlying(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectionReason.trim()) return;
    try {
      await decideMutation.mutateAsync({
        id: applicationId,
        input: {
          status: 'REJECTED',
          rejectionReason: rejectionReason.trim(),
          remarks: officerNote.trim() || undefined,
        },
      });
      setRejectModalOpen(false);
      await refetch();
    } catch {
      // toast in hook
    }
  };

  const isAwarded = application.status === 'AWARDED';
  const isRejected = application.status === 'REJECTED';

  return (
    <div className="space-y-6 font-sans">
      {/* ============================================================== */}
      {/* HEADER BAR (Blueprint Page 79)                                 */}
      {/* ============================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="p-1.5 rounded-lg text-slate-500 hover:text-ink-900 hover:bg-slate-100 transition-colors"
            title="Back to Awards Desk"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold text-ink-900 tracking-tight">
                {application.studentName || 'Student Applicant'}
              </h1>
              {isAwarded ? (
                <Badge className="bg-seal-600 text-white font-mono text-[10px] uppercase">
                  Awarded (Committee)
                </Badge>
              ) : isRejected ? (
                <Badge className="bg-crimson-600 text-white font-mono text-[10px] uppercase">
                  Rejected
                </Badge>
              ) : (
                <Badge className="bg-lens-50 text-lens-700 border-lens-200 font-mono text-[10px] uppercase">
                  Eligible (Computed)
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              {application.scholarshipName || 'Merit-cum-Means Scholarship'} · {application.applicationNumber}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md">
            Grant: {formatCurrency(application.grantAmount || scholarship?.grantAmount || 60000)} / yr
          </span>
        </div>
      </div>

      {/* ============================================================== */}
      {/* MAIN 2-COLUMN WORKSPACE: Evidence & Scoring vs Award Decision   */}
      {/* ============================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Evidence Panel & Explainable Breakdown */}
        <div className="lg:col-span-2 space-y-6">
          {/* 1. Evidence & Source Signals Derived From Evaluation (Blueprint Page 79) */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="font-semibold text-xs text-ink-900">
                Evaluated Evidence &amp; Verification Sources
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                {criteria.length > 0 ? `${criteria.filter((c: any) => c.isSatisfied).length}/${criteria.length} Checks Met` : 'Awaiting Rule Evaluation'}
              </span>
            </div>

            {criteria.length === 0 ? (
              <div className="p-4 rounded-lg border border-dashed border-slate-200 bg-slate-50/50 text-xs text-slate-500 flex items-center justify-between gap-2">
                <span>No structured document evidence evaluation recorded yet.</span>
                <Link href="/documents">
                  <Button variant="outline" size="sm" className="h-7 text-[11px]">
                    Open Candidate Records
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {Array.from(
                  new Map(
                    criteria.map((c: any) => [
                      c.dataSource || c.category || c.name,
                      c,
                    ])
                  ).values()
                ).map((signal: any, idx: number) => {
                  const isMissing = signal.status === 'MISSING_DATA' || signal.actualValue === null || signal.actualValue === undefined;
                  const isSatisfied = Boolean(signal.isSatisfied);
                  return (
                    <div
                      key={signal.criterionId || idx}
                      className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50/60 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ShieldCheck className="h-4 w-4 text-lens-600 shrink-0" />
                        <div className="min-w-0">
                          <span className="font-medium text-slate-800 block truncate">
                            {signal.dataSource || signal.name}
                          </span>
                          <span className="text-[10.5px] font-mono text-slate-400 capitalize">
                            {signal.category || 'evidence'} signal
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] font-mono font-semibold shrink-0">
                        {isMissing ? (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 border border-dashed border-slate-300">
                            Not provided
                          </span>
                        ) : isSatisfied ? (
                          <span className="px-2 py-0.5 rounded bg-seal-100 text-seal-700 border border-seal-200">
                            Verified &amp; Met
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-crimson-50 text-crimson-700 border border-crimson-200">
                            Threshold Unmet
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. Explainable Rule Evaluation & Condition Breakdown */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <span className="font-semibold text-xs text-ink-900">
                Explainable scoring breakdown &amp; conditions
              </span>
              <div className="flex items-center gap-2.5">
                <span className="text-[11px] font-mono text-slate-500">
                  Score: <strong>{evalResult ? `${score} of 100` : 'Not evaluated'}</strong>
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setExplainModalOpen(true)}
                  className="h-7 px-2.5 text-[11px] border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                >
                  <Eye className="w-3 h-3 mr-1" /> Explainable Criteria
                </Button>
              </div>
            </div>

            {/* Category Pass Summary Mini Bars */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              {categoryBuckets.map((bucket) => (
                <div key={bucket.key} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-mono uppercase text-slate-500">{bucket.label}</div>
                  <div className="text-base font-mono font-semibold text-ink-900 mt-0.5">
                    {bucket.total > 0 ? `${bucket.passed} / ${bucket.total}` : '—'}
                  </div>
                  <div className="w-full bg-slate-200 h-1 rounded-full mt-1.5 overflow-hidden">
                    <div className="bg-lens-600 h-full" style={{ width: `${bucket.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>

            {/* Condition-by-Condition Explainability Table (Blueprint Page 79) */}
            <div className="rounded-lg border border-slate-200 overflow-hidden">
              {criteria.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No deterministic criterion evaluations recorded yet for this application.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-mono uppercase text-slate-500">
                      <th className="py-2 px-3 font-medium">Condition</th>
                      <th className="py-2 px-3 font-medium text-right">Extracted value</th>
                      <th className="py-2 px-3 font-medium text-right">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {criteria.map((c: any, idx: number) => {
                      const isMissing = c.status === 'MISSING_DATA' || c.actualValue === null || c.actualValue === undefined;
                      const formattedTarget = Array.isArray(c.targetValue)
                        ? c.targetValue.join(', ')
                        : formatCriterionValue(c.targetValue, c);
                      const formattedActual = isMissing ? null : formatCriterionValue(c.actualValue, c);

                      return (
                        <tr
                          key={c.criterionId || idx}
                          className={isMissing ? 'bg-amber-50/20 border-l-2 border-l-amber-400' : 'hover:bg-slate-50/60'}
                        >
                          <td className="py-2.5 px-3">
                            <div className="font-medium text-slate-800">{c.name}</div>
                            <div className="text-[10px] font-mono text-slate-400">
                              Required: {c.operator} {formattedTarget}
                            </div>
                          </td>

                          <td className="py-2.5 px-3 text-right font-mono">
                            {isMissing ? (
                              <span className="text-slate-400 italic">—</span>
                            ) : (
                              <span className="font-semibold text-ink-900">{formattedActual}</span>
                            )}
                          </td>

                          <td className="py-2.5 px-3 text-right">
                            {isMissing ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono border border-dashed border-slate-300 text-slate-500 bg-slate-50">
                                Not provided
                              </span>
                            ) : c.isSatisfied ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono">
                                <Check className="h-2.5 w-2.5" />
                                <span>Met</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-crimson-50 text-crimson-700 border border-crimson-200 font-mono">
                                <XCircle className="h-2.5 w-2.5" />
                                <span>Failed</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              <div className="p-2 bg-slate-50 border-t border-slate-200 text-[10px] font-mono text-slate-400 flex items-center gap-1.5">
                <Info className="h-3 w-3" />
                <span>Each row is mathematically evaluated against authoritative M5/M6/M7 inputs.</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (1 Col): Atomic Quota & Award Decision Panel (Blueprint Page 79) */}
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4 relative overflow-hidden">
            {/* Top Quota Gauge Metric */}
            <div className="pb-3 border-b border-slate-100 space-y-1">
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-semibold">
                Atomic Quota Status
              </div>
              <div className="flex items-baseline gap-2">
                <span className={`text-3xl font-mono font-bold ${isScarce ? 'text-amber-600' : 'text-ink-900'}`}>
                  {placesLeft}
                </span>
                <span className="text-xs font-mono text-slate-500">
                  of {totalPlaces} places left
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-snug">
                Awarding reserves 1 place atomically in the institutional allocation ledger.
              </p>
            </div>

            {/* Note for the Record (Blueprint Page 79: Optional) */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">
                Note for the record (Optional)
              </label>
              <Textarea
                placeholder="Committee review observations or notes..."
                value={officerNote}
                onChange={(e) => setOfficerNote(e.target.value)}
                disabled={isAwarded || isRejected}
                className="text-xs min-h-[80px] border-slate-300 focus:border-seal-600"
              />
            </div>

            {/* Decision Action Buttons */}
            {isAwarded ? (
              <div className="p-3 rounded-lg bg-seal-50 border border-seal-200 text-seal-900 text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-seal-600" />
                  <span>Scholarship Awarded</span>
                </div>
                <p className="text-[11px] text-seal-700">
                  Quota place locked. Notification dispatched to student and disbursement ledger.
                </p>
              </div>
            ) : isRejected ? (
              <div className="p-3 rounded-lg bg-crimson-50 border border-crimson-200 text-crimson-900 text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-semibold">
                  <XCircle className="h-4 w-4 text-crimson-600" />
                  <span>Application Rejected</span>
                </div>
                <p className="text-[11px] text-crimson-700">
                  Reason: {application.rejectionReason || 'Criteria thresholds not satisfied.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2 pt-1">
                {/* Primary: Award Scholarship (Seal green #0F7A4F) */}
                <Button
                  onClick={() => setConfirmModalOpen(true)}
                  disabled={placesLeft === 0 || decideMutation.isPending}
                  className="w-full h-9 bg-seal-600 hover:bg-seal-700 text-white font-semibold text-xs gap-2 shadow-cs-1"
                >
                  <Award className="h-4 w-4" />
                  <span>Award scholarship</span>
                </Button>

                {/* Secondary: Do Not Award */}
                <Button
                  variant="outline"
                  onClick={() => setRejectModalOpen(true)}
                  disabled={decideMutation.isPending}
                  className="w-full h-8 text-xs border-slate-300 text-slate-700 hover:bg-slate-50"
                >
                  <span>Do not award</span>
                </Button>
              </div>
            )}

            {/* Application History Log (Blueprint Page 79) */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="text-[10px] font-mono uppercase text-slate-400 font-semibold">
                Application History
              </div>
              <div className="space-y-1.5 text-[11px] font-sans text-slate-600">
                {application.reviewedAt && (
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-seal-600" />
                    <span>
                      {formatIndianDate(application.reviewedAt)} · Committee decision: {application.status}
                    </span>
                  </div>
                )}
                {evalResult?.evaluatedAt && (
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-lens-600" />
                    <span>
                      {formatIndianDate(evalResult.evaluatedAt)} · Deterministic evaluation ({score}% match)
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                  <span>
                    {formatIndianDate(application.submittedAt || application.createdAt)} · Application formally submitted
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ExplainableEligibilityModal
        isOpen={explainModalOpen}
        onClose={() => setExplainModalOpen(false)}
        scholarshipName={schMeta.name}
        evaluation={evalResult}
        applicationStatus={application.status}
        applicationNumber={application.applicationNumber}
        roleMode="officer"
      />

      {/* ============================================================== */}
      {/* CONFIRMATION DIALOG (Blueprint Page 79: Server Lock)           */}
      {/* ============================================================== */}
      <Dialog open={confirmModalOpen} onOpenChange={setConfirmModalOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-200 rounded-xl p-5 shadow-cs-3">
          <DialogHeader>
            <div className="flex items-center gap-2 text-seal-700 mb-1">
              <Award className="h-5 w-5" />
              <DialogTitle className="text-sm font-semibold text-ink-900">
                Award {application.scholarshipName || 'Scholarship'} to {application.studentName || 'Student'}?
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-slate-600 leading-relaxed">
              This reserves <strong>1 of {placesLeft} remaining places</strong> atomically. It cannot be undone from this screen.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 pt-2">
            {hasUnprovidedCondition && (
              <div className="p-2.5 rounded bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-[11px] leading-relaxed">
                  <strong>Missing Condition:</strong>{' '}
                  {criteria
                    .filter((c: any) => c.status === 'MISSING_DATA' || c.actualValue === null)
                    .map((c: any) => c.name)
                    .join(', ')}{' '}
                  not provided. Award decision rests on evaluated criteria.
                </p>
              </div>
            )}

            <div className="p-2.5 rounded bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
              <strong>Server Lock:</strong> The atomic seat allocation lock is committed immediately upon confirmation.
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmModalOpen(false)}
                className="text-xs h-8 text-slate-600"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmAward}
                disabled={decideMutation.isPending || isTokenFlying}
                className="text-xs h-8 bg-seal-600 hover:bg-seal-700 text-white font-medium shadow-cs-1"
              >
                {decideMutation.isPending || isTokenFlying ? 'Reserving...' : 'Confirm award'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* REJECT DIALOG */}
      <Dialog open={rejectModalOpen} onOpenChange={setRejectModalOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-200 rounded-xl p-5 shadow-cs-3">
          <DialogHeader>
            <div className="flex items-center gap-2 text-crimson-600 mb-1">
              <XCircle className="h-5 w-5" />
              <DialogTitle className="text-sm font-semibold text-ink-900">
                Reject Application?
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-slate-600">
              Record a formal rejection reason. This will update the student status and release any held reservation.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 pt-2">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-700">Rejection reason (Required)</label>
              <Textarea
                placeholder="Explain reason for rejection (e.g. income ceiling exceeded or quota capacity reached)..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="text-xs min-h-[80px] border-slate-300 focus:border-crimson-600"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setRejectModalOpen(false)}
                className="text-xs h-8 text-slate-600"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmReject}
                disabled={!rejectionReason.trim() || decideMutation.isPending}
                className="text-xs h-8 bg-crimson-600 hover:bg-crimson-700 text-white font-medium shadow-cs-1"
              >
                {decideMutation.isPending ? 'Rejecting...' : 'Confirm rejection'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
