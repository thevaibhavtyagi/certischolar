/**
 * CertiScholar Indian-Context Formatting Helpers
 * Derived strictly from UI/UX & Frontend Blueprint (Chapter 4, Page 33)
 *
 * Rules:
 * 1. Currency: ₹2,40,000 via Intl.NumberFormat('en-IN') with lakh/crore grouping.
 * 2. Percentages: 86.33% to two decimal places.
 * 3. Dates: '14 Mar 2006' in primary UI; '14/03/2006' when echoing raw printed document text.
 * 4. Missing fields: 'Not provided' (never 0, never empty).
 * 5. Confidence: <0.80 flags low confidence warning (Amber).
 */

/**
 * Format an amount in Indian Rupees (INR) with standard lakh/crore comma grouping.
 * e.g. 240000 -> "₹2,40,000", 15000000 -> "₹1,50,00,000"
 */
export function formatCurrency(
  amount: number | string | null | undefined,
  includeDecimals = false
): string {
  if (amount === null || amount === undefined || amount === '') {
    return '—';
  }
  const numeric = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(numeric)) {
    return '—';
  }

  const formatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: includeDecimals ? 2 : 0,
    maximumFractionDigits: includeDecimals ? 2 : 0,
  });

  return formatter.format(numeric);
}

/**
 * Format a number using Indian numbering system (e.g. 2,40,000).
 */
export function formatIndianNumber(
  value: number | string | null | undefined
): string {
  if (value === null || value === undefined || value === '') {
    return '—';
  }
  const numeric = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(numeric)) {
    return '—';
  }

  return new Intl.NumberFormat('en-IN').format(numeric);
}

/**
 * Format a percentage with exactly two decimal places (e.g. 86.33%).
 */
export function formatPercentage(
  value: number | string | null | undefined,
  decimals = 2
): string {
  if (value === null || value === undefined || value === '') {
    return '—';
  }
  const numeric = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(numeric)) {
    return '—';
  }

  return `${numeric.toFixed(decimals)}%`;
}

/**
 * Format date in canonical UI format: "14 Mar 2006"
 */
export function formatIndianDate(
  dateInput: string | number | Date | null | undefined
): string {
  if (!dateInput) return '—';

  try {
    const date = typeof dateInput === 'object' ? dateInput : new Date(dateInput);
    if (isNaN(date.getTime())) return '—';

    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return '—';
  }
}

/**
 * Format date with time for audit trails: "14 Mar 2006, 04:32 PM IST"
 */
export function formatAuditTimestamp(
  dateInput: string | number | Date | null | undefined
): string {
  if (!dateInput) return '—';

  try {
    const date = typeof dateInput === 'object' ? dateInput : new Date(dateInput);
    if (isNaN(date.getTime())) return '—';

    const dateStr = new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date);

    return `${dateStr} IST`;
  } catch {
    return '—';
  }
}

/**
 * Format raw document date in Indian format "14/03/2006" (used when mirroring physical marksheets).
 */
export function formatDocumentDate(
  dateInput: string | number | Date | null | undefined
): string {
  if (!dateInput) return '—';

  try {
    const date = typeof dateInput === 'object' ? dateInput : new Date(dateInput);
    if (isNaN(date.getTime())) return '—';

    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();

    return `${day}/${month}/${year}`;
  } catch {
    return '—';
  }
}

/**
 * Format confidence score with threshold analysis.
 * < 0.80 triggers amber warning state.
 */
export function formatConfidence(score: number | null | undefined): {
  score: number;
  label: string;
  percent: string;
  isLow: boolean;
  colorClass: string;
} {
  if (score === null || score === undefined || isNaN(score)) {
    return {
      score: 0,
      label: 'Not read',
      percent: '0%',
      isLow: true,
      colorClass: 'text-slate-400',
    };
  }

  const normalized = Math.max(0, Math.min(1, score));
  const percent = `${Math.round(normalized * 100)}%`;
  const isLow = normalized < 0.8;

  return {
    score: normalized,
    label: isLow ? 'Needs check' : 'High confidence',
    percent,
    isLow,
    colorClass: isLow ? 'text-amber-600' : 'text-lens-600',
  };
}

/**
 * Handle missing or empty extracted values according to Blueprint rule:
 * "Missing data is dashed 'Not provided', never 0 or blank."
 */
export function formatExtractedValue(
  value: string | number | null | undefined
): {
  display: string;
  isMissing: boolean;
} {
  if (
    value === null ||
    value === undefined ||
    value === '' ||
    String(value).trim() === ''
  ) {
    return {
      display: 'Not provided',
      isMissing: true,
    };
  }

  return {
    display: String(value).trim(),
    isMissing: false,
  };
}

/**
 * Formats an extracted field value according to its schema dataType
 * ('currency', 'percentage', 'number', 'date', 'array', 'string') while
 * preserving explicit numeric 0 values and displaying "Not provided" only for
 * null, undefined, or empty string values.
 */
export function formatTypedFieldValue(
  value: unknown,
  dataType?: string
): {
  display: string;
  isMissing: boolean;
} {
  if (
    value === null ||
    value === undefined ||
    value === '' ||
    (typeof value === 'string' && value.trim() === '')
  ) {
    return {
      display: 'Not provided',
      isMissing: true,
    };
  }

  if (dataType === 'currency' && typeof value === 'number') {
    return {
      display: formatCurrency(value, false),
      isMissing: false,
    };
  }

  if (dataType === 'percentage' && typeof value === 'number') {
    return {
      display: formatPercentage(value, 2),
      isMissing: false,
    };
  }

  if (Array.isArray(value)) {
    const joined = value.filter((v) => v !== null && v !== undefined && String(v).trim() !== '').join(', ');
    if (!joined) {
      return { display: 'Not provided', isMissing: true };
    }
    return { display: joined, isMissing: false };
  }

  return {
    display: String(value).trim(),
    isMissing: false,
  };
}
