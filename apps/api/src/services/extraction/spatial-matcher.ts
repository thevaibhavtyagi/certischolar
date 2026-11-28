import type { OcrBoundingBox, OcrPage, OcrLine, OcrWordToken } from '@certischolar/shared';

export interface SpatialMatchResult {
  pageNumber: number;
  bbox?: OcrBoundingBox;
  tokenConfidence: number;
  sourceEvidence?: string;
}

/**
 * Searches OCR pages to locate lines and words corresponding to the extracted value
 * and calculates the bounding box and average token confidence.
 */
export function findSpatialMatch(
  pages: OcrPage[] | undefined,
  rawValue: string,
  contextHint?: string
): SpatialMatchResult {
  if (!pages || pages.length === 0 || !rawValue) {
    return {
      pageNumber: 1,
      tokenConfidence: 0.85,
    };
  }

  const cleanVal = rawValue.trim().toLowerCase();
  const cleanContext = contextHint?.trim().toLowerCase();

  // Try to find the exact line containing the value or context
  for (const page of pages) {
    if (!page.lines || page.lines.length === 0) continue;

    for (const line of page.lines) {
      const lineText = line.text?.toLowerCase() || '';

      // Match condition: exact token match for short values (<= 2 chars, e.g. 'A', '3', '80') or substring match for longer values
      // Also handles whitespace, unicode colons, and punctuation variations from OCR word segmentation
      const strippedLine = lineText.replace(/[\s：:\-]+/g, '');
      const strippedVal = cleanVal.replace(/[\s：:\-]+/g, '');

      const valueMatch =
        cleanVal.length <= 2
          ? (line.words?.some((w) => w.text.toLowerCase() === cleanVal) ?? lineText.split(/\s+/).includes(cleanVal))
          : (lineText.includes(cleanVal) ||
             strippedLine.includes(strippedVal) ||
             (strippedVal.length >= 6 &&
              strippedLine.length >= Math.max(5, Math.floor(strippedVal.length * 0.45)) &&
              strippedVal.includes(strippedLine)));

      const contextMatch = cleanContext
        ? (lineText.includes(cleanContext) || strippedLine.includes(cleanContext.replace(/[\s：:\-]+/g, '')))
        : false;

      // Special case: University header matching for logo artifacts (e.g. OVELY / ROFESSIONAL / NIVERSITY / Transcript)
      const isUnivMatch =
        (cleanVal.includes('lovely professional university') || cleanVal.includes('university')) &&
        /(?:ovely|professional|niversity|university|academic\s*transcript)/i.test(lineText);

      if (valueMatch || (cleanContext && contextMatch) || isUnivMatch) {
        // Line matched! Now find the relevant word tokens for bounding box
        const matchingWords = findMatchingWords(line, cleanVal);

        const bbox = matchingWords.length > 0
          ? computeBoundingBox(matchingWords)
          : line.bbox;

        const tokenConfidence = computeTokenConfidence(matchingWords, line);

        return {
          pageNumber: page.page_number || 1,
          bbox,
          tokenConfidence,
          sourceEvidence: line.text,
        };
      }
    }
  }

  // Fallback: search for partial word token match across pages
  for (const page of pages) {
    if (!page.lines) continue;
    for (const line of page.lines) {
      if (cleanContext && line.text?.toLowerCase().includes(cleanContext)) {
        return {
          pageNumber: page.page_number || 1,
          bbox: line.bbox,
          tokenConfidence: line.confidence != null ? line.confidence : 0.85,
          sourceEvidence: line.text,
        };
      }
    }
  }

  // If no spatial tokens found, default to page 1 with default confidence
  return {
    pageNumber: 1,
    tokenConfidence: 0.85,
  };
}

/**
 * Finds the word tokens in a line that overlap with the extracted value
 */
function findMatchingWords(line: OcrLine, targetValue: string): OcrWordToken[] {
  if (!line.words || line.words.length === 0) return [];

  const matched: OcrWordToken[] = [];
  const targetTokens = targetValue.toLowerCase().split(/\s+/).filter(Boolean);

  for (const word of line.words) {
    const wordText = word.text?.toLowerCase() || '';
    if (
      targetTokens.some((t) =>
        t.length <= 2 ? wordText === t : wordText.includes(t) || t.includes(wordText)
      )
    ) {
      matched.push(word);
    }
  }

  return matched.length > 0 ? matched : line.words;
}

/**
 * Aggregates multiple word bounding boxes into a single enclosing bounding box
 */
function computeBoundingBox(words: OcrWordToken[]): OcrBoundingBox {
  let minX = 1.0;
  let minY = 1.0;
  let maxX = 0.0;
  let maxY = 0.0;

  for (const word of words) {
    if (!word.bbox) continue;
    const { x, y, width, height } = word.bbox;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x + width > maxX) maxX = x + width;
    if (y + height > maxY) maxY = y + height;
  }

  if (minX > maxX || minY > maxY) {
    return words[0]?.bbox || { x: 0.1, y: 0.1, width: 0.8, height: 0.05 };
  }

  return {
    x: Number(Math.max(0, Math.min(1, minX)).toFixed(4)),
    y: Number(Math.max(0, Math.min(1, minY)).toFixed(4)),
    width: Number(Math.max(0.01, Math.min(1, maxX - minX)).toFixed(4)),
    height: Number(Math.max(0.01, Math.min(1, maxY - minY)).toFixed(4)),
  };
}

/**
 * Computes average confidence of matched tokens, falling back to line confidence
 */
function computeTokenConfidence(words: OcrWordToken[], line: OcrLine): number {
  const confidences = words
    .map((w) => w.confidence)
    .filter((c): c is number => typeof c === 'number' && Number.isFinite(c));

  if (confidences.length > 0) {
    const avg = confidences.reduce((sum, val) => sum + val, 0) / confidences.length;
    return Number(Math.min(1.0, Math.max(0.0, avg)).toFixed(4));
  }

  if (line.confidence != null && Number.isFinite(line.confidence)) {
    return Number(Math.min(1.0, Math.max(0.0, line.confidence)).toFixed(4));
  }

  return 0.88;
}
