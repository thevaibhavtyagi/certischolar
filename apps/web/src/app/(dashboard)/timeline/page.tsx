'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { TimelineFeed } from '../../../components/timeline/timeline-feed';
import { useApplications, useApplication } from '../../../hooks/use-applications';
import { TrustRail } from '../../../components/domain/TrustRail';
import { Clock, ArrowRight } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import { formatIndianDate } from '../../../lib/format';
import { resolveScholarshipMeta } from '../../../components/scholarships/evaluation-helpers';
import { LoadingSpinner } from '../../../components/common/loading-spinner';

function getTimelineStatusBadge(status?: string): { label: string; classes: string } {
  switch (status) {
    case 'AWARDED':
      return { label: 'Awarded', classes: 'bg-seal-50 text-seal-700 border-seal-200' };
    case 'REJECTED':
      return { label: 'Rejected', classes: 'bg-rose-50 text-rose-700 border-rose-200' };
    case 'ELIGIBLE':
      return { label: 'Eligible', classes: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    case 'INELIGIBLE':
      return { label: 'Criteria Not Met', classes: 'bg-amber-50 text-amber-800 border-amber-200' };
    default:
      return { label: 'Under review', classes: 'bg-lens-50 text-lens-700 border-lens-200' };
  }
}

function TimelineContent() {
  const searchParams = useSearchParams();
  const applicationIdParam = searchParams.get('applicationId') || '';

  const { data: appsData } = useApplications();
  const applications = appsData?.applications || [];
  const matchedInList = applicationIdParam
    ? applications.find((a) => String(a.id || (a as any)._id) === applicationIdParam) || null
    : null;

  const { data: directApp } = useApplication(
    applicationIdParam,
    Boolean(applicationIdParam && !matchedInList)
  );

  const primaryApplication = matchedInList || directApp || applications[0] || null;
  const selectedAppId = primaryApplication
    ? String(primaryApplication.id || (primaryApplication as any)._id || '')
    : undefined;

  const schMeta = resolveScholarshipMeta(primaryApplication);
  const appCode = primaryApplication?.applicationNumber || schMeta.code || 'APP-2026';
  const statusPill = getTimelineStatusBadge(primaryApplication?.status);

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

      {/* Application Switcher when student has multiple applications */}
      {applications.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {applications.map((app) => {
            const appId = String(app.id || (app as any)._id || '');
            const isActive = appId === selectedAppId;
            return (
              <Link key={appId} href={`/timeline?applicationId=${appId}`}>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono transition-colors border ${
                    isActive
                      ? 'bg-ink-900 text-white border-ink-900 shadow-cs-1'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span>{app.applicationNumber}</span>
                </span>
              </Link>
            );
          })}
        </div>
      )}

      {/* Application Summary Card (Stays in view, Blueprint §6.9 p. 72) */}
      {primaryApplication ? (
        <div className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-cs-1 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
                Active Application
              </span>
              <h2 className="font-semibold text-base text-ink-900">
                {schMeta.name}
              </h2>
              <p className="text-xs font-mono text-slate-500">
                Reference {appCode}
              </p>
            </div>

            <div className="flex flex-col sm:items-end gap-1.5">
              <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${statusPill.classes}`}>
                {statusPill.label}
              </span>
              <TrustRail
                tier={primaryApplication.status === 'AWARDED' ? 'Confirmed' : 'Checked'}
                size="sm"
                showLabels={true}
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              <span>Submitted {formatIndianDate(primaryApplication.submittedAt || primaryApplication.createdAt)}</span>
            </span>
            <Link href="/applications">
              <Button variant="ghost" size="sm" className="h-6 text-xs text-lens-700 hover:text-lens-800 -mr-2 gap-1">
                <span>View application criteria</span>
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
      <TimelineFeed applicationId={selectedAppId} showStagesSummary={false} />
    </div>
  );
}

export default function TimelinePage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 flex items-center justify-center">
          <LoadingSpinner size="md" text="Loading application timeline..." />
        </div>
      }
    >
      <TimelineContent />
    </Suspense>
  );
}
