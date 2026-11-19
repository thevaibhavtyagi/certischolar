'use client';

import React, { useState } from 'react';
import { cn } from '../../lib/utils';
import { ShieldCheck, ScanLine, Tag, FileText, UserCheck, Calculator, Landmark, Check, AlertTriangle, ArrowRight } from 'lucide-react';

interface StageDetail {
  id: string;
  name: string;
  icon: React.ElementType;
  tagline: string;
  establishes: string;
  doesNotClaim: string;
  latency: string;
  technology: string;
}

const STAGES: StageDetail[] = [
  {
    id: 'secure',
    name: '1 · Secure Ingest',
    icon: ShieldCheck,
    tagline: 'Zero-payload streaming antivirus & cryptographic digest',
    establishes: 'File is clean of known malware; SHA-256 hash is computed in streaming memory without touching unbuffered disks.',
    doesNotClaim: 'Does not claim the document contains truthful text or valid stamps.',
    latency: '340ms',
    technology: 'ClamAV daemon + WebCrypto SHA-256',
  },
  {
    id: 'read',
    name: '2 · Spatial Read',
    icon: ScanLine,
    tagline: 'PyMuPDF rasterization & coordinate bounding box extraction',
    establishes: 'Text characters mapped into exact normalized [x, y, w, h] page coordinates with confidence bounds.',
    doesNotClaim: 'Does not claim the printed numbers are mathematically sound or authentic.',
    latency: '1.2s',
    technology: 'PyMuPDF + Tesseract / EasyOCR',
  },
  {
    id: 'classify',
    name: '3 · Classify',
    icon: Tag,
    tagline: 'Academic taxonomy routing with strict ≥0.70 confidence gate',
    establishes: 'Distinguishes marksheet from income certificate or Aadhaar based on visual layout tokens.',
    doesNotClaim: 'If confidence falls below 0.70, it never guesses—it routes to human triage.',
    latency: '210ms',
    technology: 'Rule taxonomy + LayoutLM embeddings',
  },
  {
    id: 'extract',
    name: '4 · Field Extract',
    icon: FileText,
    tagline: 'Normalised subject marks, roll numbers, and dates',
    establishes: 'Structures tabular data into typed schema (Subject, Max Marks, Marks Obtained, Passing Year).',
    doesNotClaim: 'Does not accept missing or unparsed critical fields without human review flag.',
    latency: '450ms',
    technology: 'Regex heuristic + Spatial anchor trees',
  },
  {
    id: 'review',
    name: '5 · Human Review',
    icon: UserCheck,
    tagline: 'Ergonomic 3-pane verification desk with audited inline edits',
    establishes: 'Verification officer visually cross-references flagged fields with mandatory justification logging.',
    doesNotClaim: 'Does not allow unrecorded edits. Every keystroke is immutable in the audit stream.',
    latency: 'Variable',
    technology: 'React 3-Pane Desk + Lock Manager',
  },
  {
    id: 'check',
    name: '6 · Arithmetic Check',
    icon: Calculator,
    tagline: 'Zero-discrepancy ledger recalculation & percentage verification',
    establishes: 'Recomputes sum of individual subjects and derives exact percentage to two decimal places.',
    doesNotClaim: 'Flags arithmetic discrepancy immediately if printed percentage disagrees with computed sum.',
    latency: '12ms',
    technology: 'Deterministic Math Engine (Intl.NumberFormat)',
  },
  {
    id: 'authority',
    name: '7 · Authority Confirmed',
    icon: Landmark,
    tagline: 'Direct cryptographic registry inquiry (DigiLocker / CBSE NAD)',
    establishes: 'Official issuing board answers cryptographic inquiry. Only this stage awards the Seal Green badge.',
    doesNotClaim: 'If authority is down or simulated, it NEVER awards green seal—stamps SIMULATED instead.',
    latency: '680ms',
    technology: 'DigiLocker REST Gateway + XML DSig',
  },
];

