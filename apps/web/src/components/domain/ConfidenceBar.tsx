'use client';

import React from 'react';
import { cn } from '../../lib/utils';
import { formatPercentage } from '../../lib/format';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../ui/tooltip';

export interface ConfidenceBarProps {
  confidence: number | null | undefined; // 0.0 to 1.0 or 0 to 100
  threshold?: number; // default 0.80
  size?: 'sm' | 'md';
  showLabel?: boolean;
  className?: string;
}

export function ConfidenceBar({
  confidence,
  threshold = 0.8,
  size = 'md',
  showLabel = true,
  className,
}: ConfidenceBarProps) {
  // Normalize to 0.0 - 1.0 scale
  let rawScore = 0;
  if (typeof confidence === 'number' && !isNaN(confidence)) {
    rawScore = confidence > 1 ? confidence / 100 : confidence;
    rawScore = Math.max(0, Math.min(1, rawScore));
  }

  const percentage = rawScore * 100;
  const isLow = rawScore < threshold;
  const isHigh = rawScore >= 0.9;

  // Tone styling
  const fillToneClass = isLow
    ? 'bg-amber-500 dark:bg-amber-400'
    : isHigh
      ? 'bg-seal-600 dark:bg-seal-400'
      : 'bg-lens-600 dark:bg-lens-400';

  const textToneClass = isLow
    ? 'text-amber-700 dark:text-amber-300 font-semibold'
    : isHigh
      ? 'text-seal-700 dark:text-seal-300 font-medium'
      : 'text-lens-800 dark:text-lens-200 font-medium';

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            className={cn('inline-flex items-center gap-2 select-none', className)}
            role="meter"
            aria-label="Extraction Confidence Score"
            aria-valuenow={Math.round(percentage)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            {/* Meter Bar */}
            <div
              className={cn(
                'relative bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden border border-slate-200/80 dark:border-slate-700/80',
                size === 'sm' ? 'w-14 h-1.5' : 'w-20 h-2'
              )}
            >
              <div
                className={cn('h-full rounded-full transition-all duration-300', fillToneClass)}
                style={{ width: `${percentage}%` }}
              />
            </div>

            {/* Numerical Label */}
            {showLabel && (
              <span
                className={cn(
                  'font-mono text-xs tabular-nums',
                  size === 'sm' && 'text-[11px]',
                  textToneClass
                )}
              >
                {formatPercentage(percentage, 1)}
              </span>
            )}
          </div>
        </TooltipTrigger>

        <TooltipContent
          side="top"
          className="p-2 bg-ink-900 text-white text-[11px] rounded-lg shadow-md border border-ink-800"
        >
          <div className="flex items-center justify-between gap-3 font-mono">
            <span>Score: {rawScore.toFixed(3)}</span>
            <span
              className={cn(
                'px-1.5 py-0.2 rounded text-[10px] uppercase font-bold',
                isLow
                  ? 'bg-amber-950 text-amber-300 border border-amber-800'
                  : 'bg-lens-950 text-lens-300 border border-lens-800'
              )}
            >
              {isLow ? 'Low Confidence (<0.80)' : isHigh ? 'High Confidence' : 'Acceptable'}
            </span>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
