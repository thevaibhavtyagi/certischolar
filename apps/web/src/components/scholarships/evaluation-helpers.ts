import type {
  ApplicationStatus,
  CriterionEvaluation,
  EvaluationResultItem,
  ScholarshipApplicationItem,
} from '@certischolar/shared';
import { formatCurrency, formatPercentage } from '../../lib/format';

/**
 * Extracts a normalized EvaluationResultItem from an application record,
 * supporting both canonical `evaluationResult` and legacy populated `evaluationResultId`.
 */
export function resolveApplicationEvaluation(
  app?: Partial<ScholarshipApplicationItem> | null
): EvaluationResultItem | null {
  if (!app) return null;

  if (app.evaluationResult && Array.isArray(app.evaluationResult.criteriaEvaluations)) {
    return app.evaluationResult;
  }

  const rawRef = (app as any).evaluationResultId;
  if (rawRef && typeof rawRef === 'object' && Array.isArray(rawRef.criteriaEvaluations)) {
    return rawRef as EvaluationResultItem;
  }

  return null;
}

/**
 * Resolves the scholarship ID string whether `scholarshipId` is an ID string or a populated document.
 */
export function resolveScholarshipId(
  app?: Partial<ScholarshipApplicationItem> | null
): string {
  if (!app?.scholarshipId) return '';
  if (typeof app.scholarshipId === 'string') return app.scholarshipId;
  const pop = app.scholarshipId as { _id?: unknown; id?: unknown };
  if (pop.id) return String(pop.id);
  if (pop._id) return String(pop._id);
  return '';
}

/**
 * Resolves display name & code for an application's scholarship.
 */
export function resolveScholarshipMeta(app?: Partial<ScholarshipApplicationItem> | null): {
  name: string;
  code?: string;
  grantAmount: number;
} {
  const pop =
    app?.scholarshipId && typeof app.scholarshipId === 'object'
      ? (app.scholarshipId as { name?: string; code?: string; grantAmount?: number })
      : undefined;

  return {
    name: app?.scholarshipName || pop?.name || 'Scholarship Program',
    code: pop?.code,
    grantAmount: app?.awardedAmount || app?.grantAmount || pop?.grantAmount || 0,
  };
}

/**
 * Formats target or extracted criterion values according to domain semantics (INR, percentage, boolean, list).
 */
export function formatCriterionValue(
  value: unknown,
  criterion?: Pick<CriterionEvaluation, 'name' | 'category'>
): string {
  if (value === null || value === undefined || value === '') {
    return 'Not provided';
  }

  if (typeof value === 'boolean') {
    return value ? 'Verified / Yes' : 'No';
  }

  if (Array.isArray(value)) {
    return value.join(', ');
  }

  if (typeof value === 'number') {
    const label = (criterion?.name || '').toLowerCase();
    const isFinancial =
      criterion?.category === 'financial' ||
      label.includes('income') ||
      label.includes('grant') ||
      label.includes('fee');
    if (isFinancial) {
      return formatCurrency(value);
    }

    const isPercentage =
      label.includes('percentage') || label.includes('marks') || label.includes('attendance');
    if (isPercentage) {
      return formatPercentage(value);
    }

    return String(value);
  }

  return String(value);
}

/**
 * Produces a deterministic visual audit reference from stable evaluation/application identifiers.
 */
export function buildDeterministicAuditId(
  evaluation?: Partial<EvaluationResultItem> | null,
  applicationNumber?: string
): string {
  const seed =
    evaluation?.id ||
    evaluation?.applicationId ||
    applicationNumber ||
    evaluation?.scholarshipId ||
    evaluation?.evaluatedAt ||
    'CERTI';

  const clean = String(seed).replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const suffix = clean.length >= 6 ? clean.slice(-6) : clean.padStart(6, '0');
  return `AUD-SCH-${suffix}`;
}

export interface EvaluationStatusSummary {
  passedCount: number;
  totalCount: number;
  isEligibleOutcome: boolean;
  pillLabel: string;
  pillClasses: string;
  ringStroke: string;
}

/**
 * Computes consistent pass counts and overall status pill state across pre-check and submitted views.
 */
export function getEvaluationStatusSummary(
  evaluation: EvaluationResultItem,
  applicationStatus?: ApplicationStatus
): EvaluationStatusSummary {
  const criteria = Array.isArray(evaluation.criteriaEvaluations)
    ? evaluation.criteriaEvaluations
    : [];
  const passedCount = criteria.filter((c) => c.isSatisfied).length;
  const totalCount = criteria.length;

  const isEligibleOutcome =
    evaluation.overallStatus === 'ELIGIBLE' ||
    Boolean(evaluation.isAllMandatorySatisfied) ||
    (totalCount > 0 && passedCount === totalCount);

  if (evaluation.overallStatus === 'NEEDS_REVIEW') {
    return {
      passedCount,
      totalCount,
      isEligibleOutcome: false,
      pillLabel: `Needs Review · ${passedCount}/${totalCount} Passed`,
      pillClasses: 'bg-amber-50 text-amber-800 border-amber-200',
      ringStroke: '#D97706',
    };
  }

  if (isEligibleOutcome) {
    return {
      passedCount,
      totalCount,
      isEligibleOutcome: true,
      pillLabel:
        applicationStatus === 'REJECTED'
          ? `Rules Eligible · ${passedCount}/${totalCount} Passed`
          : `Eligible · ${passedCount}/${totalCount} Passed`,
      pillClasses: 'bg-seal-50 text-seal-700 border-seal-200',
      ringStroke: '#0F7A4F',
    };
  }

  return {
    passedCount,
    totalCount,
    isEligibleOutcome: false,
    pillLabel: applicationStatus
      ? `Criteria Not Met · ${passedCount}/${totalCount} Passed`
      : 'Not eligible yet',
    pillClasses: 'bg-amber-50 text-amber-800 border-amber-200',
    ringStroke: '#E27335',
  };
}