export function PipelineVisualizer({ className }: { className?: string }) {
  const [activeStageIndex, setActiveStageIndex] = useState(0);
  const activeStage = STAGES[activeStageIndex]!;

  return (
    <section id="pipeline" className={cn('py-20 bg-white border-b border-slate-200/80', className)}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold mb-4">
            <span>7-Stage Evidence Pipeline</span>
            <span>·</span>
            <span className="font-mono">Upload to Award</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-bold text-ink-900 tracking-tight">
            From upload to award, in seven visible steps.
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed font-sans">
            Every credential travels through an auditable, multi-stage pipeline. Click on any stage to see what it establishes — and what it explicitly does not claim.
          </p>
        </div>

        {/* 7-Step Navigation Strip */}
        <div className="mt-12 overflow-x-auto pb-4">
          <div className="flex items-center justify-between min-w-[760px] border-b border-slate-200">
            {STAGES.map((stage, idx) => {
              const Icon = stage.icon;
              const isActive = activeStageIndex === idx;
              return (
                <button
                  key={stage.id}
                  onClick={() => setActiveStageIndex(idx)}
                  className={cn(
                    'flex-1 py-3 px-2 text-center border-b-2 font-medium text-xs transition-all relative flex flex-col items-center gap-1.5 group cursor-pointer',
                    isActive
                      ? 'border-lens-600 text-lens-800 font-bold bg-lens-50/50'
                      : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
                  )}
                >
                  <Icon className={cn('w-4 h-4', isActive ? 'text-lens-600' : 'text-slate-400 group-hover:text-slate-600')} />
                  <span className="truncate max-w-[100px]">{stage.name.split('·')[1]}</span>
                  {isActive && (
                    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-lens-600" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Stage Detailed Card */}
        <div className="mt-8 bg-slate-50 rounded-2xl p-6 sm:p-8 border border-slate-200/90 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="px-2.5 py-0.5 rounded font-mono text-xs font-bold uppercase bg-lens-100 text-lens-800">
                  Stage {activeStageIndex + 1} of 7
                </span>
                <span className="text-xs font-mono text-slate-500">Pipeline Module</span>
              </div>
              <h3 className="text-2xl font-bold text-ink-900 font-sans">{activeStage.name}</h3>
              <p className="text-sm text-slate-600 mt-1">{activeStage.tagline}</p>
            </div>
            <div className="flex items-center gap-4 text-xs font-mono">
              <div className="px-3 py-2 rounded-lg bg-white border border-slate-200">
                <span className="text-slate-400 block text-[10px]">AVG LATENCY</span>
                <span className="font-bold text-slate-900">{activeStage.latency}</span>
              </div>
              <div className="px-3 py-2 rounded-lg bg-white border border-slate-200">
                <span className="text-slate-400 block text-[10px]">SUBSYSTEM</span>
                <span className="font-bold text-slate-900 truncate max-w-[150px]">{activeStage.technology}</span>
              </div>
            </div>
          </div>

          {/* Dual Columns: What it Establishes vs What it Does NOT Claim */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
            {/* What it Establishes */}
            <div className="p-5 rounded-xl bg-white border border-lens-200 shadow-xs">
              <div className="flex items-center gap-2 text-lens-800 font-bold text-sm mb-2">
                <div className="p-1 rounded bg-lens-100">
                  <Check className="w-4 h-4 text-lens-700" />
                </div>
                <span>What This Stage Establishes</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                {activeStage.establishes}
              </p>
            </div>

            {/* What it Does NOT Claim */}
            <div className="p-5 rounded-xl bg-white border border-amber-200 shadow-xs">
              <div className="flex items-center gap-2 text-amber-900 font-bold text-sm mb-2">
                <div className="p-1 rounded bg-amber-100">
                  <AlertTriangle className="w-4 h-4 text-amber-700" />
                </div>
                <span>What It Does NOT Claim (Honesty Boundary)</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                {activeStage.doesNotClaim}
              </p>
            </div>
          </div>

          {/* Quick Step Advance Buttons */}
          <div className="mt-6 flex items-center justify-between pt-4 border-t border-slate-200 text-xs">
            <button
              onClick={() => setActiveStageIndex((prev) => (prev > 0 ? prev - 1 : STAGES.length - 1))}
              className="text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
            >
              ← Previous Stage
            </button>
            <span className="font-mono text-slate-400 text-[11px]">Click or use arrow keys to navigate stages</span>
            <button
              onClick={() => setActiveStageIndex((prev) => (prev < STAGES.length - 1 ? prev + 1 : 0))}
              className="text-lens-700 hover:text-lens-800 font-bold flex items-center gap-1 cursor-pointer"
            >
              <span>Next Stage</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
