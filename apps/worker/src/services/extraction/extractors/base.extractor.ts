import type { OcrPage } from '@certischolar/shared';

export interface RawFieldCandidate {
  fieldName: string;
  rawValue: string;
  contextHint?: string;
  confidenceAdjustment?: number;
}

export interface ExtractorContext {
  fullText: string;
  pages?: OcrPage[];
}

export interface ICategoryExtractor {
  extract(context: ExtractorContext): RawFieldCandidate[];
}
