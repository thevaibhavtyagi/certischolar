'use client';

import React from 'react';
import { cn } from '../../lib/utils';
import { AuthoritySealIcon, LedgerLockIcon } from '../icons';
import { formatIndianDate } from '../../lib/format';

export interface SealBadgeProps {
  authorityName: string;
  referenceId?: string;
  verifiedAt?: string | Date;
  isSimulated?: boolean;
  ledgerHash?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function SealBadge({
  authorityName,
  referenceId,
  verifiedAt,
  isSimulated = false,
  ledgerHash,
  size = 'md',
  className,
}: SealBadgeProps) {
  const formattedDate = verifiedAt ? formatIndianDate(verifiedAt) : 'Authoritative Record';
  const shortHash = ledgerHash ? `${ledgerHash.slice(0, 8)}...${ledgerHash.slice(-6)}` : undefined;

  return (
    <div
      role="region"
      aria-label={isSimulated ? 'Simulated verification badge' : 'Authoritative verification seal'}
      className={cn(
        'relative rounded-xl border transition-all flex flex-col justify-between overflow-hidden select-none',
        isSimulated
          ? 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800'
          : 'bg-gradient-to-br from-seal-50/80 via-white to-seal-50/40 dark:from-seal-950/40 dark:via-slate-900 dark:to-seal-950/20 border-seal-300 dark:border-seal-800 shadow-sm ring-1 ring-seal-500/10',
        size === 'sm' && 'p-2.5 max-w-xs',
        size === 'md' && 'p-3.5 max-w-sm',
        size === 'lg' && 'p-4 max-w-md',
        className
      )}
    >
      {/* Top Header: Authority Seal Icon & Name */}
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2">
          <div
            className={cn(
              'p-1.5 rounded-lg shrink-0 flex items-center justify-center',
              isSimulated
                ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                : 'bg-seal-100 dark:bg-seal-900/60 text-seal-700 dark:text-seal-300 ring-1 ring-seal-400/30'
            )}
          >
            {isSimulated ? (
              <LedgerLockIcon className="w-4 h-4" />
            ) : (
              <AuthoritySealIcon className="w-4 h-4" />
            )}
          </div>

          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isSimulated ? 'Test Harness Check' : 'Authoritative Seal'}
            </div>
            <div
              className={cn(
                'font-bold text-xs leading-tight',
                isSimulated
                  ? 'text-slate-800 dark:text-slate-200'
                  : 'text-seal-950 dark:text-seal-100'
              )}
            >
              {authorityName}
            </div>
          </div>
        </div>

        {/* Verification Status Pill */}
        <span
          className={cn(
            'px-2 py-0.5 rounded-full text-[10px] font-bold font-mono tracking-wide uppercase',
            isSimulated
              ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              : 'bg-seal-600 text-white shadow-xs'
          )}
        >
          {isSimulated ? 'Simulated' : 'Confirmed'}
        </span>
      </div>

      {/* Detail Block */}
      <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <div className="font-mono truncate">
          {referenceId ? `Ref: ${referenceId}` : formattedDate}
        </div>

        {shortHash && (
          <div className="font-mono text-[10px] text-slate-400 truncate ml-2" title={ledgerHash}>
            SHA: {shortHash}
          </div>
        )}
      </div>
    </div>
  );
}
