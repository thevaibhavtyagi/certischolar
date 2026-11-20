'use client';

import React from 'react';
import { TimelineFeed } from '../../../components/timeline/timeline-feed';
import { useApplications } from '../../../hooks/use-applications';
import { TrustRail } from '../../../components/domain/TrustRail';
import { Clock, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { Button } from '../../../components/ui/button';
import { formatIndianDate } from '../../../lib/format';

export default function TimelinePage() {
  const { data: appsData } = useApplications();
  const primaryApplication = appsData?.applications?.[0] || null;

  const appName =
    primaryApplication?.scholarshipName ||
    (primaryApplication?.scholarshipId && typeof primaryApplication.scholarshipId === 'object'
      ? (primaryApplication.scholarshipId as any).name
      : 'Scholarship Application');

  const appCode =
    primaryApplication?.applicationNumber ||
    (primaryApplication?.scholarshipId && typeof primaryApplication.scholarshipId === 'object'
      ? (primaryApplication.scholarshipId as any).code || 'APP-2026'
      : 'APP-2026');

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
      {primaryApplication ? (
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
                {primaryApplication.status === 'AWARDED'
                  ? 'Awarded'
                  : primaryApplication.status === 'REJECTED'
                  ? 'Rejected'
                  : 'Under review'}
              </span>
              <TrustRail tier="Checked" size="sm" showLabels={true} />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              <span>Submitted {formatIndianDate(primaryApplication.createdAt)}</span>
            </span>
            <Link href="/scholarships">
              <Button variant="ghost" size="sm" className="h-6 text-xs text-lens-700 hover:text-lens-800 -mr-2 gap-1">
                <span>View program rules</span>
                <ArrowRight className="h-3 w-3" />
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-dashed border-slate-200/90 rounded-xl p-5 shadow-cs-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
                Application Status
              </span>
              <h2 className="font-serif font-semibold text-base text-ink-900">
                No active application in progress
              </h2>
              <p className="text-xs text-slate-500">
                Apply for an eligible scholarship to track your 10-stage evaluation journey.
              </p>
            </div>
            <Link href="/scholarships">
              <Button size="sm" className="bg-lens-600 hover:bg-lens-700 text-white text-xs gap-1.5 shadow-cs-1">
                <span>Browse scholarships</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      )}

      {/* Main 10-Stage Vertical Spine Journey Feed */}
      <TimelineFeed showStagesSummary={false} />
    </div>
  );
}
