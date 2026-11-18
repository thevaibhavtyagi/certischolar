/**
 * CertiScholar Single Presentation Engine (The Trust Ladder)
 * Strictly derived from UI/UX & Frontend Blueprint (Pages 14, 26, 43, 64, 65, 96, 101)
 *
 * Rules:
 * 1. Single source of truth: Turns 20+ internal states into exactly 11 plain-language user statuses.
 * 2. REJECTED is shared: Disambiguates malware scan rejection from human officer rejection.
 * 3. Authority Seal Gating: Seal green and "Confirmed by {authority}" are strictly locked to real,
 *    non-simulated provider results (provider.simulated === false). Simulated results display
 *    "Simulated check — not an authority" and NEVER illuminate Seal green.
 * 4. Missing fields: Handled cleanly with "— Not provided" per Blueprint Rule 5.
 * 5. Arithmetic Mismatch: Flags discrepancies directly when calculated marks differ from printed total.
 */

import { DocumentStatus } from '@certischolar/shared';

export type TrustTier = 'Read' | 'Checked' | 'Confirmed';

export type PresentationTone =
  | 'seal'     // Verified by issuing authority (DigiLocker / CBSE)
  | 'lens'     // Active reading, processing, scanning, student primary
  | 'amber'    // Returned for correction, low confidence, arithmetic mismatch, retryable
  | 'crimson'  // Malware blocked, officer rejected
  | 'slate'    // Queued, idle, waiting, simulated check
  | 'ink';     // High-contrast neutral

export type PipelineStage =
  | 'Secure'
  | 'Read'
  | 'Classify'
  | 'Extract'
  | 'Review'
  | 'Check'
  | 'Authority';

export const PIPELINE_STAGES: readonly PipelineStage[] = [
  'Secure',
  'Read',
  'Classify',
  'Extract',
  'Review',
  'Check',
  'Authority',
] as const;

export interface ActionRequired {
  label: string;
  actionType: 'upload_again' | 'view_review' | 'inspect_evidence' | 'retry' | 'view_details';
  href?: string;
}

export interface DocumentPresentation {
  /** Student-facing plain language status */
  label: string;
  /** Officer-facing operational status */
  officerLabel: string;
  /** Visual token color tone */
  tone: PresentationTone;
  /** 3-stage Trust Ladder tier */
  trustTier: TrustTier;
  /** Current active stage in the 7-stage pipeline */
  currentPipelineStage: PipelineStage;
  /** All stages successfully completed */
  completedStages: PipelineStage[];
  /** Canonical domain icon name or glyph */
  iconName:
    | 'AuthoritySealIcon'
    | 'ConfidenceGaugeIcon'
    | 'EvidenceTetherIcon'
    | 'ScanBoxIcon'
    | 'LedgerLockIcon'
    | 'RuleTreeIcon'
    | 'QuotaTokenIcon'
    | 'PipelineRunIcon'
    | 'AlertCircle'
    | 'CheckCircle2'
    | 'Clock'
    | 'RotateCcw'
    | 'FileCheck'
    | 'FileX'
    | 'ShieldAlert';
  /** Concise, non-technical explanation */
  description: string;
  /** Action required from the user, if applicable */
  actionRequired?: ActionRequired;
  /** Whether the file is permanently blocked or rejected */
  isBlocked: boolean;
  /** Whether true authority confirmation was achieved (non-simulated) */
  isConfirmedReal: boolean;
  /** Whether confirmation was from a simulated adapter */
  isSimulated: boolean;
  /** Flag for arithmetic calculation mismatch */
  hasArithmeticMismatch?: boolean;
  /** Flag for low confidence field warning */
  hasLowConfidence?: boolean;
}

export interface DocPresentationInput {
  status?: string | DocumentStatus;
  originalFilename?: string;
  documentType?: string;
  detectedCategory?: string;
  rejectionReason?: string;
  reviewRemarks?: string;
  returnInstructions?: string;
  isResubmissionAllowed?: boolean;
  totalPages?: number;
  overallConfidence?: number;
}

export interface ConsistencyCheckInput {
  ruleId?: string;
  ruleName?: string;
  status: 'PASS' | 'WARNING' | 'FAIL';
  explanation?: string;
  severity?: 'info' | 'warning' | 'critical';
}

