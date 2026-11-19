'use client';

import React, { useState } from 'react';
import { cn } from '../../lib/utils';

type RoleKey = 'student' | 'verifier' | 'scholarship' | 'admin';

interface RoleShowcaseData {
  title: string;
  subtitle: string;
  persona: string;
  screenLabel: string;
  summary: string;
}

const ROLES: Record<RoleKey, RoleShowcaseData> = {
  student: {
    title: 'Students',
    subtitle: 'Know where you stand',
    persona: 'Applicant perspective',
    screenLabel: 'Student home (/dashboard)',
    summary:
      'See immediately if a document was returned with the officer’s note, follow the 7-stage pipeline, and inspect why each scholarship fits.',
  },
  verifier: {
    title: 'Verification officers',
    subtitle: 'Review at speed',
    persona: 'Reviewer perspective',
    screenLabel: 'Review workspace (/documents/:id/review)',
    summary:
      'Open reason-sorted queues, inspect normalised evidence boxes tethered to extracted fields, and commit audited inline corrections.',
  },
  scholarship: {
    title: 'Scholarship officers',
    subtitle: 'Decide with evidence',
    persona: 'Committee perspective',
    screenLabel: 'Awards desk (/dashboard)',
    summary:
      'See remaining places from the atomic quota counter, check mandatory rules and evidence depth on one row, and award without race conditions.',
  },
  admin: {
    title: 'Administrators',
    subtitle: 'Govern and audit',
    persona: 'Institutional governance',
    screenLabel: 'Governance & audit (/admin)',
    summary:
      'Watch median pipeline time against the 60 s target, inspect the append-only audit trail, and test no-code rules before publishing.',
  },
};

