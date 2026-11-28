'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useApplications, useApplication } from '../../hooks/use-applications';
import { ExplainableEligibilityModal } from './explainable-eligibility-modal';
import {
  resolveApplicationEvaluation,
  resolveScholarshipMeta,
} from './evaluation-helpers';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/card';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  Award,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  Calendar,
  Sparkles,
  Search,
  Copy,
  Check,
  Quote,
  History,
  FileCheck,
  RotateCw,
} from 'lucide-react';
import type {
  ScholarshipApplicationItem,
  ApplicationStatus,
} from '@certischolar/shared';

export function StudentApplicationTracker() {
  const { data, isLoading, refetch } = useApplications();
  const [selectedApp, setSelectedApp] = useState<ScholarshipApplicationItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'AWARDED' | 'UNDER_REVIEW' | 'REJECTED'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const applications = useMemo(() => {
    return data?.applications || [];
  }, [data]);

  const selectedAppId = selectedApp
    ? String(selectedApp.id || (selectedApp as any)._id || '')
    : '';
  const selectedEvalFromList = resolveApplicationEvaluation(selectedApp);
  const { data: detailedSelectedApp, isLoading: isDetailLoading } = useApplication(
    selectedAppId,
    Boolean(isModalOpen && selectedAppId && !selectedEvalFromList)
  );
  const activeModalApp = detailedSelectedApp || selectedApp;
  const activeEvaluation = resolveApplicationEvaluation(activeModalApp);

  const handleCopyAppNo = (appNo: string) => {
    navigator.clipboard.writeText(appNo);
    setCopiedId(appNo);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleInspect = (app: ScholarshipApplicationItem) => {
    setSelectedApp(app);
    setIsModalOpen(true);
  };

  // Metrics computation
  const metrics = useMemo(() => {
    const total = applications.length;
    const awarded = applications.filter((a) => a.status === 'AWARDED');
    const underReview = applications.filter(
      (a) => a.status === 'UNDER_REVIEW' || a.status === 'SUBMITTED' || a.status === 'ELIGIBLE'
    );
    const rejected = applications.filter((a) => a.status === 'REJECTED' || a.status === 'INELIGIBLE');
    const totalAwardedAmount = awarded.reduce(
      (sum, a) => sum + (a.awardedAmount || a.grantAmount || (a.scholarshipId as any)?.grantAmount || 0),
      0
    );

    return {
      total,
      awardedCount: awarded.length,
      underReviewCount: underReview.length,
      rejectedCount: rejected.length,
      totalAwardedAmount,
    };
  }, [applications]);

  // Filtered applications
  const filteredApplications = useMemo(() => {
    return applications.filter((app: any) => {
      // Status filter
      if (activeFilter === 'AWARDED' && app.status !== 'AWARDED') return false;
      if (activeFilter === 'UNDER_REVIEW' && !['UNDER_REVIEW', 'SUBMITTED', 'ELIGIBLE'].includes(app.status)) return false;
      if (activeFilter === 'REJECTED' && !['REJECTED', 'INELIGIBLE'].includes(app.status)) return false;

      // Search filter
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const appNo = (app.applicationNumber || '').toLowerCase();
        const schName = (app.scholarshipName || app.scholarshipId?.name || '').toLowerCase();
        return appNo.includes(query) || schName.includes(query);
      }

      return true;
    });
  }, [applications, activeFilter, searchTerm]);

  const getStatusBadge = (status: ApplicationStatus) => {
    switch (status) {
      case 'AWARDED':
        return (
          <Badge className="bg-emerald-600 text-white font-bold px-3 py-1 text-xs shadow-xs">
            <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Grant Awarded
          </Badge>
        );
      case 'ELIGIBLE':
        return (
          <Badge className="bg-blue-600 text-white font-bold px-3 py-1 text-xs shadow-xs">
            <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Verified Eligible
          </Badge>
        );
      case 'INELIGIBLE':
        return (
          <Badge className="bg-rose-600 text-white font-bold px-3 py-1 text-xs shadow-xs">
            <XCircle className="w-3.5 h-3.5 mr-1" /> Ineligible
          </Badge>
        );
      case 'REJECTED':
        return (
          <Badge className="bg-slate-700 text-white font-bold px-3 py-1 text-xs shadow-xs">
            <XCircle className="w-3.5 h-3.5 mr-1" /> Application Closed
          </Badge>
        );
      case 'UNDER_REVIEW':
        return (
          <Badge className="bg-[#E27335] text-white font-bold px-3 py-1 text-xs shadow-xs">
            <Clock className="w-3.5 h-3.5 mr-1" /> Under Committee Review
          </Badge>
        );
      case 'SUBMITTED':
      default:
        return (
          <Badge variant="outline" className="text-slate-700 border-slate-300 font-semibold px-2.5 py-1 text-xs">
            <Clock className="w-3.5 h-3.5 mr-1" /> Queued / Submitted
          </Badge>
        );
    }
  };

  const renderLifecycleStepper = (status: ApplicationStatus) => {
    const isAwarded = status === 'AWARDED';
    const isRejected = status === 'REJECTED' || status === 'INELIGIBLE';
    const isUnderReview = status === 'UNDER_REVIEW' || status === 'ELIGIBLE' || isAwarded || isRejected;

    const steps = [
      { id: 1, label: 'Intake Ingestion', state: 'done' },
      { id: 2, label: 'OCR & Extraction', state: 'done' },
      { id: 3, label: 'Registry Verification', state: 'done' },
      {
        id: 4,
        label: 'Committee Review',
        state: isAwarded || isRejected ? 'done' : isUnderReview ? 'active' : 'pending',
      },
      {
        id: 5,
        label: isAwarded ? 'Disbursed' : isRejected ? 'Closed' : 'Final Award',
        state: isAwarded ? 'done' : isRejected ? 'failed' : 'pending',
      },
    ];

    return (
      <div className="py-2">
        <div className="grid grid-cols-5 gap-1.5 text-center">
          {steps.map((st) => {
            const isDone = st.state === 'done';
            const isActive = st.state === 'active';
            const isFailed = st.state === 'failed';

            return (
              <div key={st.id} className="flex flex-col items-center">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold mb-1 transition-all ${
                    isDone
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : isActive
                      ? 'bg-lens-600 text-white ring-2 ring-lens-200 animate-pulse'
                      : isFailed
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-100 text-slate-400 border border-slate-200'
                  }`}
                >
                  {isDone ? (
                    <Check className="w-3 h-3 stroke-[3]" />
                  ) : isFailed ? (
                    <XCircle className="w-3 h-3" />
                  ) : (
                    st.id
                  )}
                </div>
                <span
                  className={`text-[10px] font-medium leading-tight ${
                    isDone
                      ? 'text-emerald-800 font-semibold'
                      : isActive
                      ? 'text-lens-700 font-bold'
                      : isFailed
                      ? 'text-rose-700'
                      : 'text-slate-400'
                  }`}
                >
                  {st.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="py-16 text-center space-y-3">
        <div className="w-8 h-8 border-3 border-lens-600 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs text-slate-500 font-medium">Loading your scholarship applications...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Banner & Quick Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-ink-900 text-white p-6 rounded-2xl shadow-md border border-ink-800 relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(226,115,53,0.12),transparent_55%)]"
          aria-hidden="true"
        />
        <div className="relative z-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-lens-600/20 text-lens-300 text-xs font-semibold mb-2 border border-lens-500/30">
            <Sparkles className="w-3.5 h-3.5 text-lens-300" />
            <span>Student Application Tracking Desk</span>
          </div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2 tracking-tight">
            <Award className="w-7 h-7 text-lens-500" />
            <span>My Scholarship Applications &amp; Status</span>
          </h2>
          <p className="text-zinc-300 text-xs sm:text-sm mt-1 max-w-2xl leading-relaxed">
            Monitor real-time committee review, document qualification audits, official officer remarks,
            and final grant disbursement for all your submitted scholarships.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="text-xs bg-white/10 border-white/15 text-zinc-200 hover:bg-white/15"
          >
            <RotateCw className="w-3.5 h-3.5 mr-1" /> Refresh
          </Button>
          <Link href="/scholarships">
            <Button size="sm" className="bg-lens-600 hover:bg-lens-700 text-white text-xs gap-1.5 shadow-sm">
              <Sparkles className="w-3.5 h-3.5" /> Discover Scholarships
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Metrics Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Total Applied */}
        <Card className="border-slate-200/80 shadow-xs hover:border-slate-300 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Applications
            </CardTitle>
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
              <FileCheck className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">{metrics.total}</div>
            <p className="text-xs text-slate-500 mt-1">Submitted & registered</p>
          </CardContent>
        </Card>

        {/* Metric 2: Awarded & Disbursed */}
        <Card className="border-slate-200/80 shadow-xs hover:border-emerald-200 transition-colors bg-gradient-to-br from-white to-emerald-50/30">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
              Grants Awarded
            </CardTitle>
            <div className="p-2 bg-emerald-100 text-emerald-700 rounded-lg">
              <Award className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-700">
              {metrics.awardedCount} {metrics.awardedCount === 1 ? 'Grant' : 'Grants'}
            </div>
            <p className="text-xs text-emerald-800 font-semibold mt-1">
              ₹{metrics.totalAwardedAmount.toLocaleString('en-IN')} Disbursed
            </p>
          </CardContent>
        </Card>

        {/* Metric 3: Under Review */}
        <Card className="border-slate-200/80 shadow-xs hover:border-amber-200 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Under Committee Review
            </CardTitle>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <Clock className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">{metrics.underReviewCount}</div>
            <p className="text-xs text-slate-500 mt-1">Pending committee approval</p>
          </CardContent>
        </Card>

        {/* Metric 4: Closed / Non-selected */}
        <Card className="border-slate-200/80 shadow-xs hover:border-slate-300 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Closed / Ineligible
            </CardTitle>
            <div className="p-2 bg-slate-100 text-slate-600 rounded-lg">
              <XCircle className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-700">{metrics.rejectedCount}</div>
            <p className="text-xs text-slate-500 mt-1">Final decision recorded</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200/80 rounded-xl p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setActiveFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeFilter === 'all'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/60'
            }`}
          >
            All Applications ({metrics.total})
          </button>
          <button
            onClick={() => setActiveFilter('AWARDED')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeFilter === 'AWARDED'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
            }`}
          >
            Awarded ({metrics.awardedCount})
          </button>
          <button
            onClick={() => setActiveFilter('UNDER_REVIEW')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeFilter === 'UNDER_REVIEW'
                ? 'bg-[#E27335] text-white shadow-xs'
                : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
            }`}
          >
            Under Review ({metrics.underReviewCount})
          </button>
          <button
            onClick={() => setActiveFilter('REJECTED')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeFilter === 'REJECTED'
                ? 'bg-slate-700 text-white shadow-xs'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/60'
            }`}
          >
            Closed ({metrics.rejectedCount})
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search application number or name..."
            className="pl-8 h-9 text-xs bg-slate-50 border-slate-200"
          />
        </div>
      </div>

      {/* Applications List */}
      {filteredApplications.length === 0 ? (
        <Card className="border-slate-200 text-center py-12">
          <CardContent className="space-y-3">
            <Award className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-base font-bold text-slate-800">
              {applications.length === 0 ? 'No Applications Submitted Yet' : 'No Matching Applications Found'}
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              {applications.length === 0
                ? 'Explore verified scholarships in our catalog, run instant rule pre-checks, and apply with a single click to track governance progress here.'
                : 'Try adjusting your search query or status filter to locate your submitted applications.'}
            </p>
            {applications.length === 0 && (
              <Link href="/scholarships">
                <Button size="sm" className="bg-lens-600 hover:bg-lens-700 text-white text-xs mt-2">
                  <Sparkles className="w-3.5 h-3.5 mr-1.5" /> Discover Available Scholarships
                </Button>
              </Link>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredApplications.map((app: any) => {
            const isAwarded = app.status === 'AWARDED';
            const grantVal = app.awardedAmount || app.grantAmount || app.scholarshipId?.grantAmount || 0;
            const schName = app.scholarshipName || app.scholarshipId?.name || 'Scholarship';

            return (
              <Card
                key={app.id || app._id}
                className={`flex flex-col justify-between border transition-all hover:shadow-md ${
                  isAwarded
                    ? 'border-emerald-300/80 shadow-xs bg-white'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div>
                  <CardHeader className="pb-3 border-b border-slate-100">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200/60 px-2 py-0.5 rounded select-all">
                          {app.applicationNumber}
                        </span>
                        <button
                          onClick={() => handleCopyAppNo(app.applicationNumber)}
                          title="Copy application number"
                          className="p-1 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-100 transition-colors"
                        >
                          {copiedId === app.applicationNumber ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                      {getStatusBadge(app.status)}
                    </div>

                    <CardTitle className="text-base font-bold text-slate-900 mt-2 line-clamp-1">
                      {schName}
                    </CardTitle>

                    <CardDescription className="text-xs text-slate-500 flex items-center justify-between gap-2 mt-0.5">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        Submitted on {new Date(app.submittedAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                      {app.scholarshipId?.code && (
                        <span className="font-mono text-[10px] font-semibold text-slate-500 uppercase">
                          Code: {app.scholarshipId.code}
                        </span>
                      )}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-4 pt-3.5 text-xs">
                    {/* Celebratory or Status Banner */}
                    {isAwarded ? (
                      <div className="p-3 rounded-xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 text-emerald-950 flex items-start gap-2.5">
                        <Award className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <strong className="block text-xs font-bold text-emerald-900">
                            Scholarship Award Approved & Disbursed!
                          </strong>
                          <p className="text-[11px] text-emerald-800 leading-relaxed mt-0.5">
                            The scholarship committee has reviewed your credentials, verified all mandatory academic
                            and income thresholds, and officially disbursed the grant of{' '}
                            <span className="font-bold font-mono">₹{grantVal.toLocaleString('en-IN')}</span>.
                          </p>
                        </div>
                      </div>
                    ) : app.status === 'UNDER_REVIEW' || app.status === 'SUBMITTED' ? (
                      <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 text-amber-950 flex items-start gap-2.5">
                        <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <strong className="block text-xs font-bold text-amber-900">
                            Application Under Active Evaluation
                          </strong>
                          <p className="text-[11px] text-amber-800 leading-relaxed mt-0.5">
                            Intake marksheets and authority validations verified. Your application is currently placed in
                            the officer award triage queue.
                          </p>
                        </div>
                      </div>
                    ) : null}

                    {/* 5-Step Visual Lifecycle Stepper */}
                    <div className="bg-slate-50/70 p-3 rounded-xl border border-slate-200/70 space-y-1.5">
                      <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">
                        Application Lifecycle Progress
                      </span>
                      {renderLifecycleStepper(app.status)}
                    </div>

                    {/* Financial & Review Metadata Grid */}
                    <div className="grid grid-cols-2 gap-2 bg-slate-50/50 p-2.5 rounded-lg border border-slate-100">
                      <div>
                        <span className="text-slate-400 text-[10px] uppercase font-semibold block">Grant Allocation</span>
                        <strong className="text-sm font-bold text-emerald-700 font-mono">
                          ₹{grantVal.toLocaleString('en-IN')}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 text-[10px] uppercase font-semibold block">Decision Status</span>
                        <strong className="text-xs font-bold text-slate-800 capitalize">
                          {app.status.replace(/_/g, ' ').toLowerCase()}
                        </strong>
                      </div>
                    </div>

                    {/* Officer Remarks Callout */}
                    {app.officerRemarks && (
                      <div className="p-3 rounded-lg bg-amber-50/80 border border-amber-200/80 text-amber-950 flex items-start gap-2.5">
                        <Quote className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                        <div className="space-y-0.5">
                          <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider">
                            Official Officer Remarks
                          </span>
                          <p className="text-xs font-medium text-amber-900 italic leading-relaxed">
                            &ldquo;{app.officerRemarks}&rdquo;
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Rejection Reason Callout */}
                    {app.rejectionReason && (
                      <div className="p-3 rounded-lg bg-rose-50/80 border border-rose-200 text-rose-900 flex items-start gap-2.5">
                        <XCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                        <div className="space-y-0.5">
                          <span className="text-[10px] font-bold text-rose-800 uppercase tracking-wider">
                            Reason for Non-Selection
                          </span>
                          <p className="text-xs font-medium text-rose-900 leading-relaxed">
                            {app.rejectionReason}
                          </p>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </div>

                <div className="p-4 pt-0 border-t border-slate-100 mt-2 flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleInspect(app)}
                    className="flex-1 text-xs border-indigo-200 text-indigo-700 hover:bg-indigo-50 font-semibold"
                  >
                    <Eye className="w-3.5 h-3.5 mr-1.5" /> Explainable Criteria
                  </Button>

                  <Link href={`/timeline?applicationId=${app.id || app._id}`} className="flex-1">
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full text-xs border-slate-200 text-slate-700 hover:bg-slate-100 font-semibold"
                    >
                      <History className="w-3.5 h-3.5 mr-1.5 text-slate-500" /> Audit Timeline
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {activeModalApp && (
        <ExplainableEligibilityModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          scholarshipName={resolveScholarshipMeta(activeModalApp).name}
          evaluation={activeEvaluation}
          applicationStatus={activeModalApp.status}
          applicationNumber={activeModalApp.applicationNumber}
          isLoading={Boolean(isDetailLoading && !activeEvaluation)}
          roleMode="student"
        />
      )}
    </div>
  );
}
