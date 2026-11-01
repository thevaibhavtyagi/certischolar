import React from 'react';
import { Tag, AlertTriangle, HelpCircle } from 'lucide-react';
import { DocumentCategory, ClassificationReviewReason } from '@certischolar/shared';
import { Badge } from '../ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../ui/tooltip';

interface ClassificationBadgeProps {
  category?: DocumentCategory | string;
  confidence?: number;
  mismatchDetected?: boolean;
  reviewReason?: ClassificationReviewReason | string;
  className?: string;
  onClick?: () => void;
}

const categoryLabels: Record<string, string> = {
  [DocumentCategory.ACADEMIC_MARKSHEET]: 'Academic Marksheet',
  [DocumentCategory.INCOME_CERTIFICATE]: 'Income Certificate',
  [DocumentCategory.IDENTITY_DOCUMENT]: 'Identity Document',
  [DocumentCategory.CASTE_CATEGORY_CERTIFICATE]: 'Caste Certificate',
  [DocumentCategory.DOMICILE_RESIDENCE_CERTIFICATE]: 'Domicile Certificate',
  [DocumentCategory.ADMISSION_ENROLLMENT_PROOF]: 'Admission Proof',
  [DocumentCategory.OTHER_SUPPORTING]: 'Supporting Document',
  [DocumentCategory.UNKNOWN_UNSUPPORTED]: 'Unclassified',
};

export function ClassificationBadge({
  category,
  confidence,
  mismatchDetected,
  reviewReason,
  className = '',
  onClick,
}: ClassificationBadgeProps) {
  if (!category) {
    return (
      <span className="text-xs text-muted-foreground flex items-center gap-1">
        <HelpCircle className="h-3 w-3" /> Pending
      </span>
    );
  }

  const label = categoryLabels[category] || category.replace(/_/g, ' ');
  const confPct = confidence !== undefined ? Math.round(confidence * 100) : null;

  let confidenceColor = 'bg-slate-100 text-slate-700 border-slate-200';
  if (confidence !== undefined) {
    if (confidence >= 0.75) {
      confidenceColor = 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300';
    } else if (confidence >= 0.40) {
      confidenceColor = 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300';
    } else {
      confidenceColor = 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950 dark:text-rose-300';
    }
  }

  return (
    <TooltipProvider>
      <div className={`inline-flex items-center gap-1.5 flex-wrap ${className}`}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge
              variant="outline"
              className={`cursor-pointer hover:opacity-85 text-xs font-medium px-2 py-0.5 border ${confidenceColor}`}
              onClick={onClick}
            >
              <Tag className="h-3 w-3 mr-1" />
              {label}
              {confPct !== null && (
                <span className="ml-1 opacity-75 font-mono text-[10px]">({confPct}%)</span>
              )}
            </Badge>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs">
            {confPct !== null
              ? `Classified with ${confPct}% confidence. Click to view explainable signals.`
              : 'Click to view classification breakdown.'}
          </TooltipContent>
        </Tooltip>

        {mismatchDetected && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                onClick={onClick}
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-600 bg-amber-50 dark:bg-amber-950 dark:text-amber-300 px-1.5 py-0.5 rounded border border-amber-300 cursor-pointer"
              >
                <AlertTriangle className="h-3 w-3 text-amber-500" /> Mismatch
              </span>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs max-w-xs">
              Declared type differs from AI-detected category. Flagged for officer review.
            </TooltipContent>
          </Tooltip>
        )}

        {reviewReason && !mismatchDetected && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                onClick={onClick}
                className="inline-flex items-center gap-0.5 text-[10px] font-medium text-purple-700 bg-purple-50 dark:bg-purple-950 dark:text-purple-300 px-1.5 py-0.5 rounded border border-purple-200 cursor-pointer"
              >
                Review: {reviewReason.replace(/_/g, ' ')}
              </span>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs">
              Escalated to verification queue for officer confirmation.
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </TooltipProvider>
  );
}
