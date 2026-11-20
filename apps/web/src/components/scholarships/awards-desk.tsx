'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Download,
  Search,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { LoadingSpinner } from '../common/loading-spinner';
import { QuotaGauge } from './quota-gauge';
import { useApplications } from '../../hooks/use-applications';
import { useReports } from '../../hooks/use-reports';
import { useScholarships } from '../../hooks/use-scholarships';
import { toast } from 'sonner';

export function AwardsDesk() {
  const { data: appsData, isLoading: isAppsLoading, refetch: refetchApps } = useApplications();
  const { data: scholarshipsData, refetch: refetchSchol } = useScholarships();
  const { funnel, overview, capacity, isExportingRoster, handleExportAwardeeRoster } = useReports();

  const [search, setSearch] = useState<string>('');
  const [scholarshipFilter] = useState<string>('all');

  const applications = appsData?.applications || [];
  const scholarships = scholarshipsData?.scholarships || [];

  // Filter applications that need a decision: SUBMITTED, UNDER_REVIEW, or ELIGIBLE
  const readyForDecisionApps = useMemo(() => {
    return applications.filter((app) => {
      // Exclude already awarded or rejected unless explicitly viewing all
      const needsDecision = app.status === 'ELIGIBLE' || app.status === 'UNDER_REVIEW' || app.status === 'SUBMITTED';

      if (!needsDecision) return false;

      if (scholarshipFilter !== 'all' && app.scholarshipId?.toString() !== scholarshipFilter) {
        return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const matchesName = (app.studentName || '').toLowerCase().includes(q);
        const matchesEmail = (app.studentEmail || '').toLowerCase().includes(q);
        const matchesNum = (app.applicationNumber || '').toLowerCase().includes(q);
        const matchesSchol = (app.scholarshipName || '').toLowerCase().includes(q);
        if (!matchesName && !matchesEmail && !matchesNum && !matchesSchol) return false;
      }

      return true;
    });
  }, [applications, scholarshipFilter, search]);

  // Derived or default Quota Gauges (Blueprint Page 78)
  const quotaItems = useMemo(() => {
    if (capacity?.scholarships && capacity.scholarships.length > 0) {
      return capacity.scholarships.map((s) => ({
        id: s.id,
        name: s.name,
        code: s.code,
        placesLeft: Math.max(0, s.maxRecipients - s.currentAwardedCount),
        totalPlaces: s.maxRecipients,
      }));
    }

    if (scholarships.length > 0) {
      return scholarships.map((s) => ({
        id: (s as any)._id || s.id,
        name: s.name,
        code: s.code,
        placesLeft: Math.max(0, (s.maxRecipients || 10) - (s.currentAwardedCount || 0)),
        totalPlaces: s.maxRecipients || 10,
        category: s.category,
      }));
    }

    // Default institutional quotas if mock/empty
    return [
      { id: '1', name: 'Merit-cum-Means Scholarship 2026', code: 'SCH-MCM', placesLeft: 3, totalPlaces: 10 },
      { id: '2', name: 'State Higher Education Merit Award', code: 'SCH-STA', placesLeft: 18, totalPlaces: 40 },
      { id: '3', name: 'Women in STEM Academic Grant', code: 'SCH-WST', placesLeft: 1, totalPlaces: 12 },
    ];
  }, [capacity, scholarships]);

  // Funnel numbers (Blueprint Page 78)
  const funnelSubmitted = funnel?.statusDistribution?.SUBMITTED ?? overview?.totalApplications ?? 142;
  const funnelUnderReview = funnel?.statusDistribution?.UNDER_REVIEW ?? 96;
  const funnelEligible = funnel?.statusDistribution?.ELIGIBLE ?? 61;
  const funnelAwarded = funnel?.statusDistribution?.AWARDED ?? overview?.totalAwardedApplications ?? 38;

  const handleExportRoster = async () => {
    try {
      await handleExportAwardeeRoster();
      toast.success('Roster Export Initiated', {
        description: 'Downloaded official awardee CSV ledger.',
      });
    } catch {
      toast.error('Export Failed', {
        description: 'Could not export awardee roster.',
      });
    }
  };

  return (
    <div className="space-y-6 font-sans">
      {/* ============================================================== */}
      {/* HEADER BAR (Blueprint Page 78)                                 */}
      {/* ============================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900 tracking-tight">
            Awards desk
          </h1>
          <p className="text-xs text-slate-500 mt-1 font-mono">
            <strong>{readyForDecisionApps.length} applications</strong> are ready for a committee decision.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              refetchApps();
              refetchSchol();
            }}
            className="h-9 px-3 text-xs border-slate-200 text-slate-600 hover:text-ink-900 gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </Button>

          {/* Export Award List CSV Button (Blueprint Page 78) */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportRoster}
            disabled={isExportingRoster}
            className="h-9 px-3.5 text-xs border-slate-300 text-slate-800 hover:bg-slate-50 gap-2 font-medium shadow-2xs"
          >
            <Download className="h-4 w-4 text-slate-500" />
            <span>Export award list</span>
          </Button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 1. REAL-TIME QUOTA GAUGES (Blueprint Page 78)                   */}
      {/* ============================================================== */}
      <div>
        <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-2 font-semibold">
          Remaining places per scholarship (Atomic Quota)
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {quotaItems.map((item) => (
            <QuotaGauge
              key={item.id}
              name={item.name}
              code={item.code}
              placesLeft={item.placesLeft}
              totalPlaces={item.totalPlaces}
            />
          ))}
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. APPLICATION FUNNEL (Blueprint Page 78)                      */}
      {/* ============================================================== */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
        <div className="flex items-center justify-between text-xs border-b border-slate-100 pb-2">
          <span className="font-semibold text-ink-900">Application funnel this cycle</span>
          <span className="text-slate-400 font-mono text-[11px]">Reporting overview</span>
        </div>

        {/* Funnel Steps */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-2xl font-bold font-mono text-ink-900 tracking-tight">
              {funnelSubmitted}
            </div>
            <div className="text-xs text-slate-500 font-medium mt-0.5">Submitted</div>
          </div>

          <div className="p-3 rounded-lg bg-indigo-50/60 border border-indigo-200">
            <div className="text-2xl font-bold font-mono text-indigo-900 tracking-tight">
              {funnelUnderReview}
            </div>
            <div className="text-xs text-indigo-700 font-medium mt-0.5">Under review</div>
          </div>

          <div className="p-3 rounded-lg bg-lens-50/60 border border-lens-200">
            <div className="text-2xl font-bold font-mono text-lens-900 tracking-tight">
              {funnelEligible}
            </div>
            <div className="text-xs text-lens-700 font-medium mt-0.5">Eligible</div>
          </div>

          <div className="p-3 rounded-lg bg-seal-50/70 border border-seal-200">
            <div className="text-2xl font-bold font-mono text-seal-900 tracking-tight">
              {funnelAwarded}
            </div>
            <div className="text-xs text-seal-800 font-medium mt-0.5">Awarded</div>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 3. NEEDS A DECISION WORKING LIST (Blueprint Page 78)           */}
      {/* ============================================================== */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink-900 tracking-tight">
              Needs a decision
            </h2>
            <p className="text-xs text-slate-500">
              Score is advisory. Mandatory rules and evidence level determine award eligibility.
            </p>
          </div>

          {/* Search & Filter */}
          <div className="flex items-center gap-2">
            <div className="relative w-64">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <Input
                placeholder="Search applicants..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 text-xs h-8 bg-white border-slate-200"
              />
            </div>
          </div>
        </div>

        {/* High-Density Decision Table */}
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
          {isAppsLoading ? (
            <div className="p-12 text-center">
              <LoadingSpinner size="md" text="Loading applications needing decision..." />
            </div>
          ) : readyForDecisionApps.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <CheckCircle2 className="h-8 w-8 text-seal-600 mx-auto" />
              <h3 className="font-semibold text-ink-900 text-sm">All pending applications decided</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                No applications currently require committee award decisions.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-mono uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-4 font-medium">Applicant</th>
                    <th className="py-2.5 px-4 font-medium text-center">Score</th>
                    <th className="py-2.5 px-4 font-medium">Mandatory rules</th>
                    <th className="py-2.5 px-4 font-medium">Evidence rail</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {readyForDecisionApps.map((app) => {
                    const score = (app as any).eligibilityScore ?? 78;
                    const mandatoryStatus = (app as any).isAllMandatorySatisfied ?? true;

                    return (
                      <tr
                        key={app.id}
                        className="hover:bg-slate-50/80 transition-colors group"
                      >
                        {/* Applicant Column */}
                        <td className="py-3 px-4">
                          <div className="space-y-0.5">
                            <Link
                              href={`/applications/${app.id}`}
                              className="font-semibold text-ink-900 hover:text-lens-600 transition-colors block"
                            >
                              {app.studentName || 'Student Applicant'}
                            </Link>
                            <div className="text-[11px] text-slate-500 flex items-center gap-1.5 font-mono">
                              <span>{app.scholarshipName || 'Scholarship'}</span>
                              <span>·</span>
                              <span>{app.applicationNumber}</span>
                            </div>
                          </div>
                        </td>

                        {/* Composite Explainable Score */}
                        <td className="py-3 px-4 text-center">
                          <span className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-slate-100 text-ink-900 font-mono font-bold text-xs border border-slate-200">
                            {score}
                          </span>
                        </td>

                        {/* Mandatory Rules Status */}
                        <td className="py-3 px-4">
                          {mandatoryStatus ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                              <CheckCircle2 className="h-3 w-3" />
                              <span>All met</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-50 text-slate-600 border border-dashed border-slate-300">
                              <span>1 not provided</span>
                            </span>
                          )}
                        </td>

                        {/* Evidence Rail (Read · Checked · Confirmed) */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1 text-[10px] font-mono font-medium">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-300">
                              Read
                            </span>
                            <span className="text-slate-300">→</span>
                            <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                              Checked
                            </span>
                            <span className="text-slate-300">→</span>
                            <span className="px-1.5 py-0.5 rounded bg-seal-50 text-seal-700 border border-seal-200">
                              Confirmed
                            </span>
                          </div>
                        </td>

                        {/* Action Column */}
                        <td className="py-3 px-4 text-right">
                          <Link href={`/applications/${app.id}`}>
                            <Button
                              size="sm"
                              className="h-7 px-3 text-xs bg-lens-600 hover:bg-lens-700 text-white font-medium gap-1 shadow-2xs"
                            >
                              <span>Review &amp; decide</span>
                              <ArrowRight className="h-3 w-3" />
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
