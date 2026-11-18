'use client';

import React from 'react';
import { cn } from '../../lib/utils';
import { PipelineStage, PIPELINE_STAGES } from '../../lib/presentation';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../ui/tooltip';
import { Check, X } from 'lucide-react';

export interface PipelineStripProps {
  currentStage?: PipelineStage;
  completedStages?: PipelineStage[];
  isFailed?: boolean;
  isBlocked?: boolean;
  failedStage?: PipelineStage;
  className?: string;
  compact?: boolean;
}

const STAGE_METADATA: Record<
  PipelineStage,
  { label: string; description: string }
> = {
  Secure: {
    label: 'Secure',
    description: 'Malware screening, cryptographic hashing, and safe sandbox ingestion.',
  },
  Read: {
    label: 'Read',
    description: 'Spatial character detection and word bounding box extraction.',
  },
  Classify: {
    label: 'Classify',
    description: 'Document taxonomy identification and layout pattern matching.',
  },
  Extract: {
    label: 'Extract',
    description: 'Subject marks, maximum totals, candidate roll numbers, and dates.',
  },
  Review: {
    label: 'Review',
    description: 'Human officer inspection, triage audit, and discrepancy check.',
  },
  Check: {
    label: 'Check',
    description: 'Mathematical ledger recalculation and percentage consistency.',
  },
  Authority: {
    label: 'Authority',
    description: 'Authoritative registry confirmation via DigiLocker / CBSE depository.',
  },
};

export function PipelineStrip({
  currentStage = 'Secure',
  completedStages = [],
  isFailed = false,
  isBlocked = false,
  failedStage,
  className,
  compact = false,
}: PipelineStripProps) {
  const currentIndex = PIPELINE_STAGES.indexOf(currentStage);

  return (
    <TooltipProvider delayDuration={150}>
      <div
        role="region"
        aria-label="7-Step Document Verification Pipeline"
        className={cn(
          'w-full py-2 flex items-center justify-between',
          className
        )}
      >
        <div className="w-full flex items-center">
          {PIPELINE_STAGES.map((stage, idx) => {
            const isCompleted = completedStages.includes(stage);
            const isCurrent = stage === currentStage;
            const isTargetFailed =
              (isFailed || isBlocked) &&
              (failedStage === stage || (!failedStage && isCurrent));
            const isPending = !isCompleted && !isCurrent && !isTargetFailed;

            return (
              <React.Fragment key={stage}>
                {/* Horizontal Segment Connector */}
                {idx > 0 && (
                  <div
                    aria-hidden="true"
                    className={cn(
                      'flex-1 h-0.5 min-w-3 mx-1 transition-colors rounded-full',
                      isCompleted || (idx <= currentIndex && !isFailed)
                        ? 'bg-lens-500 dark:bg-lens-600'
                        : isTargetFailed
                          ? 'bg-crimson-400 dark:bg-crimson-600'
                          : 'bg-slate-200 dark:bg-slate-800'
                    )}
                  />
                )}

                {/* Stage Node */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label={`${stage} stage: ${
                        isTargetFailed
                          ? 'Failed or blocked'
                          : isCompleted
                            ? 'Completed'
                            : isCurrent
                              ? 'In progress'
                              : 'Pending'
                      }`}
                      className={cn(
                        'relative flex items-center justify-center shrink-0 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lens-500 cursor-default',
                        compact ? 'w-6 h-6 text-[10px]' : 'w-7 h-7 text-xs',
                        // Completed state
                        isCompleted &&
                          !isTargetFailed &&
                          'bg-lens-50 dark:bg-lens-950/60 text-lens-700 dark:text-lens-300 border border-lens-400 dark:border-lens-700 shadow-2xs font-semibold',
                        // Current executing state
                        isCurrent &&
                          !isTargetFailed &&
                          'bg-white dark:bg-slate-900 text-lens-700 dark:text-lens-300 border-2 border-lens-600 dark:border-lens-400 font-bold ring-2 ring-lens-500/20 shadow-xs',
                        // Failed / blocked state
                        isTargetFailed &&
                          'bg-crimson-50 dark:bg-crimson-950/60 text-crimson-700 dark:text-crimson-300 border-2 border-crimson-500 dark:border-crimson-600 ring-2 ring-crimson-500/20 font-bold',
                        // Pending future state
                        isPending &&
                          'bg-slate-50 dark:bg-slate-900 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-800 font-medium'
                      )}
                    >
                      {/* Pulse beacon on active node */}
                      {isCurrent && !isTargetFailed && (
                        <span
                          aria-hidden="true"
                          className="absolute -inset-1 rounded-full bg-lens-400/30 animate-ping motion-reduce:animate-none pointer-events-none"
                        />
                      )}

                      {/* Icon / Number in Node */}
                      {isTargetFailed ? (
                        <X className="w-3.5 h-3.5 stroke-[2.5]" />
                      ) : isCompleted ? (
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      ) : isCurrent ? (
                        <span className="w-2 h-2 rounded-full bg-lens-600" />
                      ) : (
                        <span className="font-mono text-[10px] text-slate-400">
                          {idx + 1}
                        </span>
                      )}
                    </button>
                  </TooltipTrigger>

                  <TooltipContent
                    side="top"
                    className="max-w-xs p-2.5 bg-ink-900 text-white rounded-lg shadow-lg border border-ink-800"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-xs">
                        {idx + 1}. {STAGE_METADATA[stage].label}
                      </span>
                      <span
                        className={cn(
                          'text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded',
                          isCompleted && 'bg-lens-900/60 text-lens-300 border border-lens-700',
                          isCurrent && 'bg-amber-900/60 text-amber-300 border border-amber-700',
                          isTargetFailed && 'bg-crimson-900/60 text-crimson-300 border border-crimson-700',
                          isPending && 'text-slate-400'
                        )}
                      >
                        {isTargetFailed
                          ? 'Blocked'
                          : isCompleted
                            ? 'Passed'
                            : isCurrent
                              ? 'Active'
                              : 'Upcoming'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-snug">
                      {STAGE_METADATA[stage].description}
                    </p>
                  </TooltipContent>
                </Tooltip>
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </TooltipProvider>
  );
}
