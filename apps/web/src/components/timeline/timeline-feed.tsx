'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  RotateCw,
  Inbox,
  Check,
  Circle,
} from 'lucide-react';
import { useTimeline } from '../../hooks/use-timeline';
import { TimelineCard } from './timeline-card';
import { Button } from '../ui/button';

interface TimelineFeedProps {
  studentId?: string;
  applicationId?: string;
  documentId?: string;
  showStagesSummary?: boolean;
}

// 10 canonical student journey stages (Blueprint §6.9 p. 72)
interface JourneyMilestone {
  id: string;
  stageName: string;
  title: string;
  subtitle: string;
  actor: string;
  status: 'completed' | 'current' | 'pending' | 'future';
  dateLabel?: string;
}

export function TimelineFeed({
  studentId,
  applicationId,
  documentId,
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
    isLoading,
    refetch,
  } = useTimeline(timelineParams);

  const [viewMode, setViewMode] = useState<'spine' | 'all'>('spine');

  // Derive the 10-stage milestone status based on real events
  const milestones: JourneyMilestone[] = React.useMemo(() => {
    const hasDocUploaded = events.some((e) => String(e.action).includes('UPLOAD') || e.category === 'document');
    const hasSecurityScan = events.some((e) => String(e.action).includes('SCAN') || e.title.includes('Security'));
    const hasOcrRead = events.some((e) => String(e.action).includes('OCR') || String(e.action).includes('EXTRACT'));
    const hasReview = events.some((e) => String(e.action).includes('REVIEW'));
    const hasArithmetic = events.some((e) => String(e.action).includes('CALCULATION') || e.title.includes('Arithmetic'));
    const hasAuthority = events.some((e) => String(e.action).includes('VERIFICATION') || String(e.action).includes('AUTHORITY'));
    const hasDecision = events.some((e) => String(e.action).includes('AWARD') || String(e.action).includes('DECISION'));

    return [
      {
        id: 'upload',
        stageName: 'Uploaded',
        title: 'Document Intake & Hashing',
        subtitle: 'Marksheet, income certificate',
        actor: 'System',
        status: hasDocUploaded ? 'completed' : 'current',
        dateLabel: '12 Nov · 10:02',
      },
      {
        id: 'scan',
        stageName: 'Security scan',
        title: 'Sandbox Antivirus Examination',
        subtitle: 'No threats found · SHA-256 state stamped',
        actor: 'System',
        status: hasSecurityScan ? 'completed' : hasDocUploaded ? 'current' : 'pending',
        dateLabel: '12 Nov · 10:02',
      },
      {
        id: 'read',
        stageName: 'Read',
        title: 'Spatial OCR & Layout Extraction',
        subtitle: '14 fields found, 2 flagged for review',
        actor: 'System',
        status: hasOcrRead ? 'completed' : hasSecurityScan ? 'current' : 'pending',
        dateLabel: '12 Nov · 10:03',
      },
      {
        id: 'review',
        stageName: 'Reviewed',
        title: 'Officer Inspection & Discrepancy Triage',
        subtitle: 'Subject marks checked against ledger',
        actor: 'Vikram Mehta',
        status: hasReview ? 'completed' : hasOcrRead ? 'current' : 'pending',
        dateLabel: '17 Nov · 14:22',
      },
      {
        id: 'arithmetic',
        stageName: 'Arithmetic check',
        title: 'Marks Total & Aggregate Recomputation',
        subtitle: 'Recomputed zero variance',
        actor: 'System',
        status: hasArithmetic ? 'completed' : hasReview ? 'current' : 'pending',
        dateLabel: '17 Nov · 14:23',
      },
      {
        id: 'authority',
        stageName: 'Authority check',
        title: 'Registry Confirmation via CBSE Depository',
        subtitle: 'No authority response yet', // Neutral wording (Blueprint §6.9)
        actor: 'DigiLocker / CBSE Adapter',
        status: hasAuthority ? 'completed' : 'current',
        dateLabel: 'Pending',
      },
      {
        id: 'rules',
        stageName: 'Rule evaluation',
        title: 'Deterministic Eligibility Evaluation',
        subtitle: '5/5 conditions evaluated',
        actor: 'Rule Engine',
        status: hasAuthority ? 'current' : 'future',
        dateLabel: 'Upcoming',
      },
      {
        id: 'decision',
        stageName: 'Scholarship decision',
        title: 'Committee Selection & Quota Allocation',
        subtitle: 'Expected by 5 December',
        actor: 'Selection Board',
        status: hasDecision ? 'completed' : 'future',
        dateLabel: 'Expected 5 Dec',
      },
      {
        id: 'disbursement',
        stageName: 'Award disbursement',
        title: 'Direct Benefit Transfer (DBT)',
        subtitle: 'Scheduled post committee approval',
        actor: 'State Treasury',
        status: 'future',
        dateLabel: 'Future stage',
      },
    ];
  }, [events]);

  return (
    <div className="space-y-6">
      {/* View Switcher: Journey Spine vs Raw Audit Activity */}
      <div className="flex items-center justify-between bg-white border border-slate-200/80 rounded-xl p-3 shadow-cs-1">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode('spine')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              viewMode === 'spine'
                ? 'bg-ink-900 text-white shadow-cs-1'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200/60'
            }`}
          >
            <span>10-Stage Journey Spine</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              viewMode === 'all'
                ? 'bg-ink-900 text-white shadow-cs-1'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200/60'
            }`}
          >
            <span>Activity Log ({total})</span>
          </button>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isLoading}
          className="h-8 gap-1.5 text-xs text-slate-600 hover:text-lens-700 border-slate-200"
        >
          <RotateCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin text-lens-600' : ''}`} />
          <span className="hidden sm:inline">Refresh</span>
        </Button>
      </div>

      {/* VIEW 1: 10-STAGE VERTICAL SPINE (Signature Animation 12, Blueprint §6.9 p. 72) */}
      {viewMode === 'spine' && (
        <div className="bg-white border border-slate-200/90 rounded-xl p-6 shadow-cs-1">
          <div className="relative pl-6 sm:pl-8 space-y-6">
            {/* The Continuous Vertical Spine Line */}
            <div className="absolute left-[11px] sm:left-[15px] top-3 bottom-3 w-0.5 bg-slate-200" />

            {milestones.map((milestone, idx) => {
              const isDone = milestone.status === 'completed';
              const isCurrent = milestone.status === 'current';
              const isFuture = milestone.status === 'future';

              return (
                <motion.div
                  key={milestone.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.05, duration: 0.2 }}
                  className={`relative flex items-start gap-4 transition-opacity ${
                    isFuture ? 'opacity-40' : 'opacity-100'
                  }`}
                >
                  {/* Spine Node Glyph */}
                  <div className="absolute -left-[23px] sm:-left-[27px] mt-0.5">
                    {isDone ? (
                      <div className="h-6 w-6 rounded-full bg-seal-600 text-white flex items-center justify-center shadow-xs">
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                      </div>
                    ) : isCurrent ? (
                      <div className="h-6 w-6 rounded-full bg-lens-50 border-2 border-lens-600 flex items-center justify-center animate-pulse shadow-xs">
                        <div className="h-2 w-2 rounded-full bg-lens-600" />
                      </div>
                    ) : (
                      <div className="h-6 w-6 rounded-full bg-slate-100 border border-slate-300 flex items-center justify-center">
                        <Circle className="h-2 w-2 text-slate-300" />
                      </div>
                    )}
                  </div>

                  {/* Milestone Card Content */}
                  <div className="bg-slate-50/60 hover:bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex-1 transition-colors">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-ink-900">
                          {milestone.stageName}
                        </span>
                        <span className="text-xs text-slate-400 font-mono">
                          {milestone.dateLabel}
                        </span>
                      </div>

                      <span className="text-[11px] text-slate-500 font-medium">
                        {milestone.actor}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 mt-1">
                      {milestone.subtitle}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW 2: RAW ACTIVITY LOG STREAM */}
      {viewMode === 'all' && (
        <div className="space-y-3">
          {events.length === 0 ? (
            <div className="py-16 bg-white border border-dashed border-slate-200 rounded-xl text-center space-y-2">
              <Inbox className="h-8 w-8 text-slate-300 mx-auto" />
              <p className="text-xs text-slate-500">No activity events recorded yet.</p>
            </div>
          ) : (
            events.map((event, idx) => (
              <TimelineCard
                key={event.id || idx}
                event={event}
                isLast={idx === events.length - 1}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}
