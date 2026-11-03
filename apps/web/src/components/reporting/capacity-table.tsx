import React from 'react';
import type { ScholarshipCapacityMetrics } from '@certischolar/shared';
import { Badge } from '../ui/badge';

interface CapacityTableProps {
  capacity: ScholarshipCapacityMetrics | null;
}

export function CapacityTable({ capacity }: CapacityTableProps) {
  if (!capacity || !capacity.scholarships || capacity.scholarships.length === 0) {
    return (
      <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-xl border border-slate-200">
        No active scholarship capacity records found.
      </div>
    );
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-xs">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900 tracking-tight">
            Scholarship Funding Capacity & Quota Utilization
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time tracking of committed funds versus allocated state budget caps.
          </p>
        </div>
        <Badge variant="outline" className="text-xs font-mono text-slate-600">
          {capacity.scholarships.length} Active Schemes
        </Badge>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
            <tr>
              <th className="px-5 py-3">Scheme & Code</th>
              <th className="px-5 py-3 text-right">Per-Student Grant</th>
              <th className="px-5 py-3 text-center">Quota Progress</th>
              <th className="px-5 py-3 text-right">Committed Budget</th>
              <th className="px-5 py-3 text-right">Total Budget</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {capacity.scholarships.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                <td className="px-5 py-3.5">
                  <div className="font-bold text-slate-900">{s.name}</div>
                  <div className="text-[10px] text-slate-400 font-mono">{s.code}</div>
                </td>

                <td className="px-5 py-3.5 text-right font-mono font-semibold text-slate-800">
                  {formatCurrency(s.grantAmount)}
                </td>

                <td className="px-5 py-3.5 text-center min-w-[160px]">
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="font-bold text-slate-800">
                      {s.currentAwardedCount} / {s.maxRecipients} Awarded
                    </span>
                    <span className="text-slate-500 font-mono">
                      {s.utilizationPercentage}%
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        s.utilizationPercentage >= 90
                          ? 'bg-rose-500'
                          : s.utilizationPercentage >= 60
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(100, s.utilizationPercentage)}%` }}
                    />
                  </div>
                </td>

                <td className="px-5 py-3.5 text-right font-mono text-emerald-700 font-bold">
                  {formatCurrency(s.committedBudget)}
                </td>

                <td className="px-5 py-3.5 text-right font-mono text-slate-600">
                  {formatCurrency(s.totalBudget)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
