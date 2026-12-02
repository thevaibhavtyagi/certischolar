'use client';

import React from 'react';
import {
  BarChart3,
  Download,
  RotateCw,
  Users,
  FileText,
  Award,
  IndianRupee,
} from 'lucide-react';
import { useReports } from '../../hooks/use-reports';
import { MetricKpiCard } from './metric-kpi-card';
import { CapacityTable } from './capacity-table';
import { OfficerWorkloadTable } from './officer-workload-table';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { toast } from 'sonner';

export function OperationalReportingDashboard() {
  const {
    overview,
    funnel,
    documents,
    verifications,
    workload,
    capacity,
    isLoading,
    isExportingRoster,
    error,
    handleExportAwardeeRoster,
    refetch,
  } = useReports();

  const onExportRosterClick = async () => {
    try {
      await handleExportAwardeeRoster();
      toast.success('Awardee roster CSV exported');
    } catch (err: any) {
      toast.error('Export Failed', {
        description: err?.message || 'Unable to export awardee roster.',
      });
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <div className="space-y-8">
      {/* Executive Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-200/80 rounded-xl p-6 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 bg-blue-100 text-blue-700 rounded-md">
              <BarChart3 className="h-4 w-4" />
            </span>
            <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
              Module M10 Operational Telemetry
            </Badge>
          </div>
          <h1 className="text-xl font-black text-slate-900 tracking-tight">
            Operational Reporting & Scholarship Analytics
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Real-time server-side database aggregations tracking student intake, verification throughput, and budget disbursements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isLoading}
            className="text-xs gap-1.5 text-slate-700"
          >
            <RotateCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh Telemetry</span>
          </Button>

          <Button
            size="sm"
            onClick={onExportRosterClick}
            disabled={isExportingRoster || isLoading}
            className="text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isExportingRoster ? 'Generating CSV...' : 'Export Awardee Roster (CSV)'}</span>
          </Button>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
          <strong>Analytics query error:</strong> {error}
        </div>
      )}

      {/* Top-Line Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricKpiCard
          title="Student Applicants"
          value={overview?.totalStudents || 0}
          subtext="Registered in National Portal"
          icon={Users}
          badge="Verified Auth"
          badgeVariant="default"
        />

        <MetricKpiCard
          title="Applications Processed"
          value={overview?.totalApplications || 0}
          subtext={`${overview?.totalAwardedApplications || 0} Awarded (${
            funnel?.awardedRatio || 0
          }% Grant Ratio)`}
          icon={Award}
          badge={`${overview?.totalUnderReviewApplications || 0} Under Review`}
          badgeVariant="warning"
        />

        <MetricKpiCard
          title="Document Verification"
          value={overview?.totalDocumentsUploaded || 0}
          subtext={`${overview?.totalDocumentsReviewed || 0} Verified by Officers`}
          icon={FileText}
          badge={`${documents?.reviewedPercentage || 0}% Reviewed`}
          badgeVariant="success"
        />

        <MetricKpiCard
          title="Committed Scholarship Funds"
          value={formatCurrency(overview?.totalFundingAwarded || 0)}
          subtext={`Cap: ${formatCurrency(overview?.totalFundingAllocated || 2500000)}`}
          icon={IndianRupee}
          badge="Disbursed"
          badgeVariant="purple"
        />
      </div>

      {/* Application Funnel & Status Breakdown */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">
              Scholarship Application Pipeline Funnel
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Live funnel stages tracking candidate applications from intake submission to final grant decision.
            </p>
          </div>
          <Badge variant="outline" className="text-xs text-slate-600 font-mono">
            Total {funnel?.totalApplications || 0} Applications
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/60">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
              01. Submitted
            </span>
            <div className="text-xl font-black text-slate-900 mb-1">
              {funnel?.statusDistribution['SUBMITTED'] || 0}
            </div>
            <span className="text-[11px] text-slate-500">Initial Queue</span>
          </div>

          <div className="p-4 bg-blue-50/70 rounded-xl border border-blue-200/60">
            <span className="text-[11px] font-bold text-blue-600 uppercase tracking-wider block mb-1">
              02. Under Review
            </span>
            <div className="text-xl font-black text-blue-900 mb-1">
              {funnel?.statusDistribution['UNDER_REVIEW'] || 0}
            </div>
            <span className="text-[11px] text-blue-600">Officer Verification</span>
          </div>

          <div className="p-4 bg-purple-50/70 rounded-xl border border-purple-200/60">
            <span className="text-[11px] font-bold text-purple-600 uppercase tracking-wider block mb-1">
              03. Eligible
            </span>
            <div className="text-xl font-black text-purple-900 mb-1">
              {funnel?.statusDistribution['ELIGIBLE'] || 0}
            </div>
            <span className="text-[11px] text-purple-600">Criteria Satisfied</span>
          </div>

          <div className="p-4 bg-emerald-50/80 rounded-xl border border-emerald-200/70">
            <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider block mb-1">
              04. Awarded
            </span>
            <div className="text-xl font-black text-emerald-900 mb-1">
              {funnel?.statusDistribution['AWARDED'] || 0}
            </div>
            <span className="text-[11px] text-emerald-700 font-semibold">Grant Approved</span>
          </div>

          <div className="p-4 bg-rose-50/70 rounded-xl border border-rose-200/60">
            <span className="text-[11px] font-bold text-rose-600 uppercase tracking-wider block mb-1">
              05. Ineligible / Rejected
            </span>
            <div className="text-xl font-black text-rose-900 mb-1">
              {(funnel?.statusDistribution['INELIGIBLE'] || 0) +
                (funnel?.statusDistribution['REJECTED'] || 0)}
            </div>
            <span className="text-[11px] text-rose-600">Criteria Not Met</span>
          </div>
        </div>
      </div>

      {/* Two Column Grid: Document Intake Health & Verification Authority Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Document Intake & Security */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                Document Intake & Security Health
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Quarantine scanning, classification, and OCR health status.
              </p>
            </div>
            <Badge variant="outline" className="text-xs font-mono text-emerald-700 bg-emerald-50 border-emerald-200">
              {documents?.quarantinedCount === 0 ? 'Clean' : `${documents?.quarantinedCount} Quarantined`}
            </Badge>
          </div>

          <div className="space-y-3">
            {Object.entries(documents?.categoryDistribution || {}).map(([cat, count]) => (
              <div key={cat} className="flex items-center justify-between text-xs">
                <span className="capitalize text-slate-700 font-medium">
                  {cat.replace(/_/g, ' ')}
                </span>
                <span className="font-mono font-bold text-slate-900">{count} Files</span>
              </div>
            ))}
            {Object.keys(documents?.categoryDistribution || {}).length === 0 && (
              <div className="text-xs text-slate-400 py-4 text-center">
                No categorized documents registered yet.
              </div>
            )}
          </div>
        </div>

        {/* Verification Depository Authority Breakdown */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                Government Verification Depository Breakdown
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Target external authoritative registries (DigiLocker NAD, CBSE, State Revenue).
              </p>
            </div>
            <Badge variant="outline" className="text-xs font-mono text-blue-700 bg-blue-50 border-blue-200">
              {verifications?.successRate || 0}% Confirmed
            </Badge>
          </div>

          <div className="space-y-3">
            {Object.entries(verifications?.adapterDistribution || {}).map(([adapterKey, stats]) => (
              <div
                key={adapterKey}
                className="flex items-center justify-between text-xs p-2.5 bg-slate-50 rounded-lg border border-slate-100"
              >
                <div>
                  <div className="font-bold text-slate-900">{adapterKey}</div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    {stats.simulated ? 'Sandbox Test Adapter' : 'Production Government Depository'}
                  </div>
                </div>
                <div className="text-right">
                  <span className="font-mono font-bold text-emerald-700 block">
                    {stats.verified} / {stats.total} Verified
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {stats.total > 0 ? Math.round((stats.verified / stats.total) * 100) : 0}% Match
                  </span>
                </div>
              </div>
            ))}
            {Object.keys(verifications?.adapterDistribution || {}).length === 0 && (
              <div className="text-xs text-slate-400 py-4 text-center">
                No external verification inquiries recorded yet.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Scholarship Capacity & Budget Utilization Table */}
      <CapacityTable capacity={capacity} />

      {/* Officer Workload Throughput Table */}
      <OfficerWorkloadTable workload={workload} />
    </div>
  );
}
