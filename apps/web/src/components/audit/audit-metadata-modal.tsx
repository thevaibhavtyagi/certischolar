import React from 'react';
import { X, ShieldAlert, Copy, Check } from 'lucide-react';
import type { AuditEntryItem } from '@certischolar/shared';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';

interface AuditMetadataModalProps {
  entry: AuditEntryItem | null;
  onClose: () => void;
}

export function AuditMetadataModal({ entry, onClose }: AuditMetadataModalProps) {
  const [copied, setCopied] = React.useState(false);

  if (!entry) return null;

  const handleCopyJson = () => {
    navigator.clipboard.writeText(JSON.stringify(entry, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono text-xs bg-slate-100 text-slate-700">
                {entry.action}
              </Badge>
              <span className="text-xs text-slate-500 font-mono">
                ID: {entry.id}
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-1">
              Audit Event Payload & Telemetry
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Details Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
              <span className="text-slate-400 block font-medium mb-0.5">Actor Identity</span>
              <span className="text-slate-900 font-bold block">{entry.actorName || 'System'}</span>
              <span className="text-slate-500 font-mono text-[11px] block mt-0.5">Role: {entry.actorRole || 'system'}</span>
              {entry.actor && (
                <span className="text-slate-400 font-mono text-[10px] block mt-0.5">ID: {entry.actor}</span>
              )}
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
              <span className="text-slate-400 block font-medium mb-0.5">Target Resource</span>
              <span className="text-slate-900 font-bold capitalize block">{entry.resourceType}</span>
              <span className="text-slate-500 font-mono text-[11px] block mt-0.5">ID: {entry.resourceId}</span>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
              <span className="text-slate-400 block font-medium mb-0.5">Network Telemetry</span>
              <span className="text-slate-900 font-mono block">IP: {entry.ipAddress || 'Internal Loopback'}</span>
              <span className="text-slate-500 font-mono text-[11px] truncate block mt-0.5">UA: {entry.userAgent || 'Server Process'}</span>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
              <span className="text-slate-400 block font-medium mb-0.5">Timestamp & Correlation</span>
              <span className="text-slate-900 font-mono block">{new Date(entry.createdAt).toUTCString()}</span>
              <span className="text-slate-500 font-mono text-[11px] truncate block mt-0.5">Corr: {entry.correlationId || 'N/A'}</span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-700">
                Sanitized Event Metadata (JSON)
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyJson}
                className="h-7 text-xs gap-1 text-slate-600"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Payload'}</span>
              </Button>
            </div>
            <pre className="p-4 bg-slate-900 text-slate-100 rounded-xl text-xs font-mono overflow-x-auto max-h-60 leading-relaxed border border-slate-800">
              {JSON.stringify(entry.metadata || {}, null, 2)}
            </pre>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldAlert className="h-4 w-4 text-emerald-600" />
            <span>Append-only immutable record protected by database hooks.</span>
          </div>
          <Button variant="secondary" size="sm" onClick={onClose} className="text-xs">
            Close Inspector
          </Button>
        </div>
      </div>
    </div>
  );
}
