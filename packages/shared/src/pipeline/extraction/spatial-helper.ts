import type { OcrBoundingBox, OcrLine, OcrPage, OcrWordToken } from '../../types/index.js';

export interface SpatialSegment {
  text: string;
  bbox: OcrBoundingBox;
  confidence: number;
  pageNumber: number;
  words: OcrWordToken[];
}

export interface SpatialRow {
  pageNumber: number;
  y: number;
  xMin: number;
  xMax: number;
  text: string;
  spacelessText: string;
  items: SpatialSegment[];
}

export interface SpatialLabelMatch {
  value: string;
  pageNumber: number;
  bbox?: OcrBoundingBox;
  evidence: string;
}

/**
 * Aggregates one or more bounding boxes into a tight enclosing box clamped to [0..1].
 */
export function enclosingBbox(boxes: Array<OcrBoundingBox | undefined>): OcrBoundingBox | undefined {
  let minX = 1.0;
  let minY = 1.0;
  let maxX = 0.0;
  let maxY = 0.0;
  let validCount = 0;

  for (const box of boxes) {
    if (!box) continue;
    validCount++;
    if (box.x < minX) minX = box.x;
    if (box.y < minY) minY = box.y;
    if (box.x + box.width > maxX) maxX = box.x + box.width;
    if (box.y + box.height > maxY) maxY = box.y + box.height;
  }

  if (validCount === 0 || minX > maxX || minY > maxY) {
    return undefined;
  }

  return {
    x: Number(Math.max(0, Math.min(1, minX)).toFixed(4)),
    y: Number(Math.max(0, Math.min(1, minY)).toFixed(4)),
    width: Number(Math.max(0.005, Math.min(1, maxX - minX)).toFixed(4)),
    height: Number(Math.max(0.005, Math.min(1, maxY - minY)).toFixed(4)),
  };
}

/**
 * Repairs missing spaces after honorifics (e.g., "Mr.KARSHAN" -> "Mr. KARSHAN")
 * without mutating dotted acronyms or uppercase person strings unnecessarily.
 */
