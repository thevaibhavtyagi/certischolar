import React from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  FileCheck,
  XCircle,
  FileText,
} from 'lucide-react';
import { DocumentStatus } from '../../types';
import { Badge } from '../ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../ui/tooltip';
import { cn } from '../../lib/utils';

interface DocumentStatusBadgeProps {
  status: DocumentStatus | string;
  showIcon?: boolean;
  className?: string;
}

interface StatusConfig {
  label: string;
  variant: 'default' | 'secondary' | 'destructive' | 'success' | 'warning' | 'info' | 'outline';
  icon: React.ElementType;
  description: string;
  isAnimated?: boolean;
}

const statusConfigs: Record<string, StatusConfig> = {
  [DocumentStatus.UPLOADING]: {
    label: 'Uploading',
    variant: 'info',
    icon: Loader2,
    description: 'Document is transferring to secure intake endpoint.',
    isAnimated: true,
  },
  [DocumentStatus.UPLOADED]: {
    label: 'Uploaded',
    variant: 'secondary',
    icon: Clock,
    description: 'Received by gateway. Queued for quarantine scan.',
  },
  [DocumentStatus.QUARANTINED]: {
    label: 'Quarantined',
    variant: 'warning',
    icon: Clock,
    description: 'Isolated in quarantine sandbox awaiting ClamAV verification.',
    isAnimated: true,
  },
  [DocumentStatus.SCANNING]: {
    label: 'Scanning',
    variant: 'warning',
    icon: Loader2,
    description: 'ClamAV antivirus engine is actively inspecting for malicious payloads.',
    isAnimated: true,
  },
  [DocumentStatus.SCAN_CLEAN]: {
    label: 'Scan Clean',
    variant: 'success',
    icon: ShieldCheck,
    description: 'Antivirus scan passed: no malware detected.',
  },
  [DocumentStatus.STORED]: {
    label: 'Securely Stored',
    variant: 'success',
    icon: CheckCircle2,
    description: 'Encrypted & stored in hot S3 bucket with SHA-256 integrity seal.',
  },
  [DocumentStatus.READY_FOR_OCR]: {
    label: 'Queued for OCR',
    variant: 'info',
    icon: Loader2,
    description: 'Enqueued and preparing optical character recognition.',
    isAnimated: true,
  },
  [DocumentStatus.OCR_PROCESSING]: {
    label: 'OCR Processing',
    variant: 'info',
    icon: Loader2,
    description: 'Neural OCR recognition and layout parsing in progress.',
    isAnimated: true,
  },
  [DocumentStatus.OCR_COMPLETE]: {
    label: 'OCR Complete',
    variant: 'success',
    icon: CheckCircle2,
    description: 'Text and structural features recognized.',
  },
  [DocumentStatus.CLASSIFYING]: {
    label: 'Classifying',
    variant: 'info',
    icon: Loader2,
    description: 'Determining academic document subtype and schema.',
    isAnimated: true,
  },
  [DocumentStatus.CLASSIFIED]: {
    label: 'Classified',
    variant: 'info',
    icon: FileText,
    description: 'Document classification confirmed.',
  },
  [DocumentStatus.EXTRACTING]: {
    label: 'Extracting',
    variant: 'info',
    icon: Loader2,
    description: 'Entity parsing and field extraction active.',
    isAnimated: true,
  },
  [DocumentStatus.EXTRACTED]: {
    label: 'Extracted',
    variant: 'success',
    icon: CheckCircle2,
    description: 'All key-value pairs extracted successfully.',
  },
  [DocumentStatus.PROCESSING_COMPLETE]: {
    label: 'Completed',
    variant: 'success',
    icon: ShieldCheck,
    description: 'Intake and pipeline verification complete.',
  },
  [DocumentStatus.SCAN_INFECTED]: {
    label: 'Infected (Blocked)',
    variant: 'destructive',
    icon: ShieldAlert,
    description: 'Malware or virus signature detected. File neutralized and quarantined.',
  },
  [DocumentStatus.SCAN_FAILED]: {
    label: 'Scan Error',
    variant: 'destructive',
    icon: AlertTriangle,
    description: 'Antivirus engine error during inspection.',
  },
  [DocumentStatus.OCR_FAILED]: {
    label: 'OCR Failed',
    variant: 'destructive',
    icon: AlertTriangle,
    description: 'OCR engine unable to parse text layers.',
  },
  [DocumentStatus.CLASSIFICATION_FAILED]: {
    label: 'Classification Failed',
    variant: 'destructive',
    icon: AlertTriangle,
    description: 'Document classification engine failed to determine category.',
  },
  [DocumentStatus.REJECTED]: {
    label: 'Rejected',
    variant: 'destructive',
    icon: XCircle,
    description: 'Rejected due to validation or compliance failure.',
  },
  [DocumentStatus.DELETED]: {
    label: 'Deleted',
    variant: 'outline',
    icon: XCircle,
    description: 'Document purged by user or administrator.',
  },
};

export function DocumentStatusBadge({
  status,
  showIcon = true,
  className,
}: DocumentStatusBadgeProps) {
  const config: StatusConfig =
    statusConfigs[status] || {
      label: status?.replace(/_/g, ' ') || 'Unknown',
      variant: 'secondary',
      icon: Clock,
      description: `Status: ${status}`,
      isAnimated: false,
    };

  const Icon = config.icon;

  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="inline-flex cursor-help">
            <Badge
              variant={config.variant}
              className={cn(
                'gap-1.5 font-medium text-xs px-2.5 py-0.5 capitalize transition-all select-none',
                className
              )}
            >
              {showIcon && (
                <Icon
                  className={cn(
                    'h-3.5 w-3.5',
                    config.isAnimated && 'animate-spin'
                  )}
                />
              )}
              <span>{config.label}</span>
            </Badge>
          </div>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs text-xs">
          <p className="font-semibold mb-0.5">{config.label}</p>
          <p className="text-slate-300">{config.description}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
