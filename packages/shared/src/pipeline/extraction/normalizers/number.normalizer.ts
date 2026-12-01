export interface NumberNormalizationResult {
  normalized: number | null;
  raw: string;
  isValid: boolean;
}

/**
 * Normalizes numerical strings, stripping commas, extra spaces, and handling integer/float.
 */
export function normalizeNumber(raw: string | number): NumberNormalizationResult {
  if (typeof raw === 'number') {
    return {
      normalized: Number.isFinite(raw) ? raw : null,
      raw: String(raw),
      isValid: Number.isFinite(raw),
    };
  }

  if (!raw || typeof raw !== 'string') {
    return { normalized: null, raw: String(raw || ''), isValid: false };
  }

  const cleaned = raw.trim().replace(/,/g, '');
  const match = cleaned.match(/[-+]?[0-9]*\.?[0-9]+/);

  if (!match) {
    return { normalized: null, raw, isValid: false };
  }

  const num = parseFloat(match[0]);
  if (!Number.isFinite(num)) {
    return { normalized: null, raw, isValid: false };
  }

  return {
    normalized: num,
    raw,
    isValid: true,
  };
}
