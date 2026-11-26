export interface CurrencyNormalizationResult {
  normalized: number | null; // INR amount
  raw: string;
  isValid: boolean;
}

/**
 * Normalizes Indian currency expressions (e.g., "Rs. 1,20,000/-", "₹ 85,000", "INR 250000")
 */
export function normalizeCurrency(raw: string | number): CurrencyNormalizationResult {
  if (typeof raw === 'number') {
    return {
      normalized: Number.isFinite(raw) && raw >= 0 ? raw : null,
      raw: String(raw),
      isValid: Number.isFinite(raw) && raw >= 0,
    };
  }

  if (!raw || typeof raw !== 'string') {
    return { normalized: null, raw: String(raw || ''), isValid: false };
  }

  // Strip currency prefixes, commas, and suffixes like "/-"
  let cleaned = raw
    .trim()
    .replace(/[₹]|(?:rs\.?|inr|rupees)\s*/gi, '')
    .replace(/\/[-=]/g, '')
    .replace(/,/g, '')
    .trim();

  // Match positive decimal or integer number
  const match = cleaned.match(/[0-9]+(?:\.[0-9]+)?/);
  if (!match) {
    return { normalized: null, raw, isValid: false };
  }

  const amount = parseFloat(match[0]);
  if (!Number.isFinite(amount) || amount < 0) {
    return { normalized: null, raw, isValid: false };
  }

  return {
    normalized: amount,
    raw,
    isValid: true,
  };
}
