'use client';

import React from 'react';
import { cn } from '../../lib/utils';
import { TrustTier } from '../../lib/presentation';
import { AuthoritySealIcon } from '../icons';
import { Check, ShieldCheck } from 'lucide-react';

export interface TrustRailProps {
  tier?: TrustTier;
  isConfirmedReal?: boolean;
  isSimulated?: boolean;
  size?: 'sm' | 'md';
  className?: string;
  showLabels?: boolean;
}

const TIERS: readonly TrustTier[] = ['Read', 'Checked', 'Confirmed'] as const;

export function TrustRail({
  tier = 'Read',
  isConfirmedReal = false,
  isSimulated = false,
  size = 'md',
  className,
  showLabels = true,
}: TrustRailProps) {
  const currentTierIndex = TIERS.indexOf(tier);

  return (
    <nav
      aria-label="Document Trust Ladder"
      className={cn('inline-flex items-center gap-1.5', className)}
    >
      <ol className="flex items-center gap-1 sm:gap-1.5">
        {TIERS.map((stageName, index) => {
          const isPassed = index < currentTierIndex;
          const isCurrent = index === currentTierIndex;
          const isConfirmedTier = stageName === 'Confirmed';

          // Gating check: Confirmed requires real non-simulated authority confirmation
          const isRealSealActive =
            isConfirmedTier && isCurrent && isConfirmedReal && !isSimulated;
          const isSimulatedActive = isConfirmedTier && isCurrent && isSimulated;

          return (
            <React.Fragment key={stageName}>
              {/* Connector micro-segment */}
              {index > 0 && (
                <li
                  aria-hidden="true"
                  className={cn(
                    'w-3 sm:w-4 h-0.5 rounded-full transition-colors',
                    index <= currentTierIndex
                      ? isRealSealActive
                        ? 'bg-seal-500'
                        : 'bg-lens-400 dark:bg-lens-600'
                      : 'bg-slate-200 dark:bg-slate-800'
                  )}
                />
              )}

              {/* Stage Step Pill */}
              <li
                aria-current={isCurrent ? 'step' : undefined}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full font-sans transition-all select-none',
                  size === 'sm'
                    ? 'px-2 py-0.5 text-[10px]'
                    : 'px-2.5 py-1 text-xs',
                  // Inactive / unreached stage
                  index > currentTierIndex &&
                    'bg-slate-50 dark:bg-slate-900 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-800 font-medium',
                  // Completed stage
                  isPassed &&
                    'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-medium',
                  // Active: Read
                  isCurrent &&
                    stageName === 'Read' &&
                    'bg-lens-50 dark:bg-lens-950/60 text-lens-800 dark:text-lens-200 border border-lens-300 dark:border-lens-800 font-semibold shadow-xs',
                  // Active: Checked
                  isCurrent &&
                    stageName === 'Checked' &&
                    'bg-slate-100 dark:bg-slate-800 text-ink-900 dark:text-white border border-slate-300 dark:border-slate-600 font-semibold shadow-xs',
                  // Active: Confirmed Real (Seal Green)
                  isRealSealActive &&
                    'bg-seal-50 dark:bg-seal-950/60 text-seal-800 dark:text-seal-200 border border-seal-400 dark:border-seal-700 ring-1 ring-seal-500/20 font-bold shadow-xs',
                  // Active: Confirmed Simulated (Slate/Muted, NEVER Seal Green)
                  isSimulatedActive &&
                    'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700 font-medium'
                )}
              >
                {/* Status indicator mark */}
                {isPassed && <Check className="w-3 h-3 text-slate-500 shrink-0" />}

                {isCurrent && stageName === 'Read' && (
                  <span className="w-1.5 h-1.5 rounded-full bg-lens-600 animate-pulse shrink-0" />
                )}

                {isCurrent && stageName === 'Checked' && (
                  <ShieldCheck className="w-3.5 h-3.5 text-slate-700 dark:text-slate-300 shrink-0" />
                )}

                {isRealSealActive && (
                  <AuthoritySealIcon className="w-3.5 h-3.5 text-seal-700 dark:text-seal-300 shrink-0" />
                )}

                {showLabels && (
                  <span>
                    {stageName}
                    {isSimulatedActive && (
                      <span className="ml-1 text-[9px] text-slate-500 font-normal">
                        (Simulated)
                      </span>
                    )}
                  </span>
                )}
              </li>
            </React.Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
