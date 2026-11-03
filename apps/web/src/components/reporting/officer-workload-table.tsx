import React from 'react';
import type { OfficerWorkloadMetrics } from '@certischolar/shared';
import { Badge } from '../ui/badge';
import { UserCheck } from 'lucide-react';

interface OfficerWorkloadTableProps {
  workload: OfficerWorkloadMetrics | null;
}

export function OfficerWorkloadTable({ workload }: OfficerWorkloadTableProps) {
  if (!workload || !workload.officers || workload.officers.length === 0) {
    return (
      <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-xl border border-slate-200">
        No officer verification records found yet.
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-xs">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900 tracking-tight">
            Verification Officer Review Workload & Turnaround
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Operational throughput, approval ratios, and human-in-the-loop field corrections.
          </p>
        </div>
        <Badge variant="outline" className="text-xs font-mono text-slate-600">
          {workload.officers.length} Active Officers
        </Badge>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
            <tr>
              <th className="px-5 py-3">Officer Name</th>
              <th className="px-5 py-3">Role</th>
              <th className="px-5 py-3 text-right">Total Reviews</th>
              <th className="px-5 py-3 text-right">Approved</th>
              <th className="px-5 py-3 text-right">Rejected</th>
              <th className="px-5 py-3 text-right">Field Corrections</th>
              <th className="px-5 py-3 text-right">Returned</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {workload.officers.map((officer) => (
              <tr key={officer.officerId} className="hover:bg-slate-50/70 transition-colors">
                <td className="px-5 py-3.5 font-bold text-slate-900 flex items-center gap-2">
                  <div className="p-1.5 bg-slate-100 text-slate-600 rounded-md">
                    <UserCheck className="h-3.5 w-3.5" />
                  </div>
                  <span>{officer.officerName}</span>
                </td>

                <td className="px-5 py-3.5">
                  <Badge variant="outline" className="text-[10px] uppercase font-mono bg-slate-50 text-slate-600">
                    {officer.role.replace('_', ' ')}
                  </Badge>
                </td>

                <td className="px-5 py-3.5 text-right font-mono font-bold text-slate-900">
                  {officer.totalReviews}
                </td>

                <td className="px-5 py-3.5 text-right font-mono text-emerald-600 font-semibold">
                  {officer.approvals}
                </td>

                <td className="px-5 py-3.5 text-right font-mono text-rose-600 font-semibold">
                  {officer.rejections}
                </td>

                <td className="px-5 py-3.5 text-right font-mono text-blue-600 font-semibold">
                  {officer.correctionsCount}
                </td>

                <td className="px-5 py-3.5 text-right font-mono text-amber-600 font-semibold">
                  {officer.returnsCount}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
