'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  RotateCw,
  Inbox,
  Check,
  Circle,
  UploadCloud,
} from 'lucide-react';
import { useTimeline } from '../../hooks/use-timeline';
import { TimelineCard } from './timeline-card';
import { Button } from '../ui/button';
import { formatIndianDate } from '../../lib/format';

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

  // Match real audit and lifecycle events (case-insensitive because AuditAction values are lowercase dot-separated)
  const actUpper = (action: unknown) => String(action || '').toUpperCase();
  const uploadEvt =
    events.find((e) => actUpper(e.action).includes('UPLOAD')) ||
    events.find((e) => e.category === 'document');
  const scanEvt = events.find(
    (e) => actUpper(e.action).includes('SCAN') || actUpper(e.action).includes('STORED') || e.title.includes('Security')
  );
  const ocrEvt = events.find(
    (e) => actUpper(e.action).includes('OCR') || actUpper(e.action).includes('EXTRACT')
  );
  const reviewEvt = events.find((e) => actUpper(e.action).includes('REVIEW'));
  const arithmeticEvt = events.find(
    (e) => actUpper(e.action).includes('CALCULATION') || e.title.includes('Arithmetic')
  );
  const authorityEvt = events.find(
    (e) => actUpper(e.action).includes('VERIFICATION') || actUpper(e.action).includes('AUTHORITY')
  );
  const rulesEvt = events.find(
    (e) =>
      actUpper(e.action).includes('EVALUATION') ||
      actUpper(e.action).includes('RECOMMENDATION') ||
      actUpper(e.action).includes('RULE') ||
      actUpper(e.action).includes('APPLICATION')
  );
  const decisionEvt = events.find(
    (e) =>
      actUpper(e.action).includes('AWARD') ||
      actUpper(e.action).includes('REJECT') ||
      actUpper(e.action).includes('DECISION')
  );
  const appEvt = events.find((e) => actUpper(e.action).includes('APPLICATION'));

  const hasAnyJourneyActivity = Boolean(uploadEvt || scanEvt || ocrEvt || reviewEvt || appEvt);

  // Derive the 10-stage milestone status based strictly on real events (zero hardcoded mock dates/names)
  const milestones: JourneyMilestone[] = React.useMemo(() => {
    if (!hasAnyJourneyActivity) {
      return [
        {
          id: 'upload',
          stageName: 'Uploaded',
          title: 'Document Intake & Hashing',
          subtitle: 'Awaiting credential upload (marksheet or proof)',
          actor: 'Applicant',
          status: 'pending',
          dateLabel: 'Not started',
        },
        {
          id: 'scan',
          stageName: 'Security scan',
          title: 'Sandbox Antivirus Examination',
          subtitle: 'Quarantine sandbox will scan uploaded file and stamp SHA-256 hash',
          actor: 'System',
          status: 'pending',
          dateLabel: 'Pending',
        },
        {
          id: 'read',
          stageName: 'Read',
          title: 'Spatial OCR & Layout Extraction',
          subtitle: 'Extracts academic and income fields with bounding box confidence',
          actor: 'OCR Engine',
          status: 'pending',
          dateLabel: 'Pending',
        },
        {
          id: 'review',
          stageName: 'Reviewed',
          title: 'Officer Inspection & Discrepancy Triage',
          subtitle: 'Human verification by scholarship review officer',
          actor: 'Verification Officer',
          status: 'pending',
          dateLabel: 'Pending',
        },
        {
          id: 'arithmetic',
          stageName: 'Arithmetic check',
          title: 'Marks Total & Aggregate Recomputation',
          subtitle: 'Independent verification of subject marks sum and percentages',
          actor: 'Consistency Engine',
          status: 'pending',
          dateLabel: 'Pending',
        },
        {
          id: 'authority',
          stageName: 'Authority check',
          title: 'Registry Confirmation via Issuing Authority',
          subtitle: 'No authority check initiated yet',
          actor: 'DigiLocker / CBSE',
          status: 'pending',
          dateLabel: 'Pending',
        },
        {
          id: 'rules',
          stageName: 'Rule evaluation',
          title: 'Deterministic Eligibility Evaluation',
          subtitle: 'Rule engine evaluates merit, domicile, and income conditions',
          actor: 'Rule Engine',
          status: 'future',
          dateLabel: 'Upcoming',
        },
        {
          id: 'decision',
          stageName: 'Scholarship decision',
          title: 'Committee Selection & Quota Allocation',
          subtitle: 'Formal selection recorded upon committee evaluation',
          actor: 'Selection Board',
          status: 'future',
          dateLabel: 'Upcoming',
        },
        {
          id: 'disbursement',
          stageName: 'Award disbursement',
          title: 'Direct Benefit Transfer (DBT)',
          subtitle: 'Disbursement scheduled post approval',
          actor: 'State Treasury',
          status: 'future',
          dateLabel: 'Future stage',
        },
      ];
    }

    return [
      {
        id: 'upload',
        stageName: 'Uploaded',
        title: 'Document Intake & Hashing',
        subtitle: uploadEvt ? (uploadEvt.entityReference?.label || uploadEvt.title || 'Document uploaded') : 'Awaiting credential upload',
        actor: uploadEvt?.actor?.name || 'Applicant',
        status: uploadEvt ? 'completed' : 'current',
        dateLabel: uploadEvt ? formatIndianDate(uploadEvt.timestamp) : 'Pending',
      },
      {
        id: 'scan',
        stageName: 'Security scan',
        title: 'Sandbox Antivirus Examination',
        subtitle: scanEvt ? (scanEvt.description || 'No threats detected · SHA-256 stamped') : 'Quarantine security screening',
        actor: 'System',
        status: scanEvt ? 'completed' : uploadEvt ? 'current' : 'pending',
        dateLabel: scanEvt ? formatIndianDate(scanEvt.timestamp) : 'Pending',
      },
      {
        id: 'read',
        stageName: 'Read',
        title: 'Spatial OCR & Layout Extraction',
        subtitle: ocrEvt ? (ocrEvt.description || 'Spatial OCR and layout extraction completed') : 'Awaiting text and layout extraction',
        actor: 'OCR Engine',
        status: ocrEvt ? 'completed' : scanEvt ? 'current' : 'pending',
        dateLabel: ocrEvt ? formatIndianDate(ocrEvt.timestamp) : 'Pending',
      },
      {
        id: 'review',
        stageName: 'Reviewed',
        title: 'Officer Inspection & Discrepancy Triage',
        subtitle: reviewEvt ? (reviewEvt.description || 'Human verification completed') : 'Queued for officer inspection',
        actor: reviewEvt?.actor?.name || 'Verification Officer',
        status: reviewEvt ? 'completed' : ocrEvt ? 'current' : 'pending',
        dateLabel: reviewEvt ? formatIndianDate(reviewEvt.timestamp) : 'Pending',
      },
      {
        id: 'arithmetic',
        stageName: 'Arithmetic check',
        title: 'Marks Total & Aggregate Recomputation',
        subtitle: arithmeticEvt ? (arithmeticEvt.description || 'Arithmetic recomputation verified') : 'Recomputes marks sum and percentage',
        actor: 'Consistency Engine',
        status: arithmeticEvt ? 'completed' : reviewEvt ? 'current' : 'pending',
        dateLabel: arithmeticEvt ? formatIndianDate(arithmeticEvt.timestamp) : 'Pending',
      },
      {
        id: 'authority',
        stageName: 'Authority check',
        title: 'Registry Confirmation via CBSE Depository',
        subtitle: authorityEvt ? (authorityEvt.description || 'Authority confirmation received') : 'No authority response yet',
        actor: 'DigiLocker / CBSE',
        status: authorityEvt ? 'completed' : arithmeticEvt ? 'current' : 'pending',
        dateLabel: authorityEvt ? formatIndianDate(authorityEvt.timestamp) : 'Pending',
      },
      {
        id: 'rules',
        stageName: 'Rule evaluation',
        title: 'Deterministic Eligibility Evaluation',
        subtitle: rulesEvt ? (rulesEvt.description || 'Eligibility rules evaluated') : 'Deterministic eligibility evaluation',
        actor: 'Rule Engine',
        status: rulesEvt ? 'completed' : authorityEvt ? 'current' : 'future',
        dateLabel: rulesEvt ? formatIndianDate(rulesEvt.timestamp) : 'Upcoming',
      },
      {
        id: 'decision',
        stageName: 'Scholarship decision',
        title: 'Committee Selection & Quota Allocation',
        subtitle: decisionEvt ? (decisionEvt.description || 'Scholarship committee decision recorded') : 'Committee review & selection',
        actor: 'Selection Board',
        status: decisionEvt ? 'completed' : rulesEvt ? 'current' : 'future',
        dateLabel: decisionEvt ? formatIndianDate(decisionEvt.timestamp) : 'Upcoming',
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
  }, [hasAnyJourneyActivity, uploadEvt, scanEvt, ocrEvt, reviewEvt, arithmeticEvt, authorityEvt, rulesEvt, decisionEvt]);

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
          {!hasAnyJourneyActivity && (
            <div className="mb-6 p-4 rounded-xl bg-lens-50/70 border border-lens-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-lens-100 text-lens-700 shrink-0">
                  <UploadCloud className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-semibold text-ink-900">Awaiting your first document upload</span>
                  <p className="text-slate-600 mt-0.5">
                    Upload your marksheet to begin tracking your application through all 10 stages of the verification spine.
                  </p>
                </div>
              </div>
              <Link href="/documents/upload">
                <Button size="sm" className="bg-lens-600 hover:bg-lens-700 text-white text-xs shrink-0 shadow-cs-1">
                  Upload marksheet
                </Button>
              </Link>
            </div>
          )}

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
