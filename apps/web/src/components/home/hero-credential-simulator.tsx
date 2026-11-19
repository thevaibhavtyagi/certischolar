'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  ScanLine,
  Building2,
  Award,
  Lock,
} from 'lucide-react';

interface SampleDoc {
  id: string;
  type: string;
  title: string;
  institution: string;
  candidateName: string;
  regId: string;
  ocrConfidence: number;
  extractedMetric: string;
  metricLabel: string;
  recomputedResult: string;
  authoritySource: string;
  authorityStatus: string;
  clamAvStatus: string;
  fields: { label: string; value: string; box: string }[];
}

const SAMPLE_DOCS: SampleDoc[] = [
  {
    id: 'cbse-marksheet',
    type: 'Marksheet',
    title: 'Senior School Certificate Examination',
    institution: 'Central Board of Secondary Education',
    candidateName: 'STUDENT CANDIDATE',
    regId: 'Roll No: 2024-SC-04182',
    ocrConfidence: 99.8,
    extractedMetric: '435 / 500',
    metricLabel: 'Aggregate Marks',
    recomputedResult: '87.00% (0.00% Arithmetic Variance)',
    authoritySource: 'CBSE DigiLocker API',
    authorityStatus: 'Direct Cryptographic Match',
    clamAvStatus: 'Passed (0 Threats Detected)',
    fields: [
      { label: 'Candidate Name', value: 'STUDENT CANDIDATE', box: '[0.18, 0.33, 0.12, 0.03]' },
      { label: 'Roll Number', value: '2024-SC-04182', box: '[0.22, 0.38, 0.08, 0.02]' },
      { label: 'Passing Year', value: '2022', box: '[0.52, 0.23, 0.12, 0.03]' },
      { label: 'Total Marks', value: '435 / 500 (87%)', box: '[0.78, 0.81, 0.07, 0.01]' },
    ],
  },
  {
    id: 'lpu-transcript',
    type: 'University Transcript',
    title: 'Provisional Academic Transcript',
    institution: 'University Academic Registry',
    candidateName: 'STUDENT CANDIDATE',
    regId: 'Reg No: 2024-REG-10485',
    ocrConfidence: 99.4,
    extractedMetric: 'TGPA: 9.00 / 10.0',
    metricLabel: 'Term Grade Point Average',
    recomputedResult: '90.00% (Credit-Weighted SGPA Match)',
    authoritySource: 'National Academic Depository (NAD)',
    authorityStatus: 'Verified Institutional Record',
    clamAvStatus: 'Passed (SHA-256 Validated)',
    fields: [
      { label: 'Candidate Name', value: 'STUDENT CANDIDATE', box: '[0.18, 0.33, 0.12, 0.03]' },
      { label: 'Registration No', value: '2024-REG-10485', box: '[0.20, 0.38, 0.08, 0.02]' },
      { label: 'Degree Programme', value: 'B.Tech (CSE)', box: '[0.65, 0.35, 0.25, 0.03]' },
      { label: 'Calculated TGPA', value: '9.00 (90.00%)', box: '[0.89, 0.60, 0.06, 0.04]' },
    ],
  },
  {
    id: 'income-certificate',
    type: 'Income Certificate',
    title: 'Income & Asset Certificate (EWS / Merit-Means)',
    institution: 'Revenue Department, Government of M.P.',
    candidateName: 'CHOUNA YADAV',
    regId: 'Cert No: INC/2026/8941',
    ocrConfidence: 98.9,
    extractedMetric: '₹1,80,000 / year',
    metricLabel: 'Annual Household Income',
    recomputedResult: 'Complies with Merit-cum-Means Bound (≤ ₹2.5L)',
    authoritySource: 'State Revenue Gateway',
    authorityStatus: 'Official Tehsildar Seal Reconciled',
    clamAvStatus: 'Passed (ClamAV Stream Clean)',
    fields: [
      { label: 'Beneficiary Name', value: 'CHOUNA YADAV', box: '[0.24, 0.29, 0.13, 0.03]' },
      { label: 'Father / Guardian', value: 'DHARMENDRA', box: '[0.24, 0.33, 0.12, 0.03]' },
      { label: 'Annual Income', value: '₹1,80,000', box: '[0.35, 0.65, 0.10, 0.03]' },
      { label: 'Issuing Officer', value: 'Tehsildar Datia', box: '[0.75, 0.82, 0.18, 0.04]' },
    ],
  },
];

