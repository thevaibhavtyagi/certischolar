import type { OcrBoundingBox, OcrPage, OcrLine, OcrWordToken } from '../../types/index.js';
import { enclosingBbox } from './spatial-helper.js';

export interface SpatialMatchResult {
  pageNumber: number;
  bbox?: OcrBoundingBox;
  tokenConfidence: number;
  sourceEvidence?: string;
}

export interface SpatialMatchOptions {
  preferredPage?: number;
  preferredBbox?: OcrBoundingBox;
  sourceEvidenceOverride?: string;
}

/**
 * Resolves exact bounding box coordinates and token confidence across all pages
 * using direct spatial hints when available or ranked multi-signal line matching.
 */
export function findSpatialMatch(
  pages: OcrPage[] | undefined,
  rawValue: string,
  contextHint?: string,
  options?: SpatialMatchOptions
): SpatialMatchResult {
  if (options?.preferredBbox) {
    const targetPageNum = options.preferredPage || 1;
    const pageObj =
      pages?.find((p) => p.page_number === targetPageNum) || pages?.[targetPageNum - 1] || pages?.[0];
    const tokenConfidence = computeConfidenceInRegion(pageObj?.lines, options.preferredBbox);
    return {
      pageNumber: targetPageNum,
      bbox: options.preferredBbox,
      tokenConfidence,
      sourceEvidence: options.sourceEvidenceOverride || contextHint || rawValue,
    };
  }

  if (!pages || pages.length === 0 || !rawValue) {
    return {
      pageNumber: 1,
      tokenConfidence: 0.85,
    };
  }

  const cleanVal = rawValue.trim().toLowerCase();
  const strippedVal = cleanVal.replace(/[\s：:\.\-,\/]+/g, '');
  const cleanContext = contextHint?.trim().toLowerCase() || '';
  const strippedContext = cleanContext.replace(/[\s：:\.\-,\/]+/g, '');
  const isPureNumericVal = /^\d+(?:\.\d+)?$/.test(cleanVal);

  let bestCandidate: {
    score: number;
    pageNumber: number;
    line: OcrLine;
    valueMatched: boolean;
  } | null = null;

  for (const page of pages) {
    const pageNumber = page.page_number || 1;
    if (!page.lines || page.lines.length === 0) continue;

    for (const line of page.lines) {
      const lineText = (line.text || '').toLowerCase();
      if (!lineText) continue;

      const strippedLine = lineText.replace(/[\s：:\.\-,\/]+/g, '');
      const hasMojibake = /[\u00C0-\u024F]/.test(line.text) || /[=~|]/.test(line.text);

      // Value matching
      let valueScore = 0;
      if (cleanVal.length <= 2) {
        const exactWord =
          line.words?.some((w) => w.text.toLowerCase() === cleanVal) ??
          lineText.split(/\s+/).includes(cleanVal);
        if (exactWord) valueScore = 55;
      } else {
        const escapedVal = cleanVal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`(?:^|\\W)${escapedVal}(?:$|\\W)`, 'i').test(lineText)) {
          valueScore = 60;
        } else if (lineText.includes(cleanVal)) {
          valueScore = 46;
        } else if (strippedVal.length >= 4 && strippedLine.includes(strippedVal)) {
          valueScore = 40;
        } else if (
          !isPureNumericVal &&
          strippedVal.length >= 6 &&
          strippedLine.length >= Math.max(5, Math.floor(strippedVal.length * 0.45)) &&
          strippedVal.includes(strippedLine)
        ) {
          valueScore = 24;
        }
      }

      // Special institutional OCR fragment matching (e.g. LPU logo splits)
      if (
        valueScore === 0 &&
        (cleanVal.includes('lovely professional university') || cleanVal.includes('university')) &&
        /(?:ovely|professional|niversity|university|academic\s*transcript)/i.test(lineText)
      ) {
        valueScore = 36;
      }

      // Context matching
      let contextScore = 0;
      if (cleanContext) {
        if (lineText.includes(cleanContext)) {
          contextScore = 30;
        } else if (strippedContext.length >= 5 && strippedLine.includes(strippedContext)) {
          contextScore = 24;
        } else if (cleanContext.length >= 5 && lineText.split(/\s+/).some((w) => w.length >= 4 && cleanContext.includes(w))) {
          contextScore = 10;
        }
      }

      // Prevent computed synthetic marks (e.g. '442', '600', '73.67') from falsely binding to bare header 'TOTAL'
      const isComputedHeaderOnly =
        valueScore === 0 &&
        /^(?:total(?:\s*\|\s*total.*)?|maximum\s*marks)$/i.test(line.text.trim()) &&
        /^(?:total|maximum marks)$/i.test(cleanContext);

      if ((valueScore > 0 || (contextScore >= 24 && !isComputedHeaderOnly)) && !hasMojibake) {
        const totalScore = valueScore + contextScore;
        if (!bestCandidate || totalScore > bestCandidate.score) {
          bestCandidate = {
            score: totalScore,
            pageNumber,
            line,
            valueMatched: valueScore > 0,
          };
        }
      } else if (valueScore > 0 && hasMojibake) {
        // Fallback score lower than clean ASCII lines so garbled Devanagari never shadows English lines
        const totalScore = valueScore + contextScore - 30;
        if (!bestCandidate || totalScore > bestCandidate.score) {
          bestCandidate = {
            score: totalScore,
            pageNumber,
            line,
            valueMatched: true,
          };
        }
      }
    }
  }

  if (bestCandidate) {
    const matchedWords = findMatchingWords(
      bestCandidate.line,
      bestCandidate.valueMatched ? cleanVal : cleanContext
    );
    const bbox =
      matchedWords.length > 0
        ? enclosingBbox(matchedWords.map((w) => w.bbox)) || bestCandidate.line.bbox
        : bestCandidate.line.bbox;
    const tokenConfidence = computeTokenConfidence(matchedWords, bestCandidate.line);

    return {
      pageNumber: bestCandidate.pageNumber,
      bbox,
      tokenConfidence,
      sourceEvidence: options?.sourceEvidenceOverride || bestCandidate.line.text,
    };
  }

  return {
    pageNumber: 1,
    tokenConfidence: 0.85,
  };
}

