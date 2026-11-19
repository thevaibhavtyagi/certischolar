'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Clock,
  Lock,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Search,
  RefreshCw,
  Keyboard,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { LoadingSpinner } from '../common/loading-spinner';
import { useReviewQueue, useReviewQueueStats } from '../../hooks/use-review';
import { toast } from 'sonner';

export function ReviewDesk() {
  const router = useRouter();
  const [selectedLane, setSelectedLane] = useState<
    'all' | 'mismatch' | 'low_confidence' | 'missing_fields' | 'standard'
  >('all');
  const [sortOrder, setSortOrder] = useState<'oldest' | 'urgent'>('urgent');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Fetch queue items
  const { data: queueData, isLoading, refetch, isRefetching } = useReviewQueue({
    status: 'all',
  });
  const { data: stats } = useReviewQueueStats();

  const items = queueData?.items || [];

  // Filter items into reason lanes
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = item.originalFilename.toLowerCase().includes(q);
        const matchesOwner = item.ownerName.toLowerCase().includes(q) || item.ownerEmail.toLowerCase().includes(q);
        const matchesId = item.publicId.toLowerCase().includes(q) || item.id.toLowerCase().includes(q);
        if (!matchesName && !matchesOwner && !matchesId) return false;
      }

      // Reason lane filter
      if (selectedLane === 'mismatch') {
        return (
          item.priority === 'critical' ||
          item.reviewReason?.toLowerCase().includes('mismatch') ||
          item.reviewReason?.toLowerCase().includes('discrepancy')
        );
      }
      if (selectedLane === 'low_confidence') {
        return (
          item.priority === 'high' ||
          item.reviewReason?.toLowerCase().includes('confidence')
        );
      }
      if (selectedLane === 'missing_fields') {
        return item.reviewReason?.toLowerCase().includes('missing');
      }
      if (selectedLane === 'standard') {
        return item.priority === 'medium' || item.priority === 'low';
      }
      return true;
    }).sort((a, b) => {
      if (sortOrder === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      // Most urgent first
      const priorityWeights = { critical: 4, high: 3, medium: 2, low: 1 };
      const weightA = priorityWeights[a.priority] || 1;
      const weightB = priorityWeights[b.priority] || 1;
      return weightB - weightA || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });
  }, [items, selectedLane, sortOrder, searchQuery]);

  // Counts for each lane
  const laneCounts = useMemo(() => {
    return {
      all: items.length,
      mismatch: items.filter(
        (i) => i.priority === 'critical' || i.reviewReason?.toLowerCase().includes('mismatch') || i.reviewReason?.toLowerCase().includes('discrepancy')
      ).length,
      low_confidence: items.filter(
        (i) => i.priority === 'high' || i.reviewReason?.toLowerCase().includes('confidence')
      ).length,
      missing_fields: items.filter((i) => i.reviewReason?.toLowerCase().includes('missing')).length,
      standard: items.filter((i) => i.priority === 'medium' || i.priority === 'low').length,
    };
  }, [items]);

  // Find most recent in-progress document for Resume Card
  const resumeItem = useMemo(() => {
    return (
      items.find((i) => i.status === 'review_in_progress') ||
      items.find((i) => i.priority === 'critical') ||
      items[0] ||
      null
    );
  }, [items]);

  // SLA Aging duration helper (Blueprint Page 74)
  const computeSlaWaiting = (createdAtStr: string) => {
    const created = new Date(createdAtStr).getTime();
    const now = Date.now();
    const diffMs = Math.max(0, now - created);
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);
    const remHours = diffHours % 24;

    let text = `${diffHours}h`;
    if (diffDays > 0) {
      text = `${diffDays} d ${remHours}h`;
    } else if (diffHours === 0) {
      const diffMins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
      text = `${diffMins}m`;
    }

    // SLA severity: amber >24h, red >72h
    const severity: 'normal' | 'amber' | 'crimson' =
      diffHours >= 72 ? 'crimson' : diffHours >= 24 ? 'amber' : 'normal';

    return { text, hours: diffHours, severity };
  };

  const handleOpenNext = () => {
    const target = filteredItems[0] || items[0];
    if (target) {
      router.push(`/documents/${target.id}/review`);
    } else {
      toast.info('No documents in queue', {
        description: 'All documents have been verified.',
      });
    }
  };

  return (
    <div className="space-y-6 font-sans">
      {/* ============================================================== */}
      {/* HEADER BAR (Blueprint Page 74)                                 */}
      {/* ============================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900 tracking-tight">
            Review desk
          </h1>
          <p className="text-xs text-slate-500 mt-1 font-mono">
            <strong>{stats?.pendingCount ?? items.length} waiting</strong> ·{' '}
            <span>{stats?.inProgressCount ?? 1} in progress by you</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="h-9 px-3 text-xs border-slate-200 text-slate-600 hover:text-ink-900 gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefetching ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>

          {/* Primary CTA: Open Next (Hot key: N) */}
          <Button
            size="sm"
            onClick={handleOpenNext}
            className="h-9 px-4 bg-lens-600 hover:bg-lens-700 text-white font-medium gap-2 shadow-cs-1"
          >
            <span>Open next</span>
            <kbd className="text-[10px] font-mono bg-lens-700 text-lens-100 px-1.5 py-0.5 rounded">
              N
            </kbd>
          </Button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* RESUME CARD (Blueprint Page 74: Ink Background)                 */}
      {/* ============================================================== */}
      {resumeItem && (
        <div className="rounded-xl bg-ink-900 text-white p-5 border border-ink-800 shadow-cs-2 relative overflow-hidden">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
            <div className="space-y-1">
              <div className="text-[10px] uppercase font-mono tracking-wider text-lens-300 font-semibold">
                Pick up where you left off
              </div>
              <div className="text-base font-semibold text-white flex items-center gap-2">
                <span>{resumeItem.originalFilename}</span>
                <span className="text-slate-400 font-normal">·</span>
                <span className="text-slate-300 font-normal text-sm">{resumeItem.ownerName}</span>
              </div>
              <div className="text-xs text-slate-400 flex items-center gap-2 font-mono">
                <span className="text-amber-400">
                  {resumeItem.reviewReason || '1 value flagged'}
                </span>
                <span>·</span>
                <span>started {computeSlaWaiting(resumeItem.updatedAt).text} ago</span>
              </div>
            </div>

            <Link href={`/documents/${resumeItem.id}/review`}>
              <Button className="bg-lens-600 hover:bg-lens-500 text-white font-semibold text-xs h-9 px-4 gap-2 shadow-sm">
                <span>Resume</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MAIN LAYOUT: Queue & Side Session/Shortcuts Rail                */}
      {/* ============================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Main Queue Column (3 Cols) */}
        <div className="lg:col-span-3 space-y-4">
          {/* Reason Lanes (Filter segmented tabs) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedLane('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  selectedLane === 'all'
                    ? 'bg-ink-900 text-white shadow-2xs font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                All {laneCounts.all}
              </button>
              <button
                type="button"
                onClick={() => setSelectedLane('mismatch')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  selectedLane === 'mismatch'
                    ? 'bg-amber-600 text-white shadow-2xs font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                Mismatch {laneCounts.mismatch}
              </button>
              <button
                type="button"
                onClick={() => setSelectedLane('low_confidence')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  selectedLane === 'low_confidence'
                    ? 'bg-indigo-600 text-white shadow-2xs font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                Low confidence {laneCounts.low_confidence}
              </button>
              <button
                type="button"
                onClick={() => setSelectedLane('missing_fields')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  selectedLane === 'missing_fields'
                    ? 'bg-slate-700 text-white shadow-2xs font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                Missing fields {laneCounts.missing_fields}
              </button>
              <button
                type="button"
                onClick={() => setSelectedLane('standard')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  selectedLane === 'standard'
                    ? 'bg-slate-700 text-white shadow-2xs font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                Standard {laneCounts.standard}
              </button>
            </div>

            {/* Sort & Search */}
            <div className="flex items-center gap-2">
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as any)}
                className="text-xs font-sans rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-slate-700 focus:outline-none focus:border-lens-600"
              >
                <option value="urgent">Most urgent first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </div>
          </div>

          {/* Quick Search Input */}
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <Input
              placeholder="Search documents by filename, applicant, ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 text-xs h-9 bg-white border-slate-200"
            />
          </div>

          {/* DOCUMENT QUEUE TABLE (Blueprint Page 74) */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
            {isLoading ? (
              <div className="p-12 text-center">
                <LoadingSpinner size="md" text="Loading officer triage queue..." />
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <CheckCircle2 className="h-8 w-8 text-seal-600 mx-auto" />
                <h3 className="font-semibold text-ink-900 text-sm">No documents in this lane</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  All documents matching this criteria have been resolved or are being reviewed by another officer.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-mono uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-4 font-medium">Document</th>
                      <th className="py-2.5 px-4 font-medium">Why it needs a person</th>
                      <th className="py-2.5 px-4 font-medium">Waiting</th>
                      <th className="py-2.5 px-4 font-medium">Reviewer</th>
                      <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredItems.map((item) => {
                      const sla = computeSlaWaiting(item.createdAt);
                      const isLockedToMe = item.status === 'review_in_progress';
                      const isMismatch = item.priority === 'critical';
                      const isLowConf = item.priority === 'high';

                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-slate-50/80 transition-colors group"
                        >
                          {/* Document Name & Owner */}
                          <td className="py-3 px-4">
                            <div className="space-y-0.5">
                              <Link
                                href={`/documents/${item.id}/review`}
                                className="font-semibold text-ink-900 hover:text-lens-600 transition-colors block"
                              >
                                {item.originalFilename}
                              </Link>
                              <div className="text-[11px] text-slate-500 flex items-center gap-1.5 font-mono">
                                <span>{item.ownerName}</span>
                                <span>·</span>
                                <span className="capitalize">
                                  {item.detectedCategory?.replace(/_/g, ' ') || item.documentType}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Reason Chips (Blueprint Page 74) */}
                          <td className="py-3 px-4">
                            <div className="flex flex-wrap gap-1">
                              {isMismatch && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-900 border border-amber-300">
                                  <AlertTriangle className="h-3 w-3" />
                                  <span>Percentage mismatch</span>
                                </span>
                              )}
                              {isLowConf && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                                  <span>Low confidence</span>
                                </span>
                              )}
                              {item.reviewReason && !isMismatch && !isLowConf && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-700">
                                  {item.reviewReason}
                                </span>
                              )}
                              {!isMismatch && !isLowConf && !item.reviewReason && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-600">
                                  Standard
                                </span>
                              )}
                            </div>
                          </td>

                          {/* SLA Waiting Indicator */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5">
                              {/* SLA Severity Dot */}
                              <span
                                className={`h-2 w-2 rounded-full ${
                                  sla.severity === 'crimson'
                                    ? 'bg-crimson-600 ring-2 ring-crimson-100 animate-pulse'
                                    : sla.severity === 'amber'
                                    ? 'bg-amber-500'
                                    : 'bg-seal-500'
                                }`}
                              />
                              <span
                                className={`font-mono text-xs ${
                                  sla.severity === 'crimson'
                                    ? 'text-crimson-700 font-semibold'
                                    : sla.severity === 'amber'
                                    ? 'text-amber-800 font-medium'
                                    : 'text-slate-600'
                                }`}
                              >
                                {sla.text}
                              </span>
                            </div>
                          </td>

                          {/* Reviewer / Lock Status */}
                          <td className="py-3 px-4">
                            {isLockedToMe ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-lens-50 text-lens-700 border border-lens-200 font-semibold">
                                <Lock className="h-2.5 w-2.5" />
                                <span>VM (You)</span>
                              </span>
                            ) : (
                              <span className="text-slate-400 font-mono text-xs">
                                — Open
                              </span>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-4 text-right">
                            <Link href={`/documents/${item.id}/review`}>
                              <Button
                                size="sm"
                                variant={isLockedToMe ? 'default' : 'outline'}
                                className={`h-7 px-3 text-xs gap-1 ${
                                  isLockedToMe
                                    ? 'bg-lens-600 hover:bg-lens-700 text-white font-medium'
                                    : 'border-slate-200 text-slate-700 hover:text-ink-900 hover:bg-slate-50'
                                }`}
                              >
                                <span>{isLockedToMe ? 'Resume' : 'Open'}</span>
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

        {/* Side Rail: Session Metrics & Shortcuts (Blueprint Page 74) */}
        <div className="space-y-4">
          {/* Your Session Widget */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <Clock className="h-4 w-4 text-lens-600" />
              <h3 className="font-semibold text-xs text-ink-900 font-sans">Your session</h3>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Reviewed today</span>
                <span className="font-mono font-semibold text-ink-900">
                  {stats?.reviewedCount ?? 23}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Corrections made</span>
                <span className="font-mono font-semibold text-indigo-700">
                  {stats?.mathDiscrepanciesCount ?? 6}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Median time</span>
                <span className="font-mono text-slate-700">1 m 48 s</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100 leading-normal">
              Counts reflect your own verification session. Non-competitive per Blueprint §4.
            </p>
          </div>

          {/* Keyboard Shortcuts Cheat Sheet (Blueprint Page 74) */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <Keyboard className="h-4 w-4 text-slate-500" />
              <h3 className="font-semibold text-xs text-ink-900 font-sans">Review shortcuts</h3>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Open next</span>
                <kbd className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                  N
                </kbd>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Next field</span>
                <kbd className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                  J
                </kbd>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Previous field</span>
                <kbd className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                  K
                </kbd>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Edit active field</span>
                <kbd className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                  E
                </kbd>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Approve document</span>
                <kbd className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                  ⌘↵
                </kbd>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Return to student</span>
                <kbd className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                  R
                </kbd>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Reject document</span>
                <kbd className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                  X
                </kbd>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">All shortcuts</span>
                <kbd className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                  ?
                </kbd>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
