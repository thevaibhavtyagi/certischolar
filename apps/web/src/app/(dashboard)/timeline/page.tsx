'use client';

import React from 'react';
import { TimelineFeed } from '../../../components/timeline/timeline-feed';
import { useApplications } from '../../../hooks/use-applications';
import { TrustRail } from '../../../components/domain/TrustRail';
import { Clock, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { Button } from '../../../components/ui/button';

export default function TimelinePage() {
  const { data: appsData } = useApplications();
  const primaryApplication = appsData?.applications?.[0] || null;

  const appName =
    primaryApplication?.scholarshipId && typeof primaryApplication.scholarshipId === 'object'
      ? (primaryApplication.scholarshipId as any).name
      : 'Merit-cum-Means Scholarship 2026';

  const appCode =
    primaryApplication?.scholarshipId && typeof primaryApplication.scholarshipId === 'object'
      ? (primaryApplication.scholarshipId as any).code || 'SCH-2026-0418'
      : 'SCH-2026-0418';

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Page Header (Blueprint §6.9 p. 72) */}
      <div className="border-b border-slate-200/80 pb-5">
        <h1 className="font-serif text-2xl sm:text-3xl font-medium tracking-tight text-ink-900">
          My journey
        </h1>
        <p className="text-sm text-slate-500 mt-1 font-sans">
          Everything that has happened to your application, in order.
        </p>
      </div>

      {/* Application Summary Card (Stays in view, Blueprint §6.9 p. 72) */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-cs-1 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-0.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
              Active Application
            </span>
            <h2 className="font-semibold text-base text-ink-900">
              {appName}
            </h2>
            <p className="text-xs font-mono text-slate-500">
              Reference {appCode}
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-1.5">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-lens-50 text-lens-700 border border-lens-200">
              Under review
            </span>
            <TrustRail tier="Checked" size="sm" showLabels={true} />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            <span>Decision expected by 5 December.</span>
          </span>
          <Link href="/scholarships">
            <Button variant="ghost" size="sm" className="h-6 text-xs text-lens-700 hover:text-lens-800 -mr-2 gap-1">
              <span>View program rules</span>
              <ArrowRight className="h-3 w-3" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Main 10-Stage Vertical Spine Journey Feed */}
      <TimelineFeed showStagesSummary={false} />
    </div>
  );
}
