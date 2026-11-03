'use client';

import React from 'react';
import {
  Eye,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Inbox,
  Lock,
} from 'lucide-react';
import { useAudit } from '../../hooks/use-audit';
import { AuditFilterBar } from './audit-filter-bar';
import { AuditMetadataModal } from './audit-metadata-modal';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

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
    filterResourceId,
    selectedEntry,
    setSelectedEntry,
    setPage,
    applyFilters,
    resetFilters,
    handleExport,
    refetch,
  } = useAudit();

  const getActionBadgeColor = (action: string) => {
    if (action.includes('error') || action.includes('failed') || action.includes('rejected')) {
      return 'bg-rose-50 text-rose-700 border-rose-200';
    }
    if (action.includes('completed') || action.includes('approved') || action.includes('awarded')) {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (action.includes('review') || action.includes('dispatched')) {
      return 'bg-blue-50 text-blue-700 border-blue-200';
    }
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  return (
    <div className="space-y-4">
      {/* Top Banner Notice */}
      <div className="p-4 bg-slate-900 text-white rounded-xl flex items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-slate-800 rounded-lg text-emerald-400">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-tight text-white flex items-center gap-2">
              Government Compliance & Governance Audit Trail
              <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/30 text-[10px]">
                Append-Only Verified
              </Badge>
            </h2>
            <p className="text-xs text-slate-400">
              Immutable telemetry recording all state transitions across document intake, human reviews, algorithmic checks, and scholarship evaluations.
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isLoading}
          className="border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 text-xs gap-1.5"
        >
          <RotateCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Filter and Export Bar */}
      <AuditFilterBar
        action={filterAction}
        resourceType={filterResourceType}
        resourceId={filterResourceId}
        isExporting={isExporting}
        onFilterChange={applyFilters}
        onReset={resetFilters}
        onExport={handleExport}
      />

      {/* Error Banner */}
      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
          <strong>Audit query failed:</strong> {error}
        </div>
      )}

      {/* Data Table */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-4 py-3">Timestamp (UTC)</th>
                <th className="px-4 py-3">Action Event</th>
                <th className="px-4 py-3">Actor Identity</th>
                <th className="px-4 py-3">Target Resource</th>
                <th className="px-4 py-3">IP / Network</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 font-normal">
              {isLoading && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <RotateCw className="h-5 w-5 animate-spin text-slate-500" />
                      <span>Querying audit log ledger...</span>
                    </div>
                  </td>
                </tr>
              )}

              {!isLoading && entries.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Inbox className="h-6 w-6 text-slate-400" />
                      <span className="font-semibold text-slate-700">No matching audit logs found</span>
                      <span className="text-xs text-slate-400 max-w-sm">
                        Adjust your action or resource filters to explore earlier events.
                      </span>
                    </div>
                  </td>
                </tr>
              )}

              {!isLoading &&
                entries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors">
                    {/* Timestamp */}
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      {new Date(entry.createdAt).toISOString().replace('T', ' ').slice(0, 19)}
                    </td>

                    {/* Action */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Badge
                        variant="outline"
                        className={`text-[11px] font-mono font-medium ${getActionBadgeColor(entry.action)}`}
                      >
                        {entry.action}
                      </Badge>
                    </td>

                    {/* Actor */}
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 leading-tight">
                        {entry.actorName || 'Automated System'}
                      </div>
                      <div className="text-[10px] text-slate-400 uppercase font-mono">
                        {entry.actorRole || 'system'}
                      </div>
                    </td>

                    {/* Target Resource */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="capitalize font-semibold text-slate-800">
                          {entry.resourceType}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono truncate max-w-[130px]">
                        {entry.resourceId}
                      </div>
                    </td>

                    {/* Network IP */}
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {entry.ipAddress || 'Internal'}
                    </td>

                    {/* Inspect Action */}
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedEntry(entry)}
                        className="h-7 px-2 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-100 gap-1"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Inspect</span>
                      </Button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            Showing Page <span className="font-bold text-slate-800">{page}</span> of{' '}
            <span className="font-bold text-slate-800">{totalPages}</span> (Total{' '}
            <span className="font-mono font-semibold text-slate-800">{total}</span> records)
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage(page - 1)}
              className="h-8 px-2.5 text-xs gap-1"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages || isLoading}
              onClick={() => setPage(page + 1)}
              className="h-8 px-2.5 text-xs gap-1"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>

      {/* Metadata Detail Modal */}
      {selectedEntry && (
        <AuditMetadataModal
          entry={selectedEntry}
          onClose={() => setSelectedEntry(null)}
        />
      )}
    </div>
  );
}
