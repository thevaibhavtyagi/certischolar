'use client';

import React from 'react';
import { cn } from '../../lib/utils';
import { ShieldCheck, Database, Lock, History, ArrowRight } from 'lucide-react';
import Link from 'next/link';

interface SecurityPillar {
  title: string;
  tagline: string;
  detail: string;
  spec: string;
  icon: React.ElementType;
}

const PILLARS: SecurityPillar[] = [
  {
    title: 'Data Residency in India',
    tagline: 'Zero third-party LLM data leakage',
    detail: 'All academic credentials and applicant PII reside within Indian sovereign infrastructure. No document contents or extracted values are ever sent to external LLMs or third-party training APIs.',
    spec: 'MeitY Guidelines & DPDP Act 2023 Compliant',
    icon: Database,
  },
  {
    title: 'SHA-256 Tamper-Evidence',
    tagline: 'Cryptographic digest calculated at intake',
    detail: 'Every incoming PDF, PNG, or scanned marksheet is hashed during streaming ingest. The hash is sealed into the immutable database record. Any byte-level modification immediately invalidates verification.',
    spec: 'SHA-256 Digest Checked Before Every Step',
    icon: Lock,
  },
  {
    title: 'PyMuPDF Server-Side Sandbox',
    tagline: 'Memory-bounded PDF parser isolation',
    detail: 'Uploaded files are rendered inside isolated worker runtimes with restricted system privileges. Malicious macros, embedded Javascript, and polyglot PDF payloads are neutralized before OCR begins.',
    spec: 'PyMuPDF C++ Binding · 10MB Bound',
    icon: ShieldCheck,
  },
  {
    title: 'Append-Only Audit Trail',
    tagline: 'Immutable event ledger with zero blind spots',
    detail: 'Every action — from machine OCR to human inline correction and committee award — generates an immutable event record containing the officer ID, timestamp, prior value, and justification.',
    spec: 'Module M10 · Audit Log Tamper Verification',
    icon: History,
  },
];

export function SecurityGovernanceSection({ className }: { className?: string }) {
  return (
    <section id="security" className={cn('py-20 bg-slate-50 border-b border-slate-200/80', className)}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold mb-4">
            <span>Security &amp; Governance</span>
            <span>·</span>
            <span className="font-mono">Auditable by Design</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-bold text-ink-900 tracking-tight">
            Security you can inspect, not just trust.
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed font-sans">
            We don’t rely on marketing badges or generic padlock icons.
            Our security model rests on four verifiable architectural commitments.
          </p>
        </div>

        {/* 4 Security Pillars Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 mt-12">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="bg-white rounded-xl p-6 sm:p-7 border border-slate-200 shadow-xs hover:shadow-sm transition-shadow flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-3 mb-3">
                    <div className="p-2.5 rounded-lg bg-ink-900 text-lens-300">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-ink-900 font-sans">{pillar.title}</h3>
                      <span className="text-xs font-mono text-lens-700 font-semibold">{pillar.tagline}</span>
                    </div>
                  </div>
                  <p className="mt-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {pillar.detail}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-mono text-slate-500">
                  <span className="text-slate-400 font-medium">{pillar.spec}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Link to Full Trust & Methodology Page */}
        <div className="mt-10 text-center">
          <Link
            href="/trust"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white border border-slate-300 hover:border-slate-400 text-ink-900 font-medium text-xs sm:text-sm shadow-xs transition-colors"
          >
            <span>Read Full Trust &amp; Verification Methodology Whitepaper</span>
            <ArrowRight className="w-4 h-4 text-lens-600" />
          </Link>
        </div>
      </div>
    </section>
  );
}
