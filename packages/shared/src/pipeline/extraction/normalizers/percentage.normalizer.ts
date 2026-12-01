export interface PercentageNormalizationResult {
  normalized: number | null; // Value 0.0 to 100.0
  raw: string;
  isValid: boolean;
}

/**
 * Normalizes percentage strings (e.g., "85.50%", "92.4 %", "78", "-5%").
 */
export function normalizePercentage(raw: string | number): PercentageNormalizationResult {
  if (typeof raw === 'number') {
    const valid = Number.isFinite(raw) && raw >= 0 && raw <= 100;
    return {
      normalized: valid ? Number(raw.toFixed(2)) : null,
      raw: String(raw),
      isValid: valid,
    };
  }

  if (!raw || typeof raw !== 'string') {
    return { normalized: null, raw: String(raw || ''), isValid: false };
  }

  const cleaned = raw.trim().replace(/%/g, '').replace(/,/g, '').trim();
  const match = cleaned.match(/[-+]?[0-9]+(?:\.[0-9]+)?/);

  if (!match) {
    return { normalized: null, raw, isValid: false };
  }

  const num = parseFloat(match[0]);
  if (!Number.isFinite(num) || num < 0 || num > 100) {
    return { normalized: null, raw, isValid: false };
  }

  return {
    normalized: Number(num.toFixed(2)),
    raw,
    isValid: true,
  };
}