export function HeroCredentialSimulator() {
  const [activeSample, setActiveSample] = useState<SampleDoc>(SAMPLE_DOCS[0]!);
  const [showBoundingBoxes, setShowBoundingBoxes] = useState(true);

  return (
    <div className="w-full max-w-4xl mx-auto mt-12 text-left">
      {/* Sample Selector Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-2 bg-slate-900/90 backdrop-blur-md rounded-2xl border border-slate-800 shadow-2xl mb-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-2 shrink-0 flex items-center gap-1">
            <ScanLine className="w-3.5 h-3.5 text-emerald-400" />
            <span>Interactive Live Audit:</span>
          </span>
          {SAMPLE_DOCS.map((doc) => {
            const isSelected = activeSample.id === doc.id;
            return (
              <button
                key={doc.id}
                onClick={() => setActiveSample(doc)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shrink-0 ${
                  isSelected
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30 ring-1 ring-emerald-400/50'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700/80 hover:text-white border border-slate-700/60'
                }`}
              >
                {doc.type}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center">
          <button
            onClick={() => setShowBoundingBoxes(!showBoundingBoxes)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-medium transition-colors border ${
              showBoundingBoxes
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            {showBoundingBoxes ? '● Spatial Bounding Boxes On' : '○ Bounding Boxes Off'}
          </button>
        </div>
      </div>

      {/* Main Interactive Inspection Cockpit */}
      <div className="bg-slate-900 rounded-3xl border border-slate-800 shadow-[0_20px_60px_rgba(0,0,0,0.35)] overflow-hidden">
        {/* Terminal Header */}
        <div className="px-5 py-3.5 bg-slate-950/80 border-b border-slate-800/80 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-rose-500/80 inline-block" />
              <span className="w-3 h-3 rounded-full bg-amber-500/80 inline-block" />
              <span className="w-3 h-3 rounded-full bg-emerald-500/80 inline-block" />
            </div>
            <span className="text-slate-400 font-mono text-[11px] ml-2 font-medium">
              engine://m1-to-m7-pipeline/{activeSample.id}.pdf
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-700/50 px-2.5 py-0.5 rounded-full font-mono">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              OCR Precision: {activeSample.ocrConfidence}%
            </span>
          </div>
        </div>

        {/* Content Body: Split View of Visual Canvas & Extracted Ledger */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 divide-y lg:divide-y-0 lg:divide-x divide-slate-800">
          {/* Left Column: Visual Ground-Truth Canvas */}
          <div className="lg:col-span-5 p-5 bg-slate-950/40 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Ground Truth Ingestion
                </span>
                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800">
                  {activeSample.clamAvStatus}
                </span>
              </div>

              {/* Simulated Paper Document Artifact */}
              <div className="relative rounded-xl bg-white p-4 text-slate-900 shadow-inner border border-slate-300/80 font-sans select-none overflow-hidden min-h-[220px]">
                {/* Watermark / Seal */}
                <div className="absolute inset-0 flex items-center justify-center opacity-[0.04] pointer-events-none">
                  <Building2 className="w-36 h-36" />
                </div>

                <div className="text-center pb-2 border-b border-slate-200">
                  <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-800">
                    {activeSample.institution}
                  </h4>
                  <p className="text-[9px] font-medium text-slate-500">
                    {activeSample.title}
                  </p>
                </div>

                <div className="mt-3 space-y-1.5 text-[10px]">
                  {activeSample.fields.map((f, i) => (
                    <div
                      key={i}
                      className={`relative px-1.5 py-1 rounded transition-all ${
                        showBoundingBoxes
                          ? 'border border-emerald-500/80 bg-emerald-50/60 shadow-xs'
                          : 'border-transparent'
                      }`}
                    >
                      {showBoundingBoxes && (
                        <span className="absolute -top-2 right-1 text-[8px] font-mono font-bold bg-emerald-700 text-white px-1 rounded shadow-xs">
                          {f.box}
                        </span>
                      )}
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500 font-medium">{f.label}:</span>
                        <span className="font-bold text-slate-900 font-mono">{f.value}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
              <span className="flex items-center gap-1 font-mono">
                <Lock className="w-3.5 h-3.5 text-slate-500" /> AES-256 Quarantined
              </span>
              <span className="text-emerald-400 font-semibold font-mono text-[10px]">
                SHA-256 Hash Intact
              </span>
            </div>
          </div>

          {/* Right Column: Mathematical & Authority Ledger */}
          <div className="lg:col-span-7 p-5 space-y-4 bg-slate-900/60">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                Automated Verification Audits
              </span>

              {/* Metric Card 1: Recomputed Arithmetic Consistency (M6) */}
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5 mb-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>M6 Mathematical Consistency</span>
                  </span>
                  <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/80 border border-emerald-800/60 px-2 py-0.5 rounded font-bold">
                    Zero Discrepancy
                  </span>
                </div>
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-xs text-slate-400">{activeSample.metricLabel}:</span>
                  <span className="text-sm font-bold font-mono text-white">
                    {activeSample.extractedMetric}
                  </span>
                </div>
                <p className="text-[11px] text-emerald-300 font-mono bg-emerald-950/40 p-1.5 rounded border border-emerald-900/40">
                  Formula Verification: {activeSample.recomputedResult}
                </p>
              </div>

              {/* Metric Card 2: Authority Cross-Check (M7) */}
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5 mb-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-indigo-400" />
                    <span>M7 Depository Authority Match</span>
                  </span>
                  <span className="text-[10px] font-mono text-indigo-300 bg-indigo-950/80 border border-indigo-800/60 px-2 py-0.5 rounded font-bold">
                    {activeSample.authorityStatus}
                  </span>
                </div>
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-xs text-slate-400">Issuing Registry:</span>
                  <span className="text-xs font-semibold text-slate-300">
                    {activeSample.authoritySource}
                  </span>
                </div>
                <p className="text-[11px] text-indigo-300/90 font-mono bg-indigo-950/40 p-1.5 rounded border border-indigo-900/40">
                  Audit Verdict: Tamper-proof authority verification confirmed.
                </p>
              </div>

              {/* Metric Card 3: Governance & Eligibility Recommendation */}
              <div className="p-3.5 rounded-xl bg-gradient-to-r from-emerald-950/60 to-slate-950/80 border border-emerald-800/60 flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block">
                    M8/M9 Scholarship Qualification
                  </span>
                  <p className="text-xs text-slate-200 font-medium">
                    Pre-check verified. Eligible for Merit &amp; Fee Reversal Schemes.
                  </p>
                </div>
                <div className="p-2 rounded-xl bg-emerald-600/30 text-emerald-400 border border-emerald-500/40">
                  <Award className="w-5 h-5" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