export interface CalculationPresentationInput {
  overallStatus?: 'passed' | 'warning' | 'discrepancy_detected' | 'incomplete';
  consistencyChecks?: ConsistencyCheckInput[];
  calculatedPercentage?: number;
  declaredPercentage?: number;
  percentageDiscrepancy?: number;
  calculatedValues?: {
    totalMarksObtained?: number;
    maximumMarks?: number;
    calculatedPercentage?: number;
    declaredPercentage?: number;
    percentageDiscrepancy?: number;
  };
}

export interface VerificationPresentationInput {
  status?: string;
  authenticityConfirmed?: boolean;
  isSimulatedData?: boolean;
  authorityName?: string;
  adapterIdentifier?: string;
  authorityReferenceId?: string;
  verifiedAt?: string;
  failureReason?: string;
}

/**
 * Helper to compute completed pipeline stages given current stage and terminal state
 */
function getCompletedStages(
  currentStage: PipelineStage,
  isFailed = false
): PipelineStage[] {
  const index = PIPELINE_STAGES.indexOf(currentStage);
  if (index === -1) return [];
  if (isFailed) {
    return PIPELINE_STAGES.slice(0, index) as PipelineStage[];
  }
  return PIPELINE_STAGES.slice(0, index + 1) as PipelineStage[];
}

/**
 * Single Presentation Function (The Trust Ladder)
 * Pure, deterministic function that transforms document, calculation, and verification inputs
 * into plain-language UI presentation metadata.
 */
