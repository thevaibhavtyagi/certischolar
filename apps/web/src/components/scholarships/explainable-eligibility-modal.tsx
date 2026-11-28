'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog';
import { Button } from '../ui/button';
import {
  CheckCircle2,
  AlertTriangle,
  FileText,
  ShieldCheck,
  ArrowRight,
  Check,
  Minus,
  Loader2,
  History,
  Info,
} from 'lucide-react';
import type {
  ApplicationStatus,
  EvaluationResultItem,
  CriterionEvaluation,
} from '@certischolar/shared';
import {
  buildDeterministicAuditId,
  formatCriterionValue,
  getEvaluationStatusSummary,
} from './evaluation-helpers';
import { formatAuditTimestamp } from '../../lib/format';

interface ExplainableEligibilityModalProps {
  isOpen: boolean;
  onClose: () => void;
  scholarshipName: string;
  evaluation: EvaluationResultItem | null | undefined;
  applicationStatus?: ApplicationStatus;
  applicationNumber?: string;
  isLoading?: boolean;
  onApply?: () => void;
  canApply?: boolean;
  isApplying?: boolean;
  roleMode?: 'student' | 'officer';
}

export function ExplainableEligibilityModal({
  isOpen,
  onClose,
  scholarshipName,
  evaluation,
  applicationStatus,
  applicationNumber,
  isLoading = false,
  onApply,
  canApply = false,
  isApplying = false,
  roleMode = 'student',
}: ExplainableEligibilityModalProps) {
  const [hasDeclared, setHasDeclared] = useState(false);

  React.useEffect(() => {
    if (!isOpen) {
      setHasDeclared(false);
    }
  }, [isOpen, scholarshipName]);

  if (isLoading || !evaluation) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-lg rounded-2xl bg-white border-slate-200 p-6">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl font-medium text-ink-900">
              {scholarshipName}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {applicationNumber
                ? `Application #${applicationNumber} · Explainable Rule Evaluation`
                : 'Explainable Rule Evaluation'}
            </DialogDescription>
          </DialogHeader>

          {isLoading ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-slate-500">
              <Loader2 className="h-6 w-6 animate-spin text-lens-600" />
              <p className="text-xs">Loading rule evaluation breakdown...</p>
            </div>
          ) : (
            <div className="py-6 space-y-4">
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs text-amber-900">
                  <p className="font-semibold">Rule evaluation record unavailable</p>
                  <p className="text-amber-800 leading-relaxed">
                    No deterministic evaluation breakdown was attached to this application yet.
                    {roleMode === 'officer'
                      ? ' You can re-evaluate rules from the officer inspection workspace.'
                      : ' Please check back shortly or contact your institutional scholarship desk.'}
                  </p>
                </div>
              </div>
              <div className="flex justify-end">
                <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    );
  }

  const summary = getEvaluationStatusSummary(evaluation, applicationStatus);
  const clampedScore = Math.max(0, Math.min(100, Number(evaluation.eligibilityScore ?? 0)));
  const auditId = buildDeterministicAuditId(evaluation, applicationNumber);
  const isSubmittedApplication = Boolean(applicationStatus);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto p-0 rounded-2xl bg-slate-50 border-slate-200">
        {/* Top Header */}
        <DialogHeader className="bg-white p-6 border-b border-slate-200/80 text-left space-y-0">
          <div className="flex flex-wrap items-start justify-between gap-4 pr-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider font-mono">
                  Why this result
                </span>
                {applicationNumber && (
                  <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                    {applicationNumber}
                  </span>
                )}
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${summary.pillClasses}`}
                >
                  {summary.pillLabel}
                </span>
              </div>
              <DialogTitle className="font-serif text-2xl font-medium text-ink-900 mt-1">
                {scholarshipName}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-0.5">
                Rules Version {evaluation.rulesVersion} · Evaluated with deterministic evidence
                {evaluation.evaluatedAt ? ` · ${formatAuditTimestamp(evaluation.evaluatedAt)}` : ''}
              </DialogDescription>
            </div>

            {/* Score Ring (Blueprint §6.7 p. 70) */}
            <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
              <div className="relative w-12 h-12 flex items-center justify-center">
                <svg className="w-12 h-12 -rotate-90">
                  <circle
                    cx="24"
                    cy="24"
                    r="20"
                    stroke="#E2E8F0"
                    strokeWidth="3.5"
                    fill="none"
                  />
                  <circle
                    cx="24"
                    cy="24"
                    r="20"
                    stroke={summary.ringStroke}
                    strokeWidth="3.5"
                    strokeDasharray={125.6}
                    strokeDashoffset={125.6 - (125.6 * clampedScore) / 100}
                    strokeLinecap="round"
                    fill="none"
                  />
                </svg>
                <span className="absolute font-mono text-sm font-bold text-ink-900">
                  {clampedScore}
                </span>
              </div>
              <div className="text-xs">
                <span className="font-semibold text-ink-900 block">Match Score</span>
                <span className="text-slate-400 text-[11px]">of 100 points</span>
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* Condition-by-Condition Rule Evaluation Table (Blueprint §6.7 p. 70 & User Image 2) */}
        <div className="p-6 space-y-4">
          <div className="bg-ink-900 text-white p-4 rounded-t-xl flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-lens-300 block font-mono">
                Scholarship Rule Evaluation
              </span>
              <h3 className="text-sm font-semibold text-slate-100">
                {scholarshipName}
              </h3>
            </div>
            <span className="text-xs font-mono font-medium px-2.5 py-1 rounded bg-white/10 text-slate-200 shrink-0">
              {summary.isEligibleOutcome
                ? `ELIGIBLE · ${summary.passedCount}/${summary.totalCount} PASSED`
                : `${summary.passedCount}/${summary.totalCount} PASSED`}
            </span>
          </div>

          <div className="bg-white border-x border-b border-slate-200 rounded-b-xl divide-y divide-slate-100 shadow-cs-1 overflow-hidden">
            {evaluation.criteriaEvaluations.map((crit: CriterionEvaluation, idx: number) => {
              const isMissing = crit.status === 'MISSING_DATA';
              const isPassed = crit.isSatisfied;
              const formattedTarget = Array.isArray(crit.targetValue)
                ? crit.targetValue.join(', ')
                : formatCriterionValue(crit.targetValue, crit);
              const formattedActual = isMissing
                ? null
                : crit.actualValue !== null && crit.actualValue !== undefined
                ? formatCriterionValue(crit.actualValue, crit)
                : 'Satisfied';

              return (
                <div key={crit.criterionId || idx} className="p-4 hover:bg-slate-50/70 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    {/* Left: Condition Name, Operator, Explanation & Evidence Citation */}
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs text-slate-400 font-semibold">
                          #{idx + 1}
                        </span>
                        <span className="font-semibold text-sm text-ink-900">
                          {crit.name}
                        </span>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200/80">
                          {crit.operator} {formattedTarget}
                        </span>
                      </div>

                      {crit.explanation && (
                        <p className="text-xs text-slate-600 pl-6 leading-relaxed">
                          {crit.explanation}
                        </p>
                      )}

                      {/* Evidence citation line (Blueprint §6.7 p. 70) */}
                      <p className="text-xs text-slate-500 flex items-center gap-1.5 pl-6">
                        <FileText className="h-3.5 w-3.5 text-lens-600 shrink-0" />
                        <span>Evidence: {crit.dataSource || 'Authority-verified marksheet record'}</span>
                      </p>
                    </div>

                    {/* Right: Extracted Value & Pass/Fail Badge */}
                    <div className="flex items-center gap-4 self-end sm:self-center shrink-0">
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-mono">
                          Extracted Value
                        </span>
                        <span className="font-mono text-xs font-semibold text-ink-900">
                          {isMissing ? (
                            <span className="text-slate-400 font-sans italic">Not provided</span>
                          ) : (
                            formattedActual
                          )}
                        </span>
                      </div>

                      {/* Outcome Badge */}
                      {isPassed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-md bg-seal-50 text-seal-700 border border-seal-200 min-w-[92px] justify-center">
                          <Check className="h-3.5 w-3.5" /> PASSED
                        </span>
                      ) : isMissing ? (
                        /* Non-fabrication rule: dashed grey, never red (Blueprint §6.7) */
                        <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 border border-dashed border-slate-300 min-w-[92px] justify-center">
                          <Minus className="h-3.5 w-3.5" /> Not provided
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200 min-w-[92px] justify-center">
                          <AlertTriangle className="h-3.5 w-3.5" /> Not met
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Atomic Rule Evaluation Audit Stamp */}
          <div className="bg-slate-100/80 border border-slate-200 rounded-lg p-3 space-y-1.5 text-[11px] text-slate-600">
            <div className="flex flex-wrap items-center justify-between font-mono gap-2">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-seal-600 shrink-0" />
                <span>Deterministic rule evaluation stamped against verified M5/M6/M7 records.</span>
              </span>
              <span className="text-slate-400">Audit ID: {auditId}</span>
            </div>
            {evaluation.disclaimer && (
              <p className="text-[11px] text-slate-500 flex items-start gap-1.5 font-sans">
                <Info className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                <span>{evaluation.disclaimer}</span>
              </p>
            )}
          </div>

          {/* Context-Aware Footer: Pre-check Submission Flow vs Submitted Application Summary */}
          {isSubmittedApplication ? (
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-600">
                {applicationStatus === 'AWARDED'
                  ? 'This application has been approved and awarded by the scholarship committee.'
                  : applicationStatus === 'REJECTED'
                  ? 'This application is closed. Final award allocation decisions rest with the scholarship committee.'
                  : 'Submitted for institutional review. This criteria breakdown reflects the snapshot evaluated for your dossier.'}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                {roleMode === 'student' && (evaluation.applicationId || applicationNumber) && (
                  <Link
                    href={
                      evaluation.applicationId
                        ? `/timeline?applicationId=${evaluation.applicationId}`
                        : '/timeline'
                    }
                  >
                    <Button variant="outline" size="sm" className="text-xs text-slate-700 border-slate-300 gap-1.5">
                      <History className="h-3.5 w-3.5" /> Audit Timeline
                    </Button>
                  </Link>
                )}
                <Button size="sm" onClick={onClose} className="text-xs bg-ink-900 hover:bg-ink-800 text-white">
                  Close
                </Button>
              </div>
            </div>
          ) : canApply ? (
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-cs-1 space-y-4">
              <h4 className="font-semibold text-sm text-ink-900 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-seal-600" />
                <span>Review &amp; Submit Application</span>
              </h4>
              <p className="text-xs text-slate-500">
                You meet all evaluated requirements for this program. Submit your verified credentials for committee selection.
              </p>

              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700 pt-1">
                <input
                  type="checkbox"
                  checked={hasDeclared}
                  onChange={(e) => setHasDeclared(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-lens-600 focus:ring-lens-500"
                />
                <span>
                  I confirm that the submitted academic marksheets and identity certificates are accurate, and I consent to state scholarship committee evaluation.
                </span>
              </label>

              <div className="flex justify-end pt-2">
                <Button
                  onClick={onApply}
                  disabled={!hasDeclared || isApplying}
                  className="bg-lens-600 hover:bg-lens-700 text-white font-medium text-xs h-9 px-5 gap-2"
                >
                  {isApplying ? 'Submitting Application...' : 'Submit Application'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-4">
              <p className="text-xs text-slate-600">
                You can apply once the required criteria are satisfied. Updating your document records may change this result.
              </p>
              <Link href="/documents/upload">
                <Button variant="outline" size="sm" className="text-xs text-lens-700 border-lens-300 hover:bg-lens-50 shrink-0">
                  Upload Documents
                </Button>
              </Link>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
