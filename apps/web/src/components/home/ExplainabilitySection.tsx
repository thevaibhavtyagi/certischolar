'use client';

import React from 'react';
import { cn } from '../../lib/utils';
import { CheckCircle2, FileCheck, ShieldCheck } from 'lucide-react';

interface RuleCondition {
  id: string;
  field: string;
  operator: string;
  threshold: string;
  extractedValue: string;
  status: 'passed' | 'checked' | 'flagged';
  evidenceSource: string;
}

const CONDITIONS: RuleCondition[] = [
  {
    id: 'c1',
    field: 'Annual Family Income',
    operator: 'LTE (≤)',
    threshold: '₹2,50,000 / year',
    extractedValue: '₹1,80,000',
    status: 'passed',
    evidenceSource: 'Income Certificate INC/2026/8941 · Tehsildar Datia',
  },
  {
    id: 'c2',
    field: 'Class XII Academic Aggregate',
    operator: 'GTE (≥)',
    threshold: '75.00%',
    extractedValue: '86.33% (518 / 600)',
    status: 'passed',
    evidenceSource: 'CBSE Marksheet 2024-SC-04182 · Recomputed Zero Variance',
  },
  {
    id: 'c3',
    field: 'Domicile State',
    operator: 'EQUALS (=)',
    threshold: 'NCT of Delhi',
    extractedValue: 'NCT of Delhi',
    status: 'passed',
    evidenceSource: 'DigiLocker Resident Depository Match',
  },
  {
    id: 'c4',
    field: 'Reservation Category',
    operator: 'IN',
    threshold: '["OBC-NCL", "EWS", "SC", "ST"]',
    extractedValue: 'OBC-NCL',
    status: 'passed',
    evidenceSource: 'Valid Non-Creamy Layer Certificate 2024-25',
  },
  {
    id: 'c5',
    field: 'Active Discrepancies Flag',
    operator: 'EQUALS (=)',
    threshold: '0 Unresolved',
    extractedValue: '0 Unresolved',
    status: 'passed',
    evidenceSource: 'Arithmetic & Officer Review Resolved',
  },
];

export function ExplainabilitySection({ className }: { className?: string }) {
  return (
    <section id="explainability" className={cn('py-20 bg-slate-50 border-b border-slate-200/80', className)}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-semibold mb-4">
            <span>Explainable Evaluation Engine</span>
            <span>·</span>
            <span className="font-mono">Module M8 &amp; M9</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-bold text-ink-900 tracking-tight">
            Every condition, with its result.
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed font-sans">
            Students and auditors never have to ask &ldquo;why was I rejected?&rdquo;
            CertiScholar evaluates rules top-down with transparent mathematical evidence.
          </p>
        </div>

        {/* Live Condition Tree Breakdown */}
        <div className="mt-12 max-w-4xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          {/* Card Top Title */}
          <div className="px-6 py-4 bg-ink-900 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-ink-800">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-lens-300 font-semibold">
                Scholarship Rule Evaluation
              </span>
              <h3 className="text-sm font-semibold text-white">
                Delhi Merit-cum-Means Post-Matric Scholarship (SCH-2026-DEL-01)
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-seal-900/80 text-seal-300 border border-seal-700/60 font-mono text-xs font-bold">
                ELIGIBLE · 5/5 PASSED
              </span>
            </div>
          </div>

          {/* Condition Evaluation Rows */}
          <div className="divide-y divide-slate-100">
            {CONDITIONS.map((cond, idx) => (
              <div
                key={cond.id}
                className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-slate-400 font-medium">#{idx + 1}</span>
                    <span className="font-bold text-slate-900 text-sm">{cond.field}</span>
                    <span className="px-1.5 py-0.2 rounded font-mono text-[10px] bg-slate-100 text-slate-600">
                      {cond.operator} {cond.threshold}
                    </span>
                  </div>
                  <p className="text-slate-500 text-[11px] flex items-center gap-1">
                    <FileCheck className="w-3.5 h-3.5 text-lens-600 shrink-0 inline" />
                    <span>Evidence: {cond.evidenceSource}</span>
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                  <div className="text-right">
                    <span className="block text-[10px] text-slate-400 font-mono">EXTRACTED VALUE</span>
                    <span className="font-mono font-bold text-ink-900 text-xs sm:text-sm">
                      {cond.extractedValue}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-mono text-xs font-bold bg-seal-50 text-seal-800 border border-seal-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-seal-600" />
                    <span>PASSED</span>
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Summary Footer */}
          <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="text-slate-600 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-seal-600 shrink-0" />
              <span>
                Atomic rule evaluation completed in <strong>42ms</strong>. Result signed with SHA-256 state stamp.
              </span>
            </div>
            <span className="font-mono text-slate-400 text-[11px]">Audit ID: AUD-SCH-DEL-2026-9481</span>
          </div>
        </div>
      </div>
    </section>
  );
}