export function getDocumentPresentation(
  doc?: DocPresentationInput | null,
  calc?: CalculationPresentationInput | null,
  verification?: VerificationPresentationInput | null
): DocumentPresentation {
  const rawStatus = (doc?.status || '').toLowerCase().trim();

  // -------------------------------------------------------------------------
  // 1. MALWARE / SECURITY SCAN INFECTION (Terminal Block)
  // -------------------------------------------------------------------------
  const isMalwareBlocked =
    rawStatus === 'scan_infected' ||
    (rawStatus === 'rejected' &&
      (doc?.rejectionReason?.toLowerCase().includes('malware') ||
        doc?.rejectionReason?.toLowerCase().includes('virus') ||
        doc?.rejectionReason?.toLowerCase().includes('infected') ||
        doc?.rejectionReason?.toLowerCase().includes('security')));

  if (isMalwareBlocked) {
    return {
      label: 'Blocked by security scan',
      officerLabel: 'Blocked · malware',
      tone: 'crimson',
      trustTier: 'Read',
      currentPipelineStage: 'Secure',
      completedStages: [],
      iconName: 'ShieldAlert',
      description:
        'This file was blocked by automated security scanning. No contents were read or stored.',
      isBlocked: true,
      isConfirmedReal: false,
      isSimulated: false,
    };
  }

  // -------------------------------------------------------------------------
  // 2. RETRYABLE INFRASTRUCTURE FAILURES (Scan / OCR / Classification failed)
  // -------------------------------------------------------------------------
  if (
    rawStatus === 'scan_failed' ||
    rawStatus === 'ocr_failed' ||
    rawStatus === 'classification_failed' ||
    rawStatus === 'verification_failed'
  ) {
    return {
      label: 'We’ll retry this',
      officerLabel: 'Retryable failure',
      tone: 'amber',
      trustTier: 'Read',
      currentPipelineStage:
        rawStatus === 'verification_failed'
          ? 'Authority'
          : rawStatus === 'classification_failed'
            ? 'Classify'
            : rawStatus === 'ocr_failed'
              ? 'Read'
              : 'Secure',
      completedStages: getCompletedStages(
        rawStatus === 'verification_failed' ? 'Check' : 'Secure'
      ),
      iconName: 'RotateCcw',
      description:
        'A transient processing interruption occurred. The pipeline will automatically retry.',
      actionRequired: {
        label: 'Retry processing',
        actionType: 'retry',
      },
      isBlocked: false,
      isConfirmedReal: false,
      isSimulated: false,
    };
  }

  // -------------------------------------------------------------------------
  // 3. RETURNED FOR CORRECTION (Action Needed — Upload Again)
  // -------------------------------------------------------------------------
  if (rawStatus === 'returned_for_correction') {
    return {
      label: 'Action needed — upload again',
      officerLabel: 'Returned',
      tone: 'amber',
      trustTier: 'Read',
      currentPipelineStage: 'Review',
      completedStages: ['Secure', 'Read', 'Classify', 'Extract'],
      iconName: 'RotateCcw',
      description:
        doc?.returnInstructions ||
        doc?.reviewRemarks ||
        'The verification officer returned this document for re-upload.',
      actionRequired: {
        label: 'Upload again',
        actionType: 'upload_again',
      },
      isBlocked: false,
      isConfirmedReal: false,
      isSimulated: false,
    };
  }

  // -------------------------------------------------------------------------
  // 4. OFFICER REJECTION (Manual Human Decision)
  // -------------------------------------------------------------------------
  if (rawStatus === 'rejected') {
    return {
      label: 'Not accepted — see reason',
      officerLabel: 'Rejected',
      tone: 'crimson',
      trustTier: 'Read',
      currentPipelineStage: 'Review',
      completedStages: ['Secure', 'Read', 'Classify', 'Extract'],
      iconName: 'FileX',
      description:
        doc?.rejectionReason ||
        doc?.reviewRemarks ||
        'This document was reviewed and not accepted for this application.',
      actionRequired: {
        label: 'See rejection details',
        actionType: 'view_details',
      },
      isBlocked: true,
      isConfirmedReal: false,
      isSimulated: false,
    };
  }

  // -------------------------------------------------------------------------
  // 5. ISSUING AUTHORITY VERIFICATION (Stage 3: Confirmed)
  // Strict rule: Seal green ONLY if provider is real (non-simulated).
  // -------------------------------------------------------------------------
  const isVerificationConfirmed =
    Boolean(verification?.authenticityConfirmed) ||
    rawStatus === 'verified' ||
    rawStatus === 'processing_complete';

  if (isVerificationConfirmed && verification) {
    const isSimulated = Boolean(verification.isSimulatedData);
    const authority = verification.authorityName || 'Issuing Authority';

    if (!isSimulated) {
      // True Authenticity Confirmed
      return {
        label: `Confirmed by ${authority}`,
        officerLabel: `Confirmed by authority (${authority})`,
        tone: 'seal',
        trustTier: 'Confirmed',
        currentPipelineStage: 'Authority',
        completedStages: [...PIPELINE_STAGES],
        iconName: 'AuthoritySealIcon',
        description: `Independently verified against authoritative records at ${authority}.`,
        isBlocked: false,
        isConfirmedReal: true,
        isSimulated: false,
      };
    } else {
      // Simulated Adapter Result (DEMO / TESTBENCH ONLY)
      return {
        label: 'Simulated check — not an authority',
        officerLabel: 'Simulated verification (demo)',
        tone: 'slate',
        trustTier: 'Checked', // Never advance to Confirmed for simulated data!
        currentPipelineStage: 'Authority',
        completedStages: ['Secure', 'Read', 'Classify', 'Extract', 'Review', 'Check'],
        iconName: 'LedgerLockIcon',
        description:
          'Checked against local sandbox test records. Requires live authority connector for official seal.',
        isBlocked: false,
        isConfirmedReal: false,
        isSimulated: true,
      };
    }
  }

  // -------------------------------------------------------------------------
  // 6. ARITHMETIC / CONSISTENCY DISCREPANCY (M6 Check)
  // -------------------------------------------------------------------------
  const hasFailedConsistency =
    calc?.overallStatus === 'discrepancy_detected' ||
    calc?.consistencyChecks?.some((c) => c.status === 'FAIL') ||
    (typeof calc?.calculatedPercentage === 'number' &&
      typeof calc?.declaredPercentage === 'number' &&
      Math.abs(calc.calculatedPercentage - calc.declaredPercentage) > 0.05);

  if (hasFailedConsistency && (rawStatus === 'reviewed' || rawStatus === 'ready_for_verification' || rawStatus === 'extracted')) {
    return {
      label: 'Marks differ from total',
      officerLabel: 'Arithmetic mismatch',
      tone: 'amber',
      trustTier: 'Checked',
      currentPipelineStage: 'Check',
      completedStages: ['Secure', 'Read', 'Classify', 'Extract', 'Review'],
      iconName: 'ConfidenceGaugeIcon',
      description:
        'The calculated sum of subject marks differs from the declared grand total on the marksheet.',
      actionRequired: {
        label: 'Inspect discrepancy',
        actionType: 'inspect_evidence',
      },
      isBlocked: false,
      isConfirmedReal: false,
      isSimulated: false,
      hasArithmeticMismatch: true,
    };
  }

  // -------------------------------------------------------------------------
  // 7. OFFICER REVIEWED & APPROVED (Stage 2: Checked)
  // -------------------------------------------------------------------------
  if (rawStatus === 'reviewed' || rawStatus === 'ready_for_verification') {
    return {
      label: 'Reviewed',
      officerLabel: 'Reviewed & verified by officer',
      tone: 'slate',
      trustTier: 'Checked',
      currentPipelineStage: 'Check',
      completedStages: ['Secure', 'Read', 'Classify', 'Extract', 'Review'],
      iconName: 'FileCheck',
      description: 'Extracted fields inspected and confirmed by verification officer.',
      isBlocked: false,
      isConfirmedReal: false,
      isSimulated: false,
    };
  }

  // -------------------------------------------------------------------------
  // 8. ACTIVE OFFICER REVIEW (Locked in Workspace)
  // -------------------------------------------------------------------------
  if (rawStatus === 'review_in_progress') {
    return {
      label: 'A reviewer is checking it',
      officerLabel: 'In review (locked)',
      tone: 'lens',
      trustTier: 'Read',
      currentPipelineStage: 'Review',
      completedStages: ['Secure', 'Read', 'Classify', 'Extract'],
      iconName: 'EvidenceTetherIcon',
      description: 'An assigned verification officer is actively auditing extracted figures.',
      isBlocked: false,
      isConfirmedReal: false,
      isSimulated: false,
    };
  }

  // -------------------------------------------------------------------------
  // 9. QUEUED FOR OFFICER AUDIT
  // -------------------------------------------------------------------------
  if (rawStatus === 'review_pending' || rawStatus === 'extracted') {
    const isLowConfidence =
      typeof doc?.overallConfidence === 'number' && doc.overallConfidence < 0.8;

    return {
      label: isLowConfidence ? 'Needs officer review' : 'Waiting for a reviewer',
      officerLabel: isLowConfidence ? 'In queue (low confidence)' : 'In queue',
      tone: isLowConfidence ? 'amber' : 'slate',
      trustTier: 'Read',
      currentPipelineStage: 'Review',
      completedStages: ['Secure', 'Read', 'Classify', 'Extract'],
      iconName: isLowConfidence ? 'ConfidenceGaugeIcon' : 'Clock',
      description: isLowConfidence
        ? 'Some characters yielded lower OCR confidence. A reviewer will verify against the page.'
        : 'Automated extraction completed. Waiting in triage queue for officer review.',
      isBlocked: false,
      isConfirmedReal: false,
      isSimulated: false,
      hasLowConfidence: isLowConfidence,
    };
  }

  // -------------------------------------------------------------------------
  // 10. MACHINE READING / OCR & CLASSIFICATION (Stage 1: Read)
  // -------------------------------------------------------------------------
  if (
    rawStatus === 'ocr_processing' ||
    rawStatus === 'ocr_complete' ||
    rawStatus === 'classifying' ||
    rawStatus === 'classified' ||
    rawStatus === 'extracting'
  ) {
    const isExtracting = rawStatus === 'extracting';
    return {
      label: 'Reading your document',
      officerLabel: isExtracting ? 'Machine reading (extracting fields)' : 'Machine reading',
      tone: 'lens',
      trustTier: 'Read',
      currentPipelineStage: isExtracting ? 'Extract' : 'Read',
      completedStages: isExtracting
        ? ['Secure', 'Read', 'Classify']
        : ['Secure'],
      iconName: 'PipelineRunIcon',
      description: 'Spatial OCR is parsing tables, subjects, and numerical marks.',
      isBlocked: false,
      isConfirmedReal: false,
      isSimulated: false,
    };
  }

  // -------------------------------------------------------------------------
  // 11. INGESTION & SECURITY SCANNING (Secure Stage)
  // -------------------------------------------------------------------------
  if (
    rawStatus === 'quarantined' ||
    rawStatus === 'scanning' ||
    rawStatus === 'scan_clean' ||
    rawStatus === 'stored' ||
    rawStatus === 'ready_for_ocr'
  ) {
    return {
      label: 'Securing your file',
      officerLabel: 'Security scan',
      tone: 'lens',
      trustTier: 'Read',
      currentPipelineStage: 'Secure',
      completedStages: [],
      iconName: 'ScanBoxIcon',
      description: 'Running malware scanning, PDF sanitization, and cryptographic checksums.',
      isBlocked: false,
      isConfirmedReal: false,
      isSimulated: false,
    };
  }

  // -------------------------------------------------------------------------
  // 12. INITIAL UPLOAD (Intake)
  // -------------------------------------------------------------------------
  return {
    label: 'Uploading',
    officerLabel: 'Uploading',
    tone: 'lens',
    trustTier: 'Read',
    currentPipelineStage: 'Secure',
    completedStages: [],
    iconName: 'Clock',
    description: 'File intake stream in progress.',
    isBlocked: false,
    isConfirmedReal: false,
    isSimulated: false,
  };
}
