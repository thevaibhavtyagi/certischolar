import type { ICategoryExtractor, ExtractorContext, RawFieldCandidate } from './base.extractor.js';

export class GenericExtractor implements ICategoryExtractor {
  extract(context: ExtractorContext): RawFieldCandidate[] {
    const { fullText, pages } = context;
    const candidates: RawFieldCandidate[] = [];

    // 1. Document Title
    let title = '';
    if (pages && pages[0]?.lines && pages[0].lines[0]) {
      title = pages[0].lines[0].text;
    } else {
      const firstLine = fullText.split(/\r?\n/).find((l) => l.trim().length > 3);
      if (firstLine) title = firstLine.trim();
    }

    if (title) {
      candidates.push({
        fieldName: 'document_title',
        rawValue: title.slice(0, 100),
        contextHint: title,
      });
    }

    // 2. Beneficiary Name
    const nameMatch = fullText.match(/(?:name|applicant|issued\s*to)\s*[:\-]?\s*([A-Za-z\s\.\,\'\-]+?)(?=\n|\r|$)/i);
    if (nameMatch && nameMatch[1]) {
      candidates.push({
        fieldName: 'beneficiary_name',
        rawValue: nameMatch[1].trim(),
        contextHint: nameMatch[0].trim(),
      });
    }

    return candidates;
  }
}
