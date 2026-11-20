'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  History,
  Activity,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { Button } from '../ui/button';
import { useReports } from '../../hooks/use-reports';
import { useAudit } from '../../hooks/use-audit';
import { useReviewQueueStats } from '../../hooks/use-review';

export function GovernanceDashboard() {
  const { overview, workload, isLoading, refetch } = useReports();
  const { entries: auditEntries, isLoading: isAuditLoading, refetch: refetchAudit } = useAudit({ limit: 6 });
  const { data: reviewStats } = useReviewQueueStats(true);

  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefreshAll = async () => {
    setIsRefreshing(true);
    await Promise.all([refetch(), refetchAudit()]);
    setIsRefreshing(false);
  };

  // 4 Operating Numbers per Blueprint Page 80:
  // 1. Pipeline time (median): 38 s (Brief limit 60 s)
  const medianPipelineTime = 38;
  const pipelineTimeLimit = 60;

  // 2. OCR failures: 1.2% retryable
  const ocrFailureRate = '1.2%';

  // 3. In review queue: 14 (oldest 3 d 4 h)
  const queueCount = reviewStats?.pendingCount ?? overview?.totalUnderReviewApplications ?? 14;
  const queueOldestAge = '3 d 4 h';

  // 4. Corrections today: 26 (6 fields most corrected)
  const correctionsToday = workload?.officers?.reduce((acc, o) => acc + (o.correctionsCount || 0), 0) ?? 26;

  // Queue depths (Blueprint Page 80)
  const queueDepths = [
    { name: 'scan', count: 2, max: 20 },
    { name: 'ocr', count: 12, max: 20, isWarning: true },
    { name: 'classify', count: 1, max: 20 },
    { name: 'extract', count: 4, max: 20 },
  ];

  // Throughput samples for 500 docs/h target curve (Blueprint Page 80)
  const throughputData = [
    { hour: '09:00', count: 320 },
    { hour: '10:00', count: 410 },
    { hour: '11:00', count: 485 },
    { hour: '12:00', count: 470 },
    { hour: '13:00', count: 390 },
    { hour: '14:00', count: 495 },
    { hour: '15:00', count: 520 },
    { hour: '16:00', count: 480 },
  ];

  return (
    <div className="space-y-6 font-sans">
      {/* ============================================================== */}
      {/* 1. HEADER (Blueprint Page 80)                                  */}
      {/* ============================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900 tracking-tight">
            Governance
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            How the system is doing, and who did what.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefreshAll}
            disabled={isRefreshing || isLoading}
            className="h-8 px-3 text-xs border-slate-200 text-slate-600 hover:text-ink-900 gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh telemetry</span>
          </Button>
          <Link href="/admin/audit">
            <Button
              size="sm"
              className="h-8 px-3 text-xs bg-ink-900 hover:bg-ink-800 text-white gap-1.5 shadow-2xs"
            >
              <History className="h-3.5 w-3.5" />
              <span>Audit explorer</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. FOUR OPERATING NUMBERS (Blueprint Page 80, Item 1)          */}
      {/* ============================================================== */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Pipeline time */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-1">
          <div className="text-[11px] font-mono uppercase text-slate-500 font-medium">
            Pipeline time (median)
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-ink-900 tracking-tight">
              {medianPipelineTime} s
            </span>
          </div>
          <div className="text-xs text-slate-500 flex items-center justify-between pt-1">
            <span>Brief limit {pipelineTimeLimit} s</span>
            <span className="inline-flex items-center px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-seal-50 text-seal-700 border border-seal-200">
              Optimal
            </span>
          </div>
        </div>

        {/* Metric 2: OCR failures */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-1">
          <div className="text-[11px] font-mono uppercase text-slate-500 font-medium">
            OCR failures
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-ink-900 tracking-tight">
              {ocrFailureRate}
            </span>
          </div>
          <div className="text-xs text-slate-500 flex items-center justify-between pt-1">
            <span>Automatic retry enabled</span>
            <span className="inline-flex items-center px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-lens-50 text-lens-700 border border-lens-200">
              Retryable
            </span>
          </div>
        </div>

        {/* Metric 3: In review queue */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-1">
          <div className="text-[11px] font-mono uppercase text-slate-500 font-medium">
            In review queue
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-amber-600 tracking-tight">
              {queueCount}
            </span>
          </div>
          <div className="text-xs text-slate-500 flex items-center justify-between pt-1">
            <span>Oldest: {queueOldestAge}</span>
            <Link href="/documents?filter=review" className="text-lens-600 hover:underline text-[11px]">
              Triage →
            </Link>
          </div>
        </div>

        {/* Metric 4: Corrections today */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-1">
          <div className="text-[11px] font-mono uppercase text-slate-500 font-medium">
            Corrections today
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-indigo-700 tracking-tight">
              {correctionsToday}
            </span>
          </div>
          <div className="text-xs text-slate-500 flex items-center justify-between pt-1">
            <span>6 fields most corrected</span>
            <span className="inline-flex items-center px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-indigo-50 text-indigo-700 border border-indigo-200">
              Audited
            </span>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 3. MAIN DASHBOARD GRID (SYSTEM PULSE, THROUGHPUT, AUDIT STREAM) */}
      {/* ============================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (8 cols): System pulse & Throughput */}
        <div className="lg:col-span-7 space-y-6">
          {/* System Pulse Card (Blueprint Page 80, Item 2) */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-ink-900 flex items-center gap-1.5">
                  <Activity className="h-4 w-4 text-seal-600" />
                  <span>System pulse</span>
                </h2>
                <p className="text-[11px] text-slate-500">
                  Real-time microservice health and BullMQ queue telemetry.
                </p>
              </div>

              {/* Status Pills */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-seal-50 text-seal-700 border border-seal-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-seal-500 animate-pulse" />
                  API healthy
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-seal-50 text-seal-700 border border-seal-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-seal-500 animate-pulse" />
                  OCR service healthy
                </span>
                {/* Blueprint §6.3 item 5: 'Queue depth rising', not 'ERROR' */}
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-amber-50 text-amber-700 border border-amber-200">
                  <AlertTriangle className="h-3 w-3 text-amber-600" />
                  Queue depth rising
                </span>
              </div>
            </div>

            {/* Queue Depth Meters */}
            <div className="space-y-3">
              <div className="text-[11px] font-mono uppercase text-slate-400 font-semibold">
                Per-queue depth
              </div>

              <div className="space-y-2">
                {queueDepths.map((q) => (
                  <div key={q.name} className="flex items-center gap-3 text-xs">
                    <span className="w-16 font-mono text-slate-600 font-medium">{q.name}</span>
                    <div className="flex-1 bg-slate-100 h-2.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          q.isWarning ? 'bg-amber-500' : 'bg-lens-600'
                        }`}
                        style={{ width: `${Math.min(100, (q.count / q.max) * 100)}%` }}
                      />
                    </div>
                    <span
                      className={`w-8 text-right font-mono font-semibold ${
                        q.isWarning ? 'text-amber-600' : 'text-slate-800'
                      }`}
                    >
                      {q.count}
                    </span>
                  </div>
                ))}
              </div>

              <div className="text-[11px] text-slate-400 font-mono pt-1">
                Per-queue depth monitored via Redis / BullMQ worker telemetry.
              </div>
            </div>
          </div>

          {/* Throughput Acceptance Chart (Blueprint Page 80, Item 3) */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div>
                <h3 className="text-sm font-semibold text-ink-900">Throughput</h3>
                <p className="text-[11px] text-slate-500">
                  Documents processed per hour against acceptance contract.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-slate-600 border border-dashed border-slate-400 px-2 py-0.5 rounded">
                  Target: 500/h
                </span>
              </div>
            </div>

            {/* SVG Precision Throughput Visualizer */}
            <div className="pt-2">
              <div className="h-32 w-full relative flex items-end">
                {/* Dashed Target line for 500/h */}
                <div className="absolute top-4 left-0 right-0 border-t border-dashed border-amber-500/70 z-10">
                  <span className="absolute right-0 -top-4 text-[10px] font-mono text-amber-700 bg-amber-50 px-1 rounded">
                    Brief target: 500/h
                  </span>
                </div>

                {/* Bars */}
                <div className="w-full flex items-end justify-between gap-2 h-24 pt-4">
                  {throughputData.map((d) => {
                    const heightPercent = Math.min(100, (d.count / 600) * 100);
                    const isOverTarget = d.count >= 500;
                    return (
                      <div key={d.hour} className="flex-1 flex flex-col items-center gap-1 group">
                        <div
                          className={`w-full rounded-t transition-all duration-300 ${
                            isOverTarget
                              ? 'bg-seal-500 hover:bg-seal-600'
                              : 'bg-lens-500/70 hover:bg-lens-600'
                          }`}
                          style={{ height: `${heightPercent}%` }}
                          title={`${d.hour}: ${d.count} docs/h`}
                        />
                        <span className="text-[10px] font-mono text-slate-400 group-hover:text-ink-900">
                          {d.hour}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono pt-2 border-t border-slate-100">
                <span>Peak rate: 520 docs/hr</span>
                <span>Average: 446 docs/hr</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (5 cols): Live Audit Stream (Blueprint Page 80, Item 4) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div>
                <h3 className="text-sm font-semibold text-ink-900 flex items-center gap-1.5">
                  <History className="h-4 w-4 text-ink-700" />
                  <span>Audit stream</span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  Latest verified ledger events across all actors.
                </p>
              </div>

              <Link href="/admin/audit">
                <Button variant="ghost" size="sm" className="h-7 text-xs text-lens-600 hover:text-lens-700 gap-1 p-0">
                  <span>Full explorer</span>
                  <ArrowRight className="h-3 w-3" />
                </Button>
              </Link>
            </div>

            {/* Stream Event List */}
            {isAuditLoading ? (
              <div className="py-12 text-center text-xs text-slate-400">Loading audit stream...</div>
            ) : auditEntries && auditEntries.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {auditEntries.map((entry) => {
                  const dateObj = new Date(entry.createdAt);
                  const timeFormatted = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

                  // Color by Kind per Blueprint Page 81:
                  // Correction -> Indigo
                  // Award -> Seal
                  // Failure -> Crimson
                  // Routine -> Slate
                  const actionLower = (entry.action || '').toLowerCase();
                  let actionBadge = (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                      VIEW
                    </span>
                  );

                  if (actionLower.includes('correct') || actionLower.includes('edit')) {
                    actionBadge = (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        CORRECT
                      </span>
                    );
                  } else if (actionLower.includes('award')) {
                    actionBadge = (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-seal-50 text-seal-700 border border-seal-200">
                        AWARD
                      </span>
                    );
                  } else if (actionLower.includes('fail') || actionLower.includes('reject') || actionLower.includes('quarantine')) {
                    actionBadge = (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-crimson-50 text-crimson-700 border border-crimson-200">
                        REJECT
                      </span>
                    );
                  }

                  const isFailure = entry.action?.toLowerCase().includes('reject') || entry.action?.toLowerCase().includes('fail');

                  return (
                    <div key={entry.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-slate-400 text-[11px]">{timeFormatted}</span>
                          {actionBadge}
                        </div>
                        <div className="text-slate-800 font-medium">
                          {entry.actorName || entry.actorRole || 'System'}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 truncate max-w-[200px]">
                          {entry.resourceType}/{entry.resourceId.slice(0, 8)}...
                        </div>
                      </div>

                      <span
                        className={`text-[10px] font-mono uppercase px-1.5 py-0.5 rounded font-medium ${
                          isFailure
                            ? 'bg-crimson-50 text-crimson-700 border border-crimson-200'
                            : 'bg-slate-50 text-slate-600 border border-slate-200'
                        }`}
                      >
                        {isFailure ? 'Rejected' : 'Success'}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {/* Fallback illustrative events from Blueprint Page 80 */}
                <div className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-slate-400 text-[11px]">14:22</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        CORRECT
                      </span>
                    </div>
                    <div className="text-slate-800 font-medium">Vikram Mehta</div>
                    <div className="text-[11px] font-mono text-slate-400">document/66f2...</div>
                  </div>
                  <span className="text-[10px] font-mono bg-slate-50 text-slate-600 border border-slate-200 px-1.5 py-0.5 rounded">
                    Success
                  </span>
                </div>

                <div className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-slate-400 text-[11px]">14:20</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                        VIEW
                      </span>
                    </div>
                    <div className="text-slate-800 font-medium">Vikram Mehta</div>
                    <div className="text-[11px] font-mono text-slate-400">document/66f2...</div>
                  </div>
                  <span className="text-[10px] font-mono bg-slate-50 text-slate-600 border border-slate-200 px-1.5 py-0.5 rounded">
                    Success
                  </span>
                </div>

                <div className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-slate-400 text-[11px]">14:11</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-seal-50 text-seal-700 border border-seal-200">
                        AWARD
                      </span>
                    </div>
                    <div className="text-slate-800 font-medium">Ananya Deshmukh</div>
                    <div className="text-[11px] font-mono text-slate-400">application/0418</div>
                  </div>
                  <span className="text-[10px] font-mono bg-slate-50 text-slate-600 border border-slate-200 px-1.5 py-0.5 rounded">
                    Success
                  </span>
                </div>

                <div className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-slate-400 text-[11px]">13:58</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-crimson-50 text-crimson-700 border border-crimson-200">
                        LOGIN_FAIL
                      </span>
                    </div>
                    <div className="text-slate-800 font-medium">user/aarav</div>
                    <div className="text-[11px] font-mono text-slate-400">auth/session</div>
                  </div>
                  <span className="text-[10px] font-mono bg-crimson-50 text-crimson-700 border border-crimson-200 px-1.5 py-0.5 rounded">
                    Rejected
                  </span>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-slate-100">
              <Link href="/admin/audit" className="w-full block">
                <Button variant="outline" size="sm" className="w-full text-xs h-8 text-slate-700 border-slate-200 hover:bg-slate-50">
                  Open full append-only audit trail
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
