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
} from 'lucide-react';
import type { TimelineEventItem, TimelineCategory, TimelineEventStatus } from '@certischolar/shared';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

interface TimelineCardProps {
  event: TimelineEventItem;
  isLast?: boolean;
}

export function TimelineCard({ event, isLast = false }: TimelineCardProps) {
  const [showMetadata, setShowMetadata] = useState(false);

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
            <Badge variant="outline" className={`text-[11px] font-semibold uppercase tracking-wider ${getCategoryBadgeClass(event.category)}`}>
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
                  <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                    {event.actor.role}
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

        {/* Expandable Technical Metadata */}
        {showMetadata && hasMetadata && (
          <div className="mt-3 p-3 bg-slate-50 rounded-lg border border-slate-200/70 text-xs font-mono text-slate-700 overflow-x-auto">
            <pre className="text-[11px] leading-tight">
              {JSON.stringify(event.metadata, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
