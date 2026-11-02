export interface TextNormalizationResult {
  normalized: string;
  raw: string;
  isValid: boolean;
}

/**
 * Normalizes generic text strings: trims, collapses whitespace, removes stray non-printable chars
 */
export function normalizeText(raw: unknown): TextNormalizationResult {
  if (raw === null || raw === undefined) {
    return { normalized: '', raw: '', isValid: false };
  }

  const str = String(raw);
  const normalized = str
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return {
    normalized,
    raw: str,
    isValid: normalized.length > 0,
  };
}
