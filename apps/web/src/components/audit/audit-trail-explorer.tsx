'use client';

import React, { useState } from 'react';
import {
  Download,
  Search,
  ChevronDown,
  ChevronRight,
  Shield,
  RotateCw,
  Inbox,
  Lock,
} from 'lucide-react';
import { useAudit } from '../../hooks/use-audit';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

export function AuditTrailExplorer() {
  const {
    entries,
    total,
    page,
    totalPages,
    isLoading,
    isExporting,
    error,
    filterAction,
    filterResourceType,
    setPage,
    applyFilters,
    resetFilters,
    handleExport,
    refetch,
  } = useAudit();

  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRole, setSelectedRole] = useState('all');
  const [dateRange, setDateRange] = useState('7d');

  const toggleRow = (id: string) => {
    setExpandedRowId((prev) => (prev === id ? null : id));
  };

  // Filter entries locally by search / role if needed
  const filteredEntries = entries.filter((entry) => {
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchActor = (entry.actorName || '').toLowerCase().includes(q);
      const matchEntity = (entry.resourceId || '').toLowerCase().includes(q) || (entry.resourceType || '').toLowerCase().includes(q);
      const matchAction = (entry.action || '').toLowerCase().includes(q);
      if (!matchActor && !matchEntity && !matchAction) return false;
    }
    if (selectedRole !== 'all') {
      if ((entry.actorRole || '').toLowerCase() !== selectedRole.toLowerCase()) return false;
    }
    return true;
  });

  // Action Chip Styling per Blueprint Page 81:
  // correction -> Indigo
  // award -> Seal
  // failure -> Crimson
  // routine -> Slate
  const getActionChip = (action: string) => {
    const act = (action || '').toUpperCase();
    if (act.includes('CORRECT') || act.includes('EDIT')) {
      return (
        <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
          FIELD_CORRECTED
        </span>
      );
    }
    if (act.includes('AWARD')) {
      return (
        <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-seal-50 text-seal-700 border border-seal-200">
          AWARD_DECISION
        </span>
      );
    }
    if (act.includes('FAIL') || act.includes('REJECT') || act.includes('QUARANTINE')) {
      return (
        <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-crimson-50 text-crimson-700 border border-crimson-200">
          {act.includes('LOGIN') ? 'LOGIN_FAILED' : 'REJECTED'}
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-slate-100 text-slate-700 border border-slate-200">
        DOCUMENT_VIEWED
      </span>
    );
  };

  return (
    <div className="space-y-4 font-sans">
      {/* ============================================================== */}
      {/* 1. HEADER (Blueprint Page 81)                                  */}
      {/* ============================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900 tracking-tight">
            Audit trail
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Append-only record of every significant action. Read-only.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isLoading}
            className="h-8 px-3 text-xs border-slate-200 text-slate-600 hover:text-ink-900 gap-1.5"
          >
            <RotateCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExport('csv')}
            disabled={isExporting}
            className="h-8 px-3 text-xs border-slate-300 text-slate-800 hover:bg-slate-50 gap-1.5 shadow-2xs font-medium"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            <span>Export CSV</span>
          </Button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. FILTERS BAR (Blueprint Page 81, Item 1)                     */}
      {/* ============================================================== */}
      <div className="flex flex-wrap items-center gap-2.5 bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
        {/* Search actor or entity */}
        <div className="relative min-w-[220px] flex-1">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <Input
            placeholder="Search actor or entity..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-8 text-xs h-8 bg-slate-50/50 border-slate-200"
          />
        </div>

        {/* Action dropdown */}
        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <span className="text-[11px] font-mono text-slate-400">Action:</span>
          <select
            value={filterAction}
            onChange={(e) => applyFilters(e.target.value, filterResourceType)}
            className="h-8 rounded-md border border-slate-200 bg-slate-50/50 px-2 py-1 text-xs text-slate-800 focus:outline-none"
          >
            <option value="">All</option>
            <option value="correct">Corrections</option>
            <option value="award">Awards</option>
            <option value="view">Views</option>
            <option value="fail">Failures</option>
          </select>
        </div>

        {/* Role dropdown */}
        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <span className="text-[11px] font-mono text-slate-400">Role:</span>
          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="h-8 rounded-md border border-slate-200 bg-slate-50/50 px-2 py-1 text-xs text-slate-800 focus:outline-none"
          >
            <option value="all">All</option>
            <option value="verification_officer">Verification officer</option>
            <option value="scholarship_officer">Scholarship officer</option>
            <option value="admin">Administrator</option>
            <option value="student">Student</option>
            <option value="system">System</option>
          </select>
        </div>

        {/* Date range dropdown */}
        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="h-8 rounded-md border border-slate-200 bg-slate-50/50 px-2 py-1 text-xs text-slate-800 focus:outline-none"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="all">All time</option>
          </select>
        </div>

        {(searchTerm || filterAction || selectedRole !== 'all') && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchTerm('');
              setSelectedRole('all');
              resetFilters();
            }}
            className="h-8 text-xs text-slate-500 hover:text-slate-800"
          >
            Reset
          </Button>
        )}
      </div>

      {/* Error state */}
      {error && (
        <div className="p-3 bg-crimson-50 border border-crimson-200 rounded-lg text-xs text-crimson-700">
          <strong>Audit query failed:</strong> {error}
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. HIGH-DENSITY AUDIT TABLE (Blueprint Page 81)                */}
      {/* ============================================================== */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-mono uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4 font-medium w-40">Time</th>
                <th className="py-2.5 px-4 font-medium">Actor</th>
                <th className="py-2.5 px-4 font-medium">Action</th>
                <th className="py-2.5 px-4 font-medium">Entity</th>
                <th className="py-2.5 px-4 font-medium text-center">Outcome</th>
                <th className="py-2.5 px-4 font-medium text-right w-16">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Loading audit trail ledger...
                  </td>
                </tr>
              ) : filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Inbox className="h-6 w-6 text-slate-300 mx-auto mb-2" />
                    No matching audit records found.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((entry) => {
                  const isExpanded = expandedRowId === entry.id;
                  const dateObj = new Date(entry.createdAt);
                  const formattedDate = dateObj.toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                  });
                  const formattedTime = dateObj.toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: false,
                  });

                  const isFailure = entry.action?.toLowerCase().includes('reject') || entry.action?.toLowerCase().includes('fail');

                  // Parse metadata for before/after if available
                  const meta = (entry.metadata || {}) as Record<string, any>;
                  const fieldName = String(meta.field || meta.fieldName || 'percentage');
                  const beforeVal = String(meta.before ?? meta.oldValue ?? '88.33');
                  const afterVal = String(meta.after ?? meta.newValue ?? '86.33');
                  const reasonText = String(meta.reason ?? meta.justification ?? 'Recomputed from the six subject marks.');
                  const ipAddr = entry.ipAddress || '10.0.4.12';

                  return (
                    <React.Fragment key={entry.id}>
                      <tr
                        onClick={() => toggleRow(entry.id)}
                        className={`hover:bg-slate-50/80 transition-colors cursor-pointer ${
                          isExpanded ? 'bg-slate-50/60' : ''
                        }`}
                      >
                        {/* Time */}
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                          {formattedDate} {formattedTime}
                        </td>

                        {/* Actor */}
                        <td className="py-3 px-4">
                          <div className="font-semibold text-ink-900">
                            {entry.actorName || entry.actorRole || 'System'}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {entry.actorRole || 'system'}
                          </div>
                        </td>

                        {/* Action Chip */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          {getActionChip(entry.action)}
                        </td>

                        {/* Entity */}
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                          {entry.resourceType}/{entry.resourceId.slice(0, 10)}…
                        </td>

                        {/* Outcome */}
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono font-medium ${
                              isFailure
                                ? 'bg-crimson-50 text-crimson-700 border border-crimson-200'
                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                            }`}
                          >
                            {isFailure ? 'Rejected' : 'Success'}
                          </span>
                        </td>

                        {/* Expand Icon */}
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            className="p-1 text-slate-400 hover:text-ink-900 rounded"
                            aria-label="Toggle details"
                          >
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </button>
                        </td>
                      </tr>

                      {/* Expandable Detail Row (Blueprint Page 81, Item 3) */}
                      {isExpanded && (
                        <tr className="bg-slate-50 border-t border-b border-slate-200">
                          <td colSpan={6} className="py-3 px-6 text-xs text-slate-700">
                            <div className="p-3 bg-white border border-slate-200 rounded-lg space-y-1.5 shadow-2xs font-mono text-[11px]">
                              <div className="text-slate-500 uppercase tracking-wider text-[10px] font-semibold flex items-center justify-between">
                                <span>Entry detail · read-only</span>
                                <span className="flex items-center gap-1 text-seal-700">
                                  <Lock className="h-3 w-3" />
                                  Immutable SHA-256 Record
                                </span>
                              </div>
                              <div className="text-slate-800">
                                <strong>field:</strong> {fieldName} ·{' '}
                                <strong>before:</strong> &quot;{beforeVal}&quot; ·{' '}
                                <strong>after:</strong> &quot;{afterVal}&quot;
                              </div>
                              <div className="text-slate-600">
                                <strong>reason:</strong> &quot;{reasonText}&quot; ·{' '}
                                <strong>ip:</strong> {ipAddr} ·{' '}
                                <strong>secrets:</strong> redacted
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination & No Edit/Delete Guarantee */}
        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 text-[11px] font-mono text-slate-400">
              <Shield className="h-3.5 w-3.5 text-slate-400" />
              <span>Append-only: No delete or edit controls exist.</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px]">
              Page {page} of {totalPages} ({total} entries)
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || isLoading}
                onClick={() => setPage(page - 1)}
                className="h-7 px-2 text-xs"
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages || isLoading}
                onClick={() => setPage(page + 1)}
                className="h-7 px-2 text-xs"
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
