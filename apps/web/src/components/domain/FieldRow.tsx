'use client';

import React from 'react';
import { cn } from '../../lib/utils';
import { formatExtractedValue } from '../../lib/format';
import { ConfidenceBar } from './ConfidenceBar';
import { EvidenceTetherIcon } from '../icons';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../ui/tooltip';
import { Edit3 } from 'lucide-react';

export interface FieldRowProps {
  fieldName: string;
  label: string;
  value: unknown;
  confidence?: number | null;
  pageNumber?: number;
  isCorrected?: boolean;
  correctionJustification?: string;
  correctedBy?: string;
  onTetherClick?: (fieldName: string) => void;
  className?: string;
  isHighlighted?: boolean;
}

export function FieldRow({
  fieldName,
  label,
  value,
  confidence,
  pageNumber,
  isCorrected = false,
  correctionJustification,
  correctedBy,
  onTetherClick,
  className,
  isHighlighted = false,
}: FieldRowProps) {
  // Format value using Indian context formatter; defaults to "Not provided" for missing values
  const { display: formattedValue, isMissing } = formatExtractedValue(
    typeof value === 'string' || typeof value === 'number' || value === null || value === undefined
      ? value
      : String(value)
  );

  return (
    <div
      data-field-name={fieldName}
      className={cn(
        'group relative py-2.5 px-3 rounded-lg border transition-all flex items-center justify-between gap-3',
        isHighlighted
          ? 'bg-lens-50/70 dark:bg-lens-950/40 border-lens-400 dark:border-lens-700 ring-2 ring-lens-500/20'
          : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700',
        className
      )}
    >
      {/* Left: Field Name & Extracted Value */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 mb-0.5">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            {label}
          </span>

          {typeof pageNumber === 'number' && (
            <span className="text-[9px] font-mono font-medium text-slate-400 bg-slate-100 dark:bg-slate-800 px-1 py-0.2 rounded">
              P.{pageNumber}
            </span>
          )}

          {/* Corrected by Officer Badge (Indigo #3D54C4) */}
          {isCorrected && (
            <TooltipProvider delayDuration={150}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-mono font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 px-1.5 py-0.2 rounded border border-indigo-200 dark:border-indigo-800 cursor-help">
                    <Edit3 className="w-2.5 h-2.5" /> Corrected
                  </span>
                </TooltipTrigger>
                <TooltipContent
                  side="top"
                  className="max-w-xs p-2 bg-ink-900 text-white text-xs rounded-lg shadow-md border border-ink-800"
                >
                  <div className="font-bold text-[11px] text-indigo-300 mb-0.5">
                    Officer Justification
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    {correctionJustification || 'Audited and adjusted by reviewer.'}
                  </p>
                  {correctedBy && (
                    <div className="text-[9px] font-mono text-slate-400 mt-1">
                      Auditor: {correctedBy}
                    </div>
                  )}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>

        {/* Formatted Value with Blueprint Rule 5 ("Not provided" for missing) */}
        <div
          className={cn(
            'text-xs font-semibold truncate',
            isMissing
              ? 'text-slate-400 italic font-normal'
              : isCorrected
                ? 'text-indigo-950 dark:text-indigo-200 font-bold'
                : 'text-ink-900 dark:text-white'
          )}
        >
          {formattedValue}
        </div>
      </div>

      {/* Right: Confidence Gauge & Tether Action */}
      <div className="flex items-center gap-2.5 shrink-0">
        {typeof confidence === 'number' && !isMissing && (
          <ConfidenceBar confidence={confidence} size="sm" showLabel />
        )}

        {/* Evidence Tether Button (Signature Animation 5 trigger) */}
        {onTetherClick && (
          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => onTetherClick(fieldName)}
                  aria-label={`Jump to ${label} on document`}
                  className="p-1.5 rounded-md text-slate-400 hover:text-lens-600 hover:bg-lens-50 dark:hover:bg-lens-950/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lens-500"
                >
                  <EvidenceTetherIcon className="w-3.5 h-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent
                side="left"
                className="p-1.5 bg-ink-900 text-white text-[11px] rounded shadow-md border border-ink-800"
              >
                Tether to bounding box
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
    </div>
  );
}
