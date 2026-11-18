'use client';

import React from 'react';
import { cn } from '../../lib/utils';
import {
  getDocumentPresentation,
  type DocumentPresentation,
  type DocPresentationInput,
  type CalculationPresentationInput,
  type VerificationPresentationInput,
  type PresentationTone,
} from '../../lib/presentation';
import {
  AuthoritySealIcon,
  ConfidenceGaugeIcon,
  EvidenceTetherIcon,
  PipelineRunIcon,
  ScanBoxIcon,
  LedgerLockIcon,
} from '../icons';
import {
  Clock,
  RotateCcw,
  FileCheck,
  FileX,
  ShieldAlert,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

export interface StatusChipProps {
  presentation?: DocumentPresentation;
  doc?: DocPresentationInput | null;
  calc?: CalculationPresentationInput | null;
  verification?: VerificationPresentationInput | null;
  perspective?: 'student' | 'officer';
  size?: 'sm' | 'md';
  showIcon?: boolean;
  className?: string;
}

const TONE_CLASSES: Record<PresentationTone, string> = {
  seal: 'bg-seal-50 text-seal-800 border-seal-200 dark:bg-seal-950/40 dark:text-seal-300 dark:border-seal-800',
  lens: 'bg-lens-50 text-lens-800 border-lens-200 dark:bg-lens-950/40 dark:text-lens-300 dark:border-lens-800',
  amber: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  crimson: 'bg-crimson-50 text-crimson-800 border-crimson-200 dark:bg-crimson-950/40 dark:text-crimson-300 dark:border-crimson-800',
  slate: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  ink: 'bg-ink-900 text-white border-ink-800 dark:bg-white dark:text-ink-950 dark:border-slate-200',
};

function renderDomainIcon(iconName: string, tone: PresentationTone, size: 'sm' | 'md') {
  const iconClass = cn(
    size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5',
    'shrink-0',
    tone === 'seal' && 'text-seal-700 dark:text-seal-300',
    tone === 'lens' && 'text-lens-700 dark:text-lens-300',
    tone === 'amber' && 'text-amber-700 dark:text-amber-300',
    tone === 'crimson' && 'text-crimson-700 dark:text-crimson-300',
    tone === 'slate' && 'text-slate-600 dark:text-slate-400'
  );

  switch (iconName) {
    case 'AuthoritySealIcon':
      return <AuthoritySealIcon className={iconClass} />;
    case 'ConfidenceGaugeIcon':
      return <ConfidenceGaugeIcon className={iconClass} />;
    case 'EvidenceTetherIcon':
      return <EvidenceTetherIcon className={iconClass} />;
    case 'PipelineRunIcon':
      return <PipelineRunIcon className={iconClass} />;
    case 'ScanBoxIcon':
      return <ScanBoxIcon className={iconClass} />;
    case 'LedgerLockIcon':
      return <LedgerLockIcon className={iconClass} />;
    case 'ShieldAlert':
      return <ShieldAlert className={iconClass} />;
    case 'FileX':
      return <FileX className={iconClass} />;
    case 'RotateCcw':
      return <RotateCcw className={iconClass} />;
    case 'FileCheck':
      return <FileCheck className={iconClass} />;
    case 'Clock':
      return <Clock className={iconClass} />;
    case 'AlertCircle':
      return <AlertCircle className={iconClass} />;
    case 'CheckCircle2':
    default:
      return <CheckCircle2 className={iconClass} />;
  }
}

export function StatusChip({
  presentation,
  doc,
  calc,
  verification,
  perspective = 'student',
  size = 'md',
  showIcon = true,
  className,
}: StatusChipProps) {
  // Derive presentation if not explicitly passed
  const pres = presentation || getDocumentPresentation(doc, calc, verification);
  const label = perspective === 'officer' ? pres.officerLabel : pres.label;

  return (
    <span
      role="status"
      title={pres.description}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-medium select-none tracking-normal font-sans transition-colors',
        size === 'sm'
          ? 'px-2 py-0.5 text-[11px] leading-tight'
          : 'px-2.5 py-1 text-xs leading-none',
        TONE_CLASSES[pres.tone] || TONE_CLASSES.slate,
        className
      )}
    >
      {showIcon && renderDomainIcon(pres.iconName, pres.tone, size)}
      <span className="truncate">{label}</span>
    </span>
  );
}
