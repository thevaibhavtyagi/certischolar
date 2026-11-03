'use client';

import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog';
import { Badge } from '../ui/badge';
import { Progress } from '../ui/progress';
import { Button } from '../ui/button';
import {
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  HelpCircle,
  FileText,
  ShieldCheck,
  Award,
  Sparkles,
} from 'lucide-react';
import type {
  EvaluationResultItem,
  CriterionEvaluation,
  CriterionEvaluationStatus,
  OverallEligibilityStatus,
} from '@certischolar/shared';

interface ExplainableEligibilityModalProps {
  isOpen: boolean;
  onClose: () => void;
  scholarshipName: string;
  evaluation: EvaluationResultItem | null;
  onApply?: () => void;
  canApply?: boolean;
  isApplying?: boolean;
}

export function ExplainableEligibilityModal({
  isOpen,
  onClose,
  scholarshipName,
  evaluation,
  onApply,
  canApply = false,
  isApplying = false,
}: ExplainableEligibilityModalProps) {
  if (!evaluation) return null;

  const getStatusBadge = (status: OverallEligibilityStatus) => {
    switch (status) {
      case 'ELIGIBLE':
        return (
          <Badge className="bg-emerald-600 text-white hover:bg-emerald-700 px-3 py-1 flex items-center gap-1.5 text-sm font-semibold shadow-sm">
            <CheckCircle2 className="w-4 h-4" /> Eligible for Award
          </Badge>
        );
      case 'NOT_ELIGIBLE':
        return (
          <Badge className="bg-rose-600 text-white hover:bg-rose-700 px-3 py-1 flex items-center gap-1.5 text-sm font-semibold shadow-sm">
            <XCircle className="w-4 h-4" /> Not Eligible
          </Badge>
        );
      case 'NEEDS_REVIEW':
        return (
          <Badge className="bg-amber-600 text-white hover:bg-amber-700 px-3 py-1 flex items-center gap-1.5 text-sm font-semibold shadow-sm">
            <AlertTriangle className="w-4 h-4" /> Pending Human Review (M5)
          </Badge>
        );
      case 'NEEDS_VERIFICATION':
        return (
          <Badge className="bg-blue-600 text-white hover:bg-blue-700 px-3 py-1 flex items-center gap-1.5 text-sm font-semibold shadow-sm">
            <ShieldCheck className="w-4 h-4" /> Awaiting Authority Verification (M7)
          </Badge>
        );
      case 'INCOMPLETE':
      default:
        return (
          <Badge className="bg-slate-600 text-white hover:bg-slate-700 px-3 py-1 flex items-center gap-1.5 text-sm font-semibold shadow-sm">
            <Clock className="w-4 h-4" /> Incomplete / Missing Documents
          </Badge>
        );
    }
  };

  const getCriterionStatusIcon = (status: CriterionEvaluationStatus) => {
    switch (status) {
      case 'PASSED':
        return <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />;
      case 'FAILED':
        return <XCircle className="w-5 h-5 text-rose-500 shrink-0" />;
      case 'PENDING_REVIEW':
        return <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />;
      case 'PENDING_VERIFICATION':
        return <ShieldCheck className="w-5 h-5 text-blue-500 shrink-0" />;
      case 'MISSING_DATA':
      default:
        return <HelpCircle className="w-5 h-5 text-slate-400 shrink-0" />;
    }
  };

  const getCategoryColor = (cat: string) => {
    switch (cat) {
      case 'academic':
        return 'border-indigo-200 bg-indigo-50 text-indigo-700';
      case 'financial':
        return 'border-emerald-200 bg-emerald-50 text-emerald-700';
      case 'demographic':
        return 'border-purple-200 bg-purple-50 text-purple-700';
      case 'document':
        return 'border-amber-200 bg-amber-50 text-amber-700';
      default:
        return 'border-slate-200 bg-slate-50 text-slate-700';
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="border-b pb-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <DialogTitle className="text-xl font-bold flex items-center gap-2 text-slate-900">
                <Award className="w-6 h-6 text-indigo-600" />
                Explainable Eligibility Evaluation
              </DialogTitle>
              <DialogDescription className="text-slate-600 mt-1">
                Evaluation for <span className="font-semibold text-slate-800">{scholarshipName}</span> (Rules v{evaluation.rulesVersion})
              </DialogDescription>
            </div>
            {getStatusBadge(evaluation.overallStatus)}
          </div>
        </DialogHeader>

        {/* Score & Summary Card */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 my-2">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600" /> Eligibility Match Score
            </span>
            <span className="text-base font-bold text-slate-900">{evaluation.eligibilityScore}%</span>
          </div>
          <Progress value={evaluation.eligibilityScore} className="h-2.5 bg-slate-200" />

          <p className="text-xs text-slate-500 mt-3 leading-relaxed">
            {evaluation.overallStatus === 'ELIGIBLE' &&
              '🎉 You meet all mandatory academic, financial, and document verification criteria for this scholarship.'}
            {evaluation.overallStatus === 'NOT_ELIGIBLE' &&
              '❌ One or more mandatory criteria were not satisfied based on verified records.'}
            {evaluation.overallStatus === 'INCOMPLETE' &&
              '⚠️ Missing required documents or extracted parameters. Upload all required certificates to complete evaluation.'}
            {evaluation.overallStatus === 'NEEDS_REVIEW' &&
              '⏳ Academic marksheet or income certificates are currently pending review by a verification officer.'}
            {evaluation.overallStatus === 'NEEDS_VERIFICATION' &&
              '🔒 Document verification is actively processing through external authority adapter registries.'}
          </p>
        </div>

        {/* Criteria Breakdown */}
        <div className="space-y-3 my-2">
          <h4 className="text-sm font-semibold text-slate-800 uppercase tracking-wider flex items-center gap-2">
            <FileText className="w-4 h-4 text-slate-500" /> Criterion-Level Breakdown & Reasoning
          </h4>

          <div className="space-y-2.5">
            {evaluation.criteriaEvaluations.map((crit: CriterionEvaluation, idx: number) => (
              <div
                key={crit.criterionId ? `${crit.criterionId}-${idx}` : `crit-eval-${idx}`}
                className="border border-slate-200 bg-white rounded-lg p-3.5 shadow-sm hover:border-slate-300 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    {getCriterionStatusIcon(crit.status)}
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-slate-900 text-sm">{crit.name}</span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full border uppercase font-medium ${getCategoryColor(
                            crit.category
                          )}`}
                        >
                          {crit.category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {crit.explanation}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-md ${
                        crit.isSatisfied
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : crit.status === 'MISSING_DATA'
                          ? 'bg-slate-100 text-slate-600 border border-slate-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {crit.status}
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span className="truncate max-w-[320px]">
                    <strong className="text-slate-700">Source:</strong> {crit.dataSource}
                  </span>
                  <span>
                    <strong className="text-slate-700">Required:</strong> {crit.operator}{' '}
                    {Array.isArray(crit.targetValue)
                      ? crit.targetValue.join(', ')
                      : String(crit.targetValue)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Disclaimer Banner */}
        <div className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded p-2.5 my-2">
          <strong>Official Transparency Disclaimer:</strong> {evaluation.disclaimer}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>

          {evaluation.overallStatus === 'INCOMPLETE' && (
            <Button
              variant="outline"
              className="text-xs border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 font-semibold"
              onClick={() => {
                onClose();
                window.location.href = '/documents';
              }}
            >
              Upload Missing Documents →
            </Button>
          )}

          {canApply && onApply && (
            <Button
              onClick={onApply}
              disabled={isApplying}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium"
            >
              {isApplying ? 'Submitting Application...' : 'Apply for this Scholarship'}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