export function cleanHonorificSpacing(raw: string): string {
  return raw
    .replace(/\b(Mr|Mrs|Ms|Dr|Shri|Smt|Km)\.(?=[A-Za-z])/gi, '$1. ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Reconstructs natural 2D horizontal visual reading rows across ALL pages.
 * Repairs out-of-order tokens caused by 1-2px baseline jitter in OCR detectors.
 */
export function buildSpatialRows(pages?: OcrPage[]): SpatialRow[] {
  if (!pages || pages.length === 0) return [];

  const rows: SpatialRow[] = [];

  for (const page of pages) {
    const pageNumber = page.page_number || 1;
    const rawLines = (page.lines || []).filter(
      (l): l is OcrLine & { bbox: OcrBoundingBox } =>
        Boolean(l && l.text && l.text.trim() && l.bbox && typeof l.bbox.y === 'number')
    );

    if (rawLines.length === 0) continue;

    const sorted = [...rawLines].sort((a, b) => {
      const ya = a.bbox.y + a.bbox.height * 0.5;
      const yb = b.bbox.y + b.bbox.height * 0.5;
      return ya !== yb ? ya - yb : a.bbox.x - b.bbox.x;
    });

    const grouped: Array<{ yc: number; avgH: number; items: SpatialSegment[] }> = [];

    for (const line of sorted) {
      const yc = line.bbox.y + line.bbox.height * 0.5;
      const h = Math.max(0.006, Math.min(0.06, line.bbox.height));
      const seg: SpatialSegment = {
        text: line.text.trim(),
        bbox: line.bbox,
        confidence: line.confidence ?? 0.9,
        pageNumber,
        words: line.words || [],
      };

      const isTallNoise = line.bbox.height > 0.10 && seg.text.length <= 4;
      const lastGroup = grouped[grouped.length - 1];

      if (lastGroup && !isTallNoise) {
        const tol = Math.min(0.022, Math.max(0.011, 0.58 * Math.min(lastGroup.avgH, h)));
        if (Math.abs(yc - lastGroup.yc) <= tol) {
          lastGroup.items.push(seg);
          const count = lastGroup.items.length;
          lastGroup.yc = (lastGroup.yc * (count - 1) + yc) / count;
          lastGroup.avgH = (lastGroup.avgH * (count - 1) + h) / count;
          continue;
        }
      }

      grouped.push({ yc, avgH: h, items: [seg] });
    }

    for (const grp of grouped) {
      const items = [...grp.items].sort((a, b) => a.bbox.x - b.bbox.x);
      const text = items.map((i) => i.text).join(' ').replace(/\s{2,}/g, ' ').trim();
      const xMin = Math.min(...items.map((i) => i.bbox.x));
      const xMax = Math.max(...items.map((i) => i.bbox.x + i.bbox.width));

      rows.push({
        pageNumber,
        y: Number(grp.yc.toFixed(4)),
        xMin,
        xMax,
        text,
        spacelessText: text.toLowerCase().replace(/[\s：:\-]+/g, ''),
        items,
      });
    }
  }

  return rows;
}

/**
 * Extracts tight sub-word bounding box inside a SpatialSegment when word tokens are available.
 */
export function extractTightSegmentBbox(seg: SpatialSegment, targetValue: string): OcrBoundingBox {
  if (!seg.words || seg.words.length === 0) return seg.bbox;

  const tokens = targetValue
    .toLowerCase()
    .split(/[\s：:\-]+/)
    .map((t) => t.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ''))
    .filter(Boolean);

  if (tokens.length === 0) return seg.bbox;

  const matchedBoxes = seg.words
    .filter((w) => {
      const wt = (w.text || '').toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
      const wtJoined = (w.text || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const valJoined = targetValue.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (valJoined.length >= 4 && wtJoined && (valJoined.includes(wtJoined) || wtJoined.includes(valJoined))) {
        return true;
      }
      return tokens.some((t) => (t.length <= 2 ? wt === t : wt.includes(t) || t.includes(wt)));
    })
    .map((w) => w.bbox);

  return enclosingBbox(matchedBoxes) || seg.bbox;
}

/**
 * Searches 2D visual rows by label anchor patterns across same-row right tokens,
 * below-label column tokens, and optional above-label tokens, returning tight value bboxes.
 */
export function findValueBySpatialLabels(
  rows: SpatialRow[],
  labelPatterns: RegExp[],
  extractValue: (candidateText: string, inlineAfterLabel?: string) => string | null,
  options?: {
    checkBelow?: boolean;
    checkAbove?: boolean;
    maxRightGap?: number;
    maxBelowY?: number;
    belowXTol?: number;
  }
): SpatialLabelMatch | null {
  if (!rows || rows.length === 0) return null;

  const checkBelow = options?.checkBelow ?? true;
  const checkAbove = options?.checkAbove ?? false;
  const maxRightGap = options?.maxRightGap ?? 0.65;
  const maxBelowY = options?.maxBelowY ?? 0.085;
  const belowXTol = options?.belowXTol ?? 0.14;

  for (let rIdx = 0; rIdx < rows.length; rIdx++) {
    const row = rows[rIdx];
    if (!row) continue;

    for (let iIdx = 0; iIdx < row.items.length; iIdx++) {
      const seg = row.items[iIdx];
      if (!seg) continue;

      const labelMatch = labelPatterns.map((rx) => seg.text.match(rx)).find((m) => Boolean(m));
      if (!labelMatch) continue;

      const matchIdx = labelMatch.index ?? 0;
      const afterInline = seg.text.slice(matchIdx + labelMatch[0].length).replace(/^[：:\s\-]+/, '').trim();

      // 1. Value inline in the same OCR segment (e.g. "Date :: 16/04/2025")
      if (afterInline) {
        const val = extractValue(afterInline, afterInline);
        if (val) {
          return {
            value: val,
            pageNumber: row.pageNumber,
            bbox: extractTightSegmentBbox(seg, val),
            evidence: seg.text,
          };
        }
      }

      // 2. Value in horizontally adjacent segments to the right on the SAME visual row
      const rightSegments = row.items.slice(iIdx + 1).filter((other) => {
        const gap = other.bbox.x - (seg.bbox.x + seg.bbox.width);
        return gap <= maxRightGap;
      });

      if (rightSegments.length > 0) {
        // Check single nearest right segments first, then merged right span
        for (const rSeg of rightSegments) {
          const val = extractValue(rSeg.text, rSeg.text);
          if (val) {
            return {
              value: val,
              pageNumber: row.pageNumber,
              bbox: extractTightSegmentBbox(rSeg, val),
              evidence: `${seg.text} ${rSeg.text}`,
            };
          }
        }
        const combinedRight = rightSegments.map((s) => s.text).join(' ');
        const combinedVal = extractValue(combinedRight, combinedRight);
        if (combinedVal) {
          return {
            value: combinedVal,
            pageNumber: row.pageNumber,
            bbox: enclosingBbox(rightSegments.map((s) => extractTightSegmentBbox(s, combinedVal))) || rightSegments[0]?.bbox,
            evidence: `${seg.text} ${combinedRight}`,
          };
        }
      }

      // 3. Value on row(s) immediately below (tabular boards / forms)
      if (checkBelow) {
        for (let nr = rIdx + 1; nr < Math.min(rows.length, rIdx + 4); nr++) {
          const nextRow = rows[nr];
          if (!nextRow || nextRow.pageNumber !== row.pageNumber) break;
          if (nextRow.y - row.y > maxBelowY) break;

          const aligned = nextRow.items.filter(
            (cand) =>
              Math.abs(cand.bbox.x - seg.bbox.x) <= belowXTol ||
              (cand.bbox.x <= seg.bbox.x + seg.bbox.width + 0.05 &&
                cand.bbox.x + cand.bbox.width >= seg.bbox.x - 0.05)
          );
          for (const cand of aligned) {
            const val = extractValue(cand.text, cand.text);
            if (val) {
              return {
                value: val,
                pageNumber: nextRow.pageNumber,
                bbox: extractTightSegmentBbox(cand, val),
                evidence: `${seg.text} / ${cand.text}`,
              };
            }
          }
        }
      }

      // 4. Optional check above for inverted labels in legacy PDFs
      if (checkAbove && rIdx > 0) {
        for (let pr = rIdx - 1; pr >= Math.max(0, rIdx - 2); pr--) {
          const prevRow = rows[pr];
          if (!prevRow || prevRow.pageNumber !== row.pageNumber) break;
          if (row.y - prevRow.y > 0.055) break;

          const aligned = prevRow.items.filter((cand) => Math.abs(cand.bbox.x - seg.bbox.x) <= 0.22);
          for (const cand of aligned) {
            const val = extractValue(cand.text, cand.text);
            if (val) {
              return {
                value: val,
                pageNumber: prevRow.pageNumber,
                bbox: extractTightSegmentBbox(cand, val),
                evidence: `${cand.text} / ${seg.text}`,
              };
            }
          }
        }
      }
    }
  }

  return null;
}

const INDIAN_WORD_VALUES: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

const INDIAN_WORD_SCALES: Record<string, number> = {
  hundred: 100,
  thousand: 1000,
  lakh: 100000,
  lakhs: 100000,
  lac: 100000,
  lacs: 100000,
  crore: 10000000,
  crores: 10000000,
};

/**
 * Parses English Indian-system currency words (e.g. "Ninety two Thousand Only" -> 92000,
 * "One Lakh Twenty Thousand" -> 120000).
 */
export function parseIndianCurrencyWords(phrase: string): number | null {
  if (!phrase) return null;
  const tokens = phrase
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !['rupees', 'rs', 'only', 'and', 'inr'].includes(w));

  if (tokens.length === 0) return null;

  let total = 0;
  let current = 0;
  let matchedAny = false;

  for (const tok of tokens) {
    if (INDIAN_WORD_VALUES[tok] !== undefined) {
      current += INDIAN_WORD_VALUES[tok]!;
      matchedAny = true;
    } else if (INDIAN_WORD_SCALES[tok] !== undefined) {
      const scale = INDIAN_WORD_SCALES[tok]!;
      matchedAny = true;
      if (scale === 100) {
        current = (current || 1) * 100;
      } else {
        total += (current || 1) * scale;
        current = 0;
      }
    } else if (total > 0 || current > 0) {
      break;
    }
  }

  const res = total + current;
  return matchedAny && res > 0 ? res : null;
}
