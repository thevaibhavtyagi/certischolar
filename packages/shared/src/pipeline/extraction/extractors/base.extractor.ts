import type { OcrBoundingBox, OcrPage } from '../../../types/index.js';

export interface RawFieldCandidate {
  fieldName: string;
  rawValue: string;
  contextHint?: string;
  confidenceAdjustment?: number;
  preferredPage?: number;
  preferredBbox?: OcrBoundingBox;
  sourceEvidenceOverride?: string;
}

export interface ExtractorContext {
  fullText: string;
  pages?: OcrPage[];
}

export interface ICategoryExtractor {
  extract(context: ExtractorContext): RawFieldCandidate[];
}
