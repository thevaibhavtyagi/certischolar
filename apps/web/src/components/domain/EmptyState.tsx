'use client';

import React from 'react';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { ScanFrameMark } from '../brand';

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: {
    label: string;
    onClick?: () => void;
    href?: string;
    icon?: React.ReactNode;
  };
  secondaryAction?: {
    label: string;
    onClick?: () => void;
    href?: string;
  };
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  secondaryAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      role="region"
      aria-label={title}
      className={cn(
        'w-full py-12 px-6 flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30',
        className
      )}
    >
      {/* Icon Ring: Defaults to ScanFrameMark */}
      <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400 mb-4 shadow-2xs">
        {icon || <ScanFrameMark size={24} className="text-slate-400" />}
      </div>

      {/* Title */}
      <h3 className="text-sm font-bold text-ink-900 dark:text-white tracking-tight">
        {title}
      </h3>

      {/* Description */}
      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-sm leading-relaxed">
        {description}
      </p>

      {/* Actions */}
      {(action || secondaryAction) && (
        <div className="mt-5 flex items-center gap-2.5">
          {action && (
            <Button
              onClick={action.onClick}
              size="sm"
              className="h-9 px-4 text-xs font-semibold bg-lens-600 hover:bg-lens-700 text-white shadow-xs"
            >
              {action.icon && <span className="mr-1.5">{action.icon}</span>}
              {action.label}
            </Button>
          )}

          {secondaryAction && (
            <Button
              onClick={secondaryAction.onClick}
              variant="outline"
              size="sm"
              className="h-9 px-3.5 text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {secondaryAction.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
