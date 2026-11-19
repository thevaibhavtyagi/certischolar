'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, AlertTriangle, RefreshCw, Calculator, Info } from 'lucide-react';
import { Button } from '../ui/button';
import { useAcademicCalculation, useRecalculateAcademic } from '../../hooks/use-academic';
import type { ExtractedField } from '@certischolar/shared';

interface ConsistencyLedgerProps {
  documentId: string;
  fields: ExtractedField[];
  onSelectField?: (fieldName: string) => void;
}

export function ConsistencyLedger({
  documentId,
  fields,
  onSelectField,
}: ConsistencyLedgerProps) {
  const { data: calculationData, isLoading, refetch } = useAcademicCalculation(documentId);
  const recalculateMutation = useRecalculateAcademic();
  const [isTallyExpanded, setIsTallyExpanded] = useState<boolean>(true);

  // Derive client-side totals from extracted fields as immediate preview
  const subjectFields = fields.filter((f) => {
    const fn = f.fieldName.toLowerCase();
    return (
      (fn.includes('subject_') ||
        fn.includes('marks_') ||
        ['english', 'mathematics', 'physics', 'chemistry', 'computer_science', 'biology', 'hindi'].some(
          (sub) => fn.includes(sub)
        )) &&
      !fn.includes('total') &&
      !fn.includes('percentage')
    );
  });

  const parsedSubjects = subjectFields
    .map((f) => {
      const val = parseFloat(String(f.value || f.rawValue || '0').replace(/[^0-9.]/g, ''));
      return {
        fieldName: f.fieldName,
        label: f.label || f.fieldName.replace(/_/g, ' '),
        marks: isNaN(val) ? 0 : val,
        maxMarks: 100,
      };
    })
    .filter((s) => s.marks > 0);

  const clientRecomputedTotal = parsedSubjects.reduce((acc, s) => acc + s.marks, 0);
  const clientMaxTotal = parsedSubjects.length > 0 ? parsedSubjects.length * 100 : 0;
  const clientRecomputedPct =
    clientMaxTotal > 0 ? ((clientRecomputedTotal / clientMaxTotal) * 100).toFixed(2) : null;

  // Find printed total & percentage in fields
  const printedTotalField = fields.find((f) => {
    const fn = f.fieldName.toLowerCase();
    return fn.includes('total') && (fn.includes('obtained') || fn.includes('marks'));
  });
  const printedPctField = fields.find((f) => {
    const fn = f.fieldName.toLowerCase();
    return fn.includes('percentage') || fn.includes('aggregate');
  });

  const printedTotalVal = printedTotalField
    ? parseFloat(String(printedTotalField.value || printedTotalField.rawValue).replace(/[^0-9.]/g, ''))
    : null;
  const printedPctVal = printedPctField
    ? parseFloat(String(printedPctField.value || printedPctField.rawValue).replace(/[^0-9.]/g, ''))
    : null;

  // Authoritative server calculation or client fallback
  const calculatedValues = calculationData?.calculatedValues;
  const authoritativeTotal = calculatedValues?.totalMarksObtained ?? clientRecomputedTotal;
  const authoritativePct = calculatedValues?.calculatedPercentage ?? (clientRecomputedPct ? parseFloat(clientRecomputedPct) : null);

  const displayedPrintedTotal = printedTotalVal ?? authoritativeTotal;
  const displayedRecomputedTotal = authoritativeTotal;

  const totalMatches =
    displayedPrintedTotal !== null &&
    displayedRecomputedTotal !== null &&
    Math.abs(displayedPrintedTotal - displayedRecomputedTotal) < 0.01;

  const displayedPrintedPct = printedPctVal ?? authoritativePct;
  const displayedRecomputedPct = authoritativePct;

  const pctDiff =
    displayedPrintedPct !== null && displayedRecomputedPct !== null
      ? Math.abs(displayedPrintedPct - displayedRecomputedPct)
      : 0;
  const pctMatches = pctDiff <= 0.5; // Blueprint tolerance: 0.5 percentage points

  const handleRecalculate = async () => {
    try {
      await recalculateMutation.mutateAsync({ documentId, options: { force: true } });
      await refetch();
    } catch {
      // toast is handled in hook
    }
  };

  return (
    <div className="space-y-4 text-xs font-sans">
      {/* Header with Recalculate Trigger */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-indigo-600" />
          <h3 className="font-semibold text-ink-900 text-[13px]">Arithmetic check</h3>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleRecalculate}
          disabled={recalculateMutation.isPending || isLoading}
          className="h-7 px-2 text-[11px] text-slate-600 hover:text-ink-900 gap-1.5"
          title="Recalculate arithmetic consistency (M6)"
        >
          <RefreshCw className={`h-3 w-3 ${recalculateMutation.isPending ? 'animate-spin' : ''}`} />
          <span>Recalculate</span>
        </Button>
      </div>

      {/* Arithmetic Summary Table (Blueprint Page 76) */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden shadow-2xs">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-mono uppercase tracking-wider text-slate-500">
              <th className="py-2 px-3 font-medium">Item</th>
              <th className="py-2 px-3 font-medium text-right">Printed</th>
              <th className="py-2 px-3 font-medium text-right">Recomputed</th>
              <th className="py-2 px-3 font-medium text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-mono text-xs">
            {/* Total Marks Row */}
            <tr className="hover:bg-slate-50/60 transition-colors">
              <td className="py-2.5 px-3 font-sans font-medium text-ink-900">Total marks</td>
              <td className="py-2.5 px-3 text-right text-slate-700">
                {displayedPrintedTotal !== null ? displayedPrintedTotal : '—'}
              </td>
              <td className="py-2.5 px-3 text-right font-semibold text-ink-900">
                {displayedRecomputedTotal !== null ? displayedRecomputedTotal : '—'}
              </td>
              <td className="py-2.5 px-3 text-right">
                {totalMatches ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                    <Check className="h-3 w-3" />
                    <span>Matches</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                    <AlertTriangle className="h-3 w-3" />
                    <span>Discrepancy</span>
                  </span>
                )}
              </td>
            </tr>

            {/* Percentage Row */}
            <tr className="hover:bg-slate-50/60 transition-colors">
              <td className="py-2.5 px-3 font-sans font-medium text-ink-900">Percentage</td>
              <td className="py-2.5 px-3 text-right text-slate-700">
                {displayedPrintedPct !== null ? `${displayedPrintedPct.toFixed(2)}%` : '—'}
              </td>
              <td className="py-2.5 px-3 text-right font-semibold text-ink-900">
                {displayedRecomputedPct !== null ? `${displayedRecomputedPct.toFixed(2)}%` : '—'}
              </td>
              <td className="py-2.5 px-3 text-right">
                {pctMatches ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                    <Check className="h-3 w-3" />
                    <span>Matches</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                    <AlertTriangle className="h-3 w-3" />
                    <span>Differs by {pctDiff.toFixed(2)}%</span>
                  </span>
                )}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Blueprint Tolerance Notice */}
        <div className="p-2.5 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-600 flex items-start gap-1.5">
          <Info className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
          <span>
            Tolerance: <strong>0.5 percentage points</strong>. Source: subject marks as extracted or corrected.
            Matches are rendered in Indigo (audited/checked), strictly never Seal Green.
          </span>
        </div>
      </div>

      {/* Discrepancy Callout if percentage differs */}
      {!pctMatches && displayedPrintedPct !== null && displayedRecomputedPct !== null && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3 rounded-lg border border-amber-200 bg-amber-50/80 text-amber-900 text-xs space-y-1.5"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            <span>Arithmetic discrepancy detected</span>
          </div>
          <p className="text-[11px] leading-relaxed text-amber-800">
            Printed percentage ({displayedPrintedPct.toFixed(2)}%) disagrees with recomputed sum of subject marks ({displayedRecomputedPct.toFixed(2)}%).
            Please check the marks and correct any erroneous OCR fields before approving.
          </p>
        </motion.div>
      )}

      {/* Subject Marks Breakdown Tally */}
      {parsedSubjects.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => setIsTallyExpanded(!isTallyExpanded)}
              className="font-medium text-slate-700 hover:text-ink-900 flex items-center gap-1.5"
            >
              <span>Subject marks tally ({parsedSubjects.length} subjects)</span>
              <span className="text-[10px] text-slate-400">{isTallyExpanded ? '▲' : '▼'}</span>
            </button>
            <span className="font-mono text-slate-500 text-[11px]">
              {clientRecomputedTotal} / {clientMaxTotal}
            </span>
          </div>

          {isTallyExpanded && (
            <div className="pt-2 border-t border-slate-100 space-y-1.5 font-mono text-[11px]">
              {parsedSubjects.map((sub) => (
                <div
                  key={sub.fieldName}
                  onClick={() => onSelectField?.(sub.fieldName)}
                  className="flex items-center justify-between py-1 px-2 rounded hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  <span className="text-slate-600 font-sans truncate max-w-[200px]">
                    {sub.label}
                  </span>
                  <div className="flex items-center gap-2 text-slate-900">
                    <span className="font-semibold">{sub.marks}</span>
                    <span className="text-slate-400">/ {sub.maxMarks}</span>
                  </div>
                </div>
              ))}
              <div className="pt-2 border-t border-slate-200 flex items-center justify-between font-semibold text-xs text-ink-900">
                <span className="font-sans">Sum of marks</span>
                <span>
                  {clientRecomputedTotal} / {clientMaxTotal} ({clientRecomputedPct}%)
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
