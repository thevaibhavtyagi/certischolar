'use client';

import React from 'react';
import { cn } from '../../lib/utils';
import { GraduationCap, UserCheck, Award, Settings, ArrowRight, Check } from 'lucide-react';
import Link from 'next/link';

interface RoleCard {
  role: string;
  tagline: string;
  description: string;
  icon: React.ElementType;
  accentColor: string;
  borderColor: string;
  bgLight: string;
  features: string[];
  ctaLabel: string;
  ctaHref: string;
}

const ROLES: RoleCard[] = [
  {
    role: 'Students',
    tagline: 'Know where you stand',
    description: 'Track scholarship credentials in real time. If a document has an issue, get specific instructions and re-upload without losing your application history.',
    icon: GraduationCap,
    accentColor: 'text-lens-700',
    borderColor: 'border-lens-200',
    bgLight: 'bg-lens-50',
    features: [
      'Next-Best-Action guidance',
      'Instant arithmetic pre-check',
      'Versioned returned re-upload',
      'End-to-end milestone timeline',
    ],
    ctaLabel: 'Student Portal',
    ctaHref: '/login',
  },
  {
    role: 'Verification Officers',
    tagline: 'Review at speed',
    description: 'Ergonomic 3-pane review desk with spatial coordinate bounding boxes, evidence tether lines, and audited inline corrections for flagged variances.',
    icon: UserCheck,
    accentColor: 'text-indigo-700',
    borderColor: 'border-indigo-200',
    bgLight: 'bg-indigo-50',
    features: [
      'Evidence tether lines (J / K)',
      'Inline edit with justification',
      'DigiLocker 1-click query',
      'FIFO priority queue locking',
    ],
    ctaLabel: 'Review Desk',
    ctaHref: '/login',
  },
  {
    role: 'Scholarship Officers',
    tagline: 'Decide with evidence',
    description: 'Automated scholarship eligibility rule engine. View explainable pass/fail condition trees, composite merit rankings, and manage atomic award quotas.',
    icon: Award,
    accentColor: 'text-seal-700',
    borderColor: 'border-seal-200',
    bgLight: 'bg-seal-50',
    features: [
      '40/30/20/10 match ranking',
      'Explainable condition tree',
      'Atomic quota allocation',
      '1-Click PDF Decision Records',
    ],
    ctaLabel: 'Awards Desk',
    ctaHref: '/login',
  },
  {
    role: 'Administrators',
    tagline: 'Govern and audit',
    description: 'Complete operational visibility with append-only tamper-evident audit trails, configurable OCR confidence thresholds, and system health telemetry.',
    icon: Settings,
    accentColor: 'text-slate-700',
    borderColor: 'border-slate-200',
    bgLight: 'bg-slate-100',
    features: [
      'Cryptographic audit explorer',
      'Extraction threshold tuning',
      'Verification provider toggles',
      'Zero black-box decisions',
    ],
    ctaLabel: 'Admin Console',
    ctaHref: '/login',
  },
];

export function RolePerspectivesSection({ className }: { className?: string }) {
  return (
    <section id="roles" className={cn('py-20 bg-white border-b border-slate-200/80', className)}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold mb-4">
            <span>Built for Institutional Workflows</span>
            <span>·</span>
            <span className="font-mono">Four Specialized Roles</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-bold text-ink-900 tracking-tight">
            Built for four kinds of work.
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed font-sans">
            Every user experiences an interface designed precisely for their institutional responsibility, from the applicant to the state auditor.
          </p>
        </div>

        {/* 4 Role Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mt-12">
          {ROLES.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.role}
                className={cn(
                  'rounded-xl p-6 border shadow-xs hover:shadow-md transition-all flex flex-col justify-between bg-white',
                  card.borderColor
                )}
              >
                <div>
                  <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center mb-4', card.bgLight)}>
                    <Icon className={cn('w-5 h-5', card.accentColor)} />
                  </div>
                  <h3 className="text-lg font-bold text-ink-900 font-sans">{card.role}</h3>
                  <p className={cn('text-xs font-semibold mt-0.5 font-mono', card.accentColor)}>
                    {card.tagline}
                  </p>
                  <p className="mt-3 text-xs text-slate-600 leading-relaxed">
                    {card.description}
                  </p>

                  {/* Feature Checklist */}
                  <ul className="mt-5 space-y-2 border-t border-slate-100 pt-4">
                    {card.features.map((feat) => (
                      <li key={feat} className="flex items-center gap-2 text-xs text-slate-700">
                        <Check className={cn('w-3.5 h-3.5 shrink-0', card.accentColor)} />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100">
                  <Link
                    href={card.ctaHref}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-ink-900 transition-colors"
                  >
                    <span>Sign in as {card.role}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
