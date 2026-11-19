'use client';

import React from 'react';
import { cn } from '../../lib/utils';
import { ScanLine, UserCheck, ShieldCheck, AlertCircle, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';

export function TrustLadderSection({ className }: { className?: string }) {
  return (
    <section id="trust-ladder" className={cn('py-20 bg-slate-50 border-y border-slate-200/80', className)}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-lens-50 border border-lens-200 text-lens-800 text-xs font-semibold mb-4">
            <span>The Trust Ladder</span>
            <span>·</span>
            <span className="font-mono">Read › Checked › Confirmed</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-bold text-ink-900 tracking-tight">
            What we establish — and what we don’t.
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed font-sans">
            Every verification on CertiScholar sits on an explicit rung of the Trust Ladder.
            We never blur machine guesses with human review or issuing authority confirmation.
          </p>
        </div>

        {/* 3 Interactive Trust Ladder Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 mt-12">
          {/* Card 1: Read */}
          <div className="bg-white rounded-xl p-6 sm:p-7 border border-lens-200/90 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-between">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-lens-600" />
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="px-2.5 py-1 rounded font-mono text-xs font-bold uppercase tracking-wider bg-lens-50 text-lens-700 border border-lens-200">
                  Level 1 · Machine
                </span>
                <ScanLine className="w-5 h-5 text-lens-600" />
              </div>
              <h3 className="text-xl font-bold text-ink-900 font-sans">Read</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                A machine reading of the page, with spatial coordinate bounding boxes and confidence scores for every extracted field.
              </p>

              {/* Artifact sample preview */}
              <div className="mt-5 p-3 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs space-y-1.5">
                <div className="flex justify-between text-slate-600">
                  <span>Candidate Name</span>
                  <span className="text-lens-700 font-semibold">0.99 CONF</span>
                </div>
                <div className="text-ink-900 font-bold truncate">AARAV SHARMA</div>
                <div className="text-[10px] text-slate-400">Box: [0.18, 0.33, 0.12, 0.03]</div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between font-mono">
              <span>Status: Legible</span>
              <span className="text-lens-700 font-semibold">Never claims authentic</span>
            </div>
          </div>

          {/* Card 2: Checked */}
          <div className="bg-white rounded-xl p-6 sm:p-7 border border-indigo-200/90 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-between">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-indigo-600" />
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="px-2.5 py-1 rounded font-mono text-xs font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200">
                  Level 2 · Human & Logic
                </span>
                <UserCheck className="w-5 h-5 text-indigo-600" />
              </div>
              <h3 className="text-xl font-bold text-ink-900 font-sans">Checked</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                A trained human officer reviewed the document against the visual canvas, and arithmetic ledgers recomputed to zero variance.
              </p>

              {/* Artifact sample preview */}
              <div className="mt-5 p-3 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs space-y-1.5">
                <div className="flex justify-between text-slate-600">
                  <span>Arithmetic Check</span>
                  <span className="text-indigo-700 font-semibold">RECONCILED</span>
                </div>
                <div className="text-ink-900 font-bold">518 / 600 = 86.33%</div>
                <div className="text-[10px] text-slate-400">Reviewed by Officer Vikram Mehta</div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between font-mono">
              <span>Status: Verified internally</span>
              <span className="text-indigo-700 font-semibold">Audited inline</span>
            </div>
          </div>

          {/* Card 3: Confirmed */}
          <div className="bg-white rounded-xl p-6 sm:p-7 border border-seal-300 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-between ring-1 ring-seal-500/10">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-seal-600" />
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="px-2.5 py-1 rounded font-mono text-xs font-bold uppercase tracking-wider bg-seal-50 text-seal-700 border border-seal-200">
                  Level 3 · Issuing Authority
                </span>
                <ShieldCheck className="w-5 h-5 text-seal-600" />
              </div>
              <h3 className="text-xl font-bold text-ink-900 font-sans">Confirmed</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                An authorised issuing source (DigiLocker, CBSE, State Board or Revenue Depository) answered directly. Only then is the green seal awarded.
              </p>

              {/* Artifact sample preview */}
              <div className="mt-5 p-3 rounded-lg bg-seal-50/50 border border-seal-200 font-mono text-xs space-y-1.5">
                <div className="flex justify-between text-seal-900">
                  <span>DigiLocker NAD Registry</span>
                  <span className="text-seal-700 font-bold">MATCH</span>
                </div>
                <div className="text-seal-950 font-bold truncate">CBSE-2024-CERT-90418</div>
                <div className="text-[10px] text-seal-700">Cryptographic XML Digest Validated</div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between font-mono">
              <span>Status: Authority Confirmed</span>
              <span className="text-seal-700 font-bold">Reserved Green Seal</span>
            </div>
          </div>
        </div>

        {/* Honesty Clause Banner (Blueprint Page 58) */}
        <div className="mt-10 p-5 sm:p-6 rounded-xl bg-ink-900 text-white border border-ink-800 shadow-md">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-lens-900/60 text-lens-300 border border-lens-700/50 shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm sm:text-base font-bold font-sans text-white">
                  The Institutional Honesty Commitment (Compliance §17)
                </h4>
                <p className="mt-1 text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
                  &ldquo;CertiScholar does not decide whether a document is genuine. It shows what was read, what was checked, and what an issuing authority confirmed.&rdquo;
                  Every claim is traceable to the page coordinates or registry response payload.
                </p>
              </div>
            </div>
            <Link
              href="/trust"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-lens-600 hover:bg-lens-700 text-white text-xs font-semibold shrink-0 transition-colors shadow-xs"
            >
              <span>Explore Trust Methodology</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