/**
 * Finds the word tokens in a line overlapping the extracted target value (handles spaceless OCR tokens).
 */
function findMatchingWords(line: OcrLine, targetValue: string): OcrWordToken[] {
  if (!line.words || line.words.length === 0 || !targetValue) return [];

  const matched: OcrWordToken[] = [];
  const targetTokens = targetValue
    .toLowerCase()
    .split(/[\s：:\-]+/)
    .map((t) => t.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ''))
    .filter(Boolean);
  const targetJoined = targetValue.toLowerCase().replace(/[^a-z0-9]/g, '');

  for (const word of line.words) {
    const wordText = (word.text || '').toLowerCase();
    const wordClean = wordText.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
    const wordJoined = wordText.replace(/[^a-z0-9]/g, '');

    if (
      (targetJoined.length >= 4 && wordJoined.length >= 3 && (wordJoined.includes(targetJoined) || targetJoined.includes(wordJoined))) ||
      targetTokens.some((t) =>
        t.length <= 2 ? wordClean === t : wordClean.includes(t) || (wordClean.length >= 3 && t.includes(wordClean))
      )
    ) {
      matched.push(word);
    }
  }

  return matched.length > 0 ? matched : line.words;
}

function computeConfidenceInRegion(lines: OcrLine[] | undefined, targetBox: OcrBoundingBox): number {
  if (!lines || lines.length === 0) return 0.92;
  const confs: number[] = [];

  for (const line of lines) {
    if (!line.bbox) continue;
    const overlapX = Math.max(
      0,
      Math.min(line.bbox.x + line.bbox.width, targetBox.x + targetBox.width) -
        Math.max(line.bbox.x, targetBox.x)
    );
    const overlapY = Math.max(
      0,
      Math.min(line.bbox.y + line.bbox.height, targetBox.y + targetBox.height) -
        Math.max(line.bbox.y, targetBox.y)
    );
    if (overlapX > 0 && overlapY > 0 && typeof line.confidence === 'number') {
      confs.push(line.confidence);
    }
  }

  if (confs.length === 0) return 0.92;
  const avg = confs.reduce((s, c) => s + c, 0) / confs.length;
  return Number(Math.min(1.0, Math.max(0.0, avg)).toFixed(4));
}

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
