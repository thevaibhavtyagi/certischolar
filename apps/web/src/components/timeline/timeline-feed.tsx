'use client';

import React from 'react';
import {
  RotateCw,
  FileText,
  Award,
  ShieldCheck,
  Cpu,
  Layers,
  Inbox,
} from 'lucide-react';
import { useTimeline } from '../../hooks/use-timeline';
import { StagesProgressBar } from './stages-progress-bar';
import { TimelineCard } from './timeline-card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';

interface TimelineFeedProps {
  studentId?: string;
  applicationId?: string;
  documentId?: string;
  showStagesSummary?: boolean;
}

export function TimelineFeed({
  studentId,
  applicationId,
  documentId,
  showStagesSummary = true,
}: TimelineFeedProps) {
  const timelineParams = React.useMemo(
    () => ({
      studentId,
      applicationId,
      documentId,
    }),
    [studentId, applicationId, documentId]
  );

  const {
    events,
    total,
    stagesSummary,
    isLoading,
    error,
    activeCategory,
    handleCategoryChange,
    refetch,
  } = useTimeline(timelineParams);

  const categories = [
    { id: 'all', label: 'All Activity', icon: Layers },
    { id: 'document', label: 'Document Intake & OCR', icon: FileText },
    { id: 'academic', label: 'Academic Calculation', icon: Award },
    { id: 'verification', label: 'Registry Verification', icon: ShieldCheck },
    { id: 'scholarship', label: 'Scholarship Lifecycle', icon: Award },
    { id: 'system', label: 'System Audit', icon: Cpu },
  ];

  return (
    <div className="space-y-6">
      {/* Top Header & Stages Progress Bar */}
      {showStagesSummary && <StagesProgressBar summary={stagesSummary} />}

      {/* Filter Tabs Bar */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => {
            const Icon = cat.icon;
            const isSelected = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => handleCategoryChange(cat.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  isSelected
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200/60'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs text-slate-600 font-mono">
            {total} {total === 1 ? 'Event' : 'Events'}
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isLoading}
            className="h-8 gap-1.5 text-xs text-slate-600"
          >
            <RotateCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
          <strong>Error loading timeline:</strong> {error}
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-3">
          <RotateCw className="h-6 w-6 animate-spin text-slate-500" />
          <p className="text-xs font-medium">Loading timeline records...</p>
        </div>
      )}

      {/* Timeline Stream */}
      {!isLoading && events.length > 0 && (
        <div className="pt-2">
          {events.map((event, idx) => (
            <TimelineCard
              key={event.id || idx}
              event={event}
              isLast={idx === events.length - 1}
            />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && events.length === 0 && (
        <div className="py-16 bg-white border border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center text-center px-4">
          <div className="p-3 bg-slate-100 rounded-full text-slate-400 mb-3">
            <Inbox className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 mb-1">
            No Timeline Events Recorded
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mb-4">
            No events match the selected category filter. Events are automatically recorded when documents are ingested, verified, or evaluated.
          </p>
          {activeCategory !== 'all' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleCategoryChange('all')}
              className="text-xs"
            >
              Reset to All Activity
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
