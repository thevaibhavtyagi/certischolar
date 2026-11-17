import React, { useState } from 'react';
import {
  FileText,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Award,
  ChevronDown,
  ChevronUp,
  Cpu,
  User,
  Info,
  Code2,
  Copy,
  Check,
  Quote,
  SlidersHorizontal,
} from 'lucide-react';
import type { TimelineEventItem, TimelineCategory, TimelineEventStatus } from '@certischolar/shared';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

interface TimelineCardProps {
  event: TimelineEventItem;
  isLast?: boolean;
}

function humanizeKey(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .replace(/^./, (str) => str.toUpperCase())
    .trim();
}

function formatActorRole(role: string): string {
  return role
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function renderFormattedValue(key: string, value: any): React.ReactNode {
  if (value === null || value === undefined) {
    return <span className="text-slate-400 italic">None</span>;
  }

  if (typeof value === 'boolean') {
    return (
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
          value
            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
            : 'bg-slate-100 text-slate-600 border border-slate-200'
        }`}
      >
        {value ? 'Verified / Yes' : 'No'}
      </span>
    );
  }

  const lowerKey = key.toLowerCase();

  // Currency amounts
  if (
    typeof value === 'number' &&
    (lowerKey.includes('amount') ||
      lowerKey.includes('grant') ||
      lowerKey.includes('fee') ||
      lowerKey.includes('disbursed'))
  ) {
    return (
      <span className="font-bold text-emerald-700 font-mono text-sm">
        ₹{value.toLocaleString('en-IN')}
      </span>
    );
  }

  // Scores / Percentages
  if (
    typeof value === 'number' &&
    (lowerKey.includes('score') ||
      lowerKey.includes('confidence') ||
      lowerKey.includes('percentage') ||
      lowerKey.includes('gpa'))
  ) {
    const displayVal =
      value <= 1 && lowerKey.includes('confidence')
        ? `${Math.round(value * 100)}%`
        : `${value}${lowerKey.includes('percentage') ? '%' : ''}`;
    return (
      <span className="inline-flex items-center gap-1 font-mono text-purple-700 font-bold bg-purple-50 border border-purple-200 px-2 py-0.5 rounded text-[11px]">
        {displayVal}
      </span>
    );
  }

  // Arrays
  if (Array.isArray(value)) {
    if (value.length === 0) return <span className="text-slate-400 italic">Empty</span>;
    return (
      <div className="flex flex-wrap gap-1 mt-0.5">
        {value.map((item, idx) => (
          <span
            key={idx}
            className="bg-slate-100 text-slate-700 border border-slate-200/80 px-2 py-0.5 rounded text-[10px] font-mono"
          >
            {typeof item === 'object' ? JSON.stringify(item) : String(item)}
          </span>
        ))}
      </div>
    );
  }

  // Nested object
  if (typeof value === 'object') {
    return (
      <div className="bg-slate-50 p-2 rounded-md border border-slate-200/70 space-y-1 text-[11px] w-full">
        {Object.entries(value).map(([subK, subV]) => (
          <div key={subK} className="flex justify-between gap-2 border-b border-slate-100 last:border-none pb-0.5 last:pb-0">
            <span className="text-slate-500 font-medium">{humanizeKey(subK)}:</span>
            <span className="font-mono text-slate-800 text-right">{String(subV)}</span>
          </div>
        ))}
      </div>
    );
  }

  // Identifiers / Codes / Numbers
  if (
    typeof value === 'string' &&
    (lowerKey.includes('id') ||
      lowerKey.includes('number') ||
      lowerKey.includes('code') ||
      lowerKey.includes('hash'))
  ) {
    return (
      <span className="font-mono text-slate-800 bg-slate-100 px-2 py-0.5 rounded text-[11px] border border-slate-200/60 select-all font-semibold">
        {value}
      </span>
    );
  }

  return <span className="text-slate-800 font-medium text-xs break-words">{String(value)}</span>;
}

export function TimelineCard({ event, isLast = false }: TimelineCardProps) {
  const [showMetadata, setShowMetadata] = useState(false);
  const [viewMode, setViewMode] = useState<'formatted' | 'raw'>('formatted');
  const [copied, setCopied] = useState(false);

  const getCategoryIcon = (category: TimelineCategory) => {
    switch (category) {
      case 'document':
        return <FileText className="h-4 w-4" />;
      case 'academic':
        return <Award className="h-4 w-4" />;
      case 'verification':
        return <ShieldCheck className="h-4 w-4" />;
      case 'scholarship':
        return <Award className="h-4 w-4" />;
      case 'system':
      default:
        return <Cpu className="h-4 w-4" />;
    }
  };

  const getCategoryBadgeClass = (category: TimelineCategory) => {
    switch (category) {
      case 'document':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'academic':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'verification':
        return 'bg-teal-50 text-teal-700 border-teal-200';
      case 'scholarship':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'system':
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const getStatusIcon = (status: TimelineEventStatus) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="h-4 w-4 text-emerald-600" />;
      case 'action_required':
        return <AlertTriangle className="h-4 w-4 text-amber-500" />;
      case 'rejected':
        return <AlertTriangle className="h-4 w-4 text-rose-600" />;
      case 'in_progress':
        return <Clock className="h-4 w-4 text-blue-500 animate-spin" />;
      case 'info':
      default:
        return <Info className="h-4 w-4 text-slate-400" />;
    }
  };

  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return isoString;
    }
  };

  const hasMetadata = event.metadata && Object.keys(event.metadata).length > 0;

  const handleCopyJson = () => {
    if (!event.metadata) return;
    navigator.clipboard.writeText(JSON.stringify(event.metadata, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Extract remarks or narrative notes if present
  const metadataObj = event.metadata as Record<string, any> | undefined;
  const remarksKey = metadataObj
    ? Object.keys(metadataObj).find((k) =>
        ['remarks', 'comment', 'comments', 'notes', 'note', 'reason', 'feedback'].includes(
          k.toLowerCase()
        )
      )
    : undefined;
  const remarksValue = remarksKey && metadataObj ? metadataObj[remarksKey] : null;

  // Remaining attributes
  const regularEntries: [string, any][] = metadataObj
    ? Object.entries(metadataObj).filter(([k]) => k !== remarksKey)
    : [];

  return (
    <div className="relative flex gap-4">
      {/* Vertical Spine */}
      {!isLast && (
        <div className="absolute left-[19px] top-9 bottom-[-16px] w-[2px] bg-slate-200" />
      )}

      {/* Node Bullet */}
      <div className="relative z-10 flex items-center justify-center h-10 w-10 rounded-full border-2 border-white bg-slate-100 shadow-xs shrink-0 text-slate-700">
        {getCategoryIcon(event.category)}
      </div>

      {/* Event Details Box */}
      <div className="flex-1 bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs mb-4 hover:border-slate-300 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className={`text-[11px] font-semibold uppercase tracking-wider ${getCategoryBadgeClass(
                event.category
              )}`}
            >
              {event.category}
            </Badge>
            <h4 className="text-sm font-bold text-slate-900 tracking-tight">
              {event.title}
            </h4>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 font-mono">
              {formatDate(event.timestamp)}
            </span>
            {getStatusIcon(event.status)}
          </div>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed mb-3">
          {event.description}
        </p>

        {/* Actor and Entity Reference Footers */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            {event.actor && (
              <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                {event.actor.isSystem ? (
                  <Cpu className="h-3 w-3 text-slate-400" />
                ) : (
                  <User className="h-3 w-3 text-slate-400" />
                )}
                <span>{event.actor.name || 'System'}</span>
                {event.actor.role && (
                  <span className="text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-medium border border-slate-200/60">
                    {formatActorRole(event.actor.role)}
                  </span>
                )}
              </span>
            )}

            {event.entityReference && (
              <span className="inline-flex items-center gap-1 text-slate-500">
                <span className="font-semibold capitalize text-slate-700">
                  {event.entityReference.entityType}:
                </span>
                <span className="font-mono text-slate-600 truncate max-w-[150px]">
                  {event.entityReference.label || event.entityReference.entityId}
                </span>
              </span>
            )}
          </div>

          {hasMetadata && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowMetadata(!showMetadata)}
              className="h-6 px-2 text-[11px] text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            >
              <span>{showMetadata ? 'Hide Details' : 'View Details'}</span>
              {showMetadata ? (
                <ChevronUp className="h-3 w-3 ml-1" />
              ) : (
                <ChevronDown className="h-3 w-3 ml-1" />
              )}
            </Button>
          )}
        </div>

        {/* Expandable Structured Details */}
        {showMetadata && hasMetadata && (
          <div className="mt-3 p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/80 space-y-3">
            {/* Control Bar inside Details */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 text-xs">
              <div className="flex items-center gap-1.5 text-slate-700 font-semibold text-[11px] uppercase tracking-wider">
                <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
                <span>Event Attributes</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
                  <button
                    onClick={() => setViewMode('formatted')}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                      viewMode === 'formatted'
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Formatted
                  </button>
                  <button
                    onClick={() => setViewMode('raw')}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                      viewMode === 'raw'
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Code2 className="h-3 w-3" />
                    <span>Raw JSON</span>
                  </button>
                </div>
                <button
                  onClick={handleCopyJson}
                  title="Copy raw JSON"
                  className="p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 transition-colors ml-1"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Mode 1: Formatted Attributes Layout */}
            {viewMode === 'formatted' ? (
              <div className="space-y-2.5">
                {/* Formatted Key-Value Grid */}
                {regularEntries.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {regularEntries.map(([k, v]) => (
                      <div
                        key={k}
                        className="p-2.5 rounded-lg bg-white border border-slate-200/70 shadow-2xs flex flex-col justify-center gap-1 hover:border-slate-300 transition-colors"
                      >
                        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                          {humanizeKey(k)}
                        </span>
                        <div className="flex items-center">
                          {renderFormattedValue(k, v)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Highlighted Remarks / Notes Section */}
                {Boolean(remarksValue) && (
                  <div className="p-3 rounded-lg bg-amber-50/80 border border-amber-200/80 text-amber-950 flex items-start gap-2.5">
                    <Quote className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider">
                        {humanizeKey(remarksKey || 'Remarks')}
                      </span>
                      <p className="text-xs font-medium text-amber-900 italic leading-relaxed">
                        &ldquo;{String(remarksValue)}&rdquo;
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Mode 2: Clean Syntax-Styled Raw JSON */
              <div className="p-3 bg-slate-900 rounded-lg text-[11px] font-mono text-emerald-400 overflow-x-auto selection:bg-emerald-800 selection:text-white shadow-inner">
                <pre className="leading-relaxed">
                  {JSON.stringify(event.metadata, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
