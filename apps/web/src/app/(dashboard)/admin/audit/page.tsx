'use client';

import React from 'react';
import { AuditTrailExplorer } from '../../../../components/audit/audit-trail-explorer';
import { ShieldCheck } from 'lucide-react';
import { Badge } from '../../../../components/ui/badge';

export default function AdminAuditPage() {
  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200/80 rounded-xl p-6 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 bg-slate-100 text-slate-800 rounded-md">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <Badge variant="outline" className="text-xs bg-slate-100 text-slate-700 border-slate-200 font-semibold">
              Module M10 Compliance Ledger
            </Badge>
          </div>
          <h1 className="text-xl font-black text-slate-900 tracking-tight">
            Security & Governance Audit Trail Explorer
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Immutable, append-only operational log recording all human actions, machine decisions, and external verification transactions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge className="bg-emerald-600 text-white font-mono text-xs">
            SOC2 / ISO Compliant
          </Badge>
        </div>
      </div>

      {/* Audit Explorer Explorer */}
      <AuditTrailExplorer />
    </div>
  );
}
