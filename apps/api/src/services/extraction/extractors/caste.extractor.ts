import type { ICategoryExtractor, ExtractorContext, RawFieldCandidate } from './base.extractor.js';

export class CasteExtractor implements ICategoryExtractor {
  extract(context: ExtractorContext): RawFieldCandidate[] {
    const { fullText } = context;
    const candidates: RawFieldCandidate[] = [];

    // 1. Candidate Name
    const nameMatch =
      fullText.match(/(?:candidate(?:'s)?\s*name|name\s*of\s*candidate|certify\s*that\s*(?:shri|smt|kumari)?)\s*[:\-]?\s*([A-Za-z\s\.\,\'\-]+?)(?=\n|\r|s\/o|d\/o|caste|belongs|$)/i);
    if (nameMatch && nameMatch[1]) {
      candidates.push({
        fieldName: 'candidate_name',
        rawValue: nameMatch[1].trim(),
        contextHint: nameMatch[0].trim(),
      });
    }

    // 2. Category (SC/ST/OBC/EWS)
    const categoryMatch =
      fullText.match(/\b(scheduled\s*caste|scheduled\s*tribe|other\s*backward\s*class(?:es)?|economically\s*weaker\s*section|sc|st|obc|ews)\b/i);
    if (categoryMatch && categoryMatch[1]) {
      const cat = categoryMatch[1].toUpperCase();
      let normalizedCat = 'GENERAL';
      if (cat.includes('SC') || cat.includes('SCHEDULED CASTE')) normalizedCat = 'SC';
      else if (cat.includes('ST') || cat.includes('SCHEDULED TRIBE')) normalizedCat = 'ST';
      else if (cat.includes('OBC') || cat.includes('OTHER BACKWARD')) normalizedCat = 'OBC';
      else if (cat.includes('EWS') || cat.includes('ECONOMICALLY WEAKER')) normalizedCat = 'EWS';

      candidates.push({
        fieldName: 'category',
        rawValue: normalizedCat,
        contextHint: categoryMatch[0].trim(),
      });
    }

    // 3. Caste Name
    const casteMatch =
      fullText.match(/(?:caste|community|tribe)\s*[:\-]?\s*([A-Za-z\s]+?)(?=\n|\r|which\s*is|under|$)/i);
    if (casteMatch && casteMatch[1]) {
      candidates.push({
        fieldName: 'caste_name',
        rawValue: casteMatch[1].trim(),
        contextHint: casteMatch[0].trim(),
      });
    }

    // 4. Certificate Number
    const certMatch =
      fullText.match(/(?:certificate\s*(?:no\.?|num(?:ber)?)|cert\s*no\.?|application\s*no\.?)\s*[:\-]?\s*([A-Za-z0-9\-\/]+)/i);
    if (certMatch && certMatch[1]) {
      candidates.push({
        fieldName: 'certificate_number',
        rawValue: certMatch[1].trim(),
        contextHint: certMatch[0].trim(),
      });
    }

    // 5. Issuing District / State
    const districtMatch =
      fullText.match(/(?:district|state|issued\s*at)\s*[:\-]?\s*([A-Za-z\s]+?)(?=\n|\r|dated|pin|$)/i);
    if (districtMatch && districtMatch[1]) {
      candidates.push({
        fieldName: 'issuing_district',
        rawValue: districtMatch[1].trim(),
        contextHint: districtMatch[0].trim(),
      });
    }

    return candidates;
  }
}
