import React from 'react';
import { Search, Download, RotateCcw } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

interface AuditFilterBarProps {
  action: string;
  resourceType: string;
  resourceId: string;
  isExporting: boolean;
  onFilterChange: (action?: string, resourceType?: string, resourceId?: string) => void;
  onReset: () => void;
  onExport: (format: 'csv' | 'json') => void;
}

export function AuditFilterBar({
  action,
  resourceType,
  resourceId,
  isExporting,
  onFilterChange,
  onReset,
  onExport,
}: AuditFilterBarProps) {
  const resourceTypes = [
    { value: 'all', label: 'All Resources' },
    { value: 'document', label: 'Document' },
    { value: 'scholarship', label: 'Scholarship' },
    { value: 'application', label: 'Application' },
    { value: 'verification', label: 'Verification' },
    { value: 'user', label: 'User Identity' },
    { value: 'system', label: 'System' },
  ];

  return (
    <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs mb-6 space-y-3">
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Action search */}
          <div>
            <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
              Filter by Action
            </label>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                placeholder="e.g. document.uploaded"
                value={action}
                onChange={(e) => onFilterChange(e.target.value, resourceType, resourceId)}
                className="pl-8 text-xs h-9 bg-slate-50/50"
              />
            </div>
          </div>

          {/* Resource type dropdown */}
          <div>
            <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
              Resource Type
            </label>
            <select
              value={resourceType}
              onChange={(e) => onFilterChange(action, e.target.value, resourceId)}
              className="w-full h-9 rounded-md border border-slate-200 bg-slate-50/50 px-3 py-1 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-400"
            >
              {resourceTypes.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          {/* Resource ID filter */}
          <div>
            <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
              Target Resource ID
            </label>
            <Input
              placeholder="e.g. 507f1f77bcf86cd..."
              value={resourceId}
              onChange={(e) => onFilterChange(action, resourceType, e.target.value)}
              className="text-xs h-9 bg-slate-50/50 font-mono"
            />
          </div>
        </div>

        {/* Action Controls: Reset & Export */}
        <div className="flex items-center gap-2 pt-2 md:pt-4">
          <Button
            variant="outline"
            size="sm"
            onClick={onReset}
            className="h-9 px-3 text-xs gap-1.5 text-slate-600 hover:text-slate-900"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            disabled={isExporting}
            onClick={() => onExport('csv')}
            className="h-9 px-3 text-xs gap-1.5 text-slate-700 bg-slate-50 hover:bg-slate-100"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            <span>Export CSV</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            disabled={isExporting}
            onClick={() => onExport('json')}
            className="h-9 px-3 text-xs gap-1.5 text-slate-700 bg-slate-50 hover:bg-slate-100"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            <span>Export JSON</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