export function RolePerspectivesSection({ className }: { className?: string }) {
  const [activeRole, setActiveRole] = useState<RoleKey>('student');
  const active = ROLES[activeRole];

  return (
    <section id="roles" className={cn('max-w-[1200px] mx-auto px-6 py-14 sm:py-20 select-none', className)}>
      <div className="mb-8">
        <h2 className="font-serif-brand text-[30px] sm:text-[34px] leading-[1.15] font-medium text-ink-900">
          Built for four kinds of work
        </h2>
        <p className="text-[14.5px] text-slate-500 mt-2 max-w-2xl">
          Each role arrives with a different question, so each role gets a home built around its primary object — never one KPI template with different numbers.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 5 Columns: Four Role Selector Cards */}
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
          {(Object.keys(ROLES) as RoleKey[]).map((key) => {
            const role = ROLES[key];
            const isSel = key === activeRole;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveRole(key)}
                className={cn(
                  'text-left p-4 rounded-xl border transition-all duration-150',
                  isSel
                    ? 'bg-white border-lens-600 ring-2 ring-lens-600/20 shadow-cs-2'
                    : 'bg-white border-slate-200 hover:border-slate-300 shadow-cs-1 hover:bg-slate-50/50'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[15px] text-ink-900">{role.title}</span>
                  <span
                    className={cn(
                      'text-[12px] font-medium flex items-center gap-1',
                      isSel ? 'text-lens-700 font-semibold' : 'text-slate-400'
                    )}
                  >
                    {isSel ? 'Viewing' : 'Inspect →'}
                  </span>
                </div>
                <div className="text-[13px] text-slate-500 mt-1">{role.subtitle}</div>
              </button>
            );
          })}
        </div>

        {/* Right 7 Columns: "Day in the life" Real Screen Preview Card */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 sm:p-7 shadow-cs-1">
          <div className="space-y-4">
            {/* Header bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-slate-200">
              <div>
                <div className="font-mono text-[12px] text-lens-700 font-semibold">{active.screenLabel}</div>
                <div className="text-[13px] text-slate-500 mt-0.5">{active.persona}</div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-mono border border-slate-200">
                Live interaction
              </span>
            </div>

            {/* Role summary */}
            <p className="text-[14px] text-slate-600 leading-relaxed font-sans">{active.summary}</p>

            {/* Dynamic UI Preview depending on active role */}
            <div className="pt-2">
              {activeRole === 'student' && (
                <div className="space-y-3">
                  <div className="p-4 rounded-lg bg-amber-50/80 border border-amber-300/60 flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[11px] font-semibold">
                          Action needed
                        </span>
                        <span className="text-[13.5px] font-semibold text-ink-900">
                          Income certificate returned
                        </span>
                      </div>
                      <p className="text-[12.5px] text-slate-700">
                        Officer: &ldquo;The bottom authority seal is cut off. Please upload the full page.&rdquo;
                      </p>
                    </div>
                    <span className="shrink-0 px-3 py-1.5 rounded-md bg-lens-600 text-white text-[12px] font-medium shadow-xs">
                      Re-upload
                    </span>
                  </div>

                  <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/60 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-[13.5px] font-semibold text-ink-900">Merit-cum-Means Scholarship 2026</div>
                      <div className="text-[12px] text-slate-500">Submitted 12 Nov 2026 · decision expected by 5 Dec</div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[11.5px] font-medium">
                      Under review
                    </span>
                  </div>
                </div>
              )}

              {activeRole === 'verifier' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-[12px] text-slate-500 border-b border-slate-200 pb-2">
                    <span className="font-semibold text-ink-900 font-mono">marksheet_examination_2024.pdf</span>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[11px] font-medium">
                      Locked to your desk
                    </span>
                  </div>
                  <div className="p-3.5 rounded-lg border-2 border-lens-600 bg-lens-50/50 space-y-2">
                    <div className="flex items-center justify-between text-[12.5px]">
                      <span className="font-medium text-ink-900">Percentage (printed)</span>
                      <span className="font-mono text-amber-700 font-semibold">0.71 · below 0.80 threshold</span>
                    </div>
                    <div className="flex items-center gap-2.5 font-mono text-[14px]">
                      <span className="line-through text-slate-400">88.33%</span>
                      <span className="font-semibold text-indigo-700">86.33%</span>
                      <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 font-sans text-[11px] font-medium">
                        Corrected · 1.00
                      </span>
                    </div>
                    <div className="text-[12px] text-slate-600">
                      Reason: &ldquo;Recomputed from the six individual subject marks.&rdquo; · recorded in audit
                    </div>
                  </div>
                </div>
              )}

              {activeRole === 'scholarship' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70">
                      <div className="font-mono text-[18px] font-bold text-ink-900">
                        3 <span className="text-[12px] font-normal text-slate-500">of 10 left</span>
                      </div>
                      <div className="text-[12px] text-slate-600 mt-0.5">Merit-cum-Means 2026</div>
                    </div>
                    <div className="p-3.5 rounded-lg border border-amber-300 bg-amber-50/50">
                      <div className="font-mono text-[18px] font-bold text-amber-700">
                        1 <span className="text-[12px] font-normal text-amber-700">of 12 left</span>
                      </div>
                      <div className="text-[12px] text-amber-700 mt-0.5">Women in STEM Grant</div>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-lg border border-slate-200 flex items-center justify-between text-[13px]">
                    <div>
                      <div className="font-semibold text-ink-900">Applicant Score: 88.5</div>
                      <div className="text-[11.5px] text-slate-500">All mandatory rules met · Read &amp; Checked</div>
                    </div>
                    <span className="px-3 py-1.5 rounded-md bg-seal-600 text-white text-[12px] font-medium shadow-xs">
                      Award place
                    </span>
                  </div>
                </div>
              )}

              {activeRole === 'admin' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/60">
                      <div className="font-mono text-[16px] font-bold text-ink-900">38 s</div>
                      <div className="text-[11px] text-slate-500">Median (limit 60 s)</div>
                    </div>
                    <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/60">
                      <div className="font-mono text-[16px] font-bold text-ink-900">1.2%</div>
                      <div className="text-[11px] text-slate-500">Retryable OCR</div>
                    </div>
                    <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/60">
                      <div className="font-mono text-[16px] font-bold text-ink-900">14</div>
                      <div className="text-[11px] text-slate-500">In review queue</div>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-100 border border-slate-200 font-mono text-[11.5px] text-slate-700 truncate">
                    19 Nov 10:45 · <span className="text-indigo-700 font-semibold">FIELD_CORRECTED</span> · secrets: redacted
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
