import type { ICategoryExtractor, ExtractorContext, RawFieldCandidate } from './base.extractor.js';

export class DomicileExtractor implements ICategoryExtractor {
  extract(context: ExtractorContext): RawFieldCandidate[] {
    const { fullText } = context;
    const candidates: RawFieldCandidate[] = [];

    // 1. Resident Name
    const nameMatch =
      fullText.match(/(?:resident(?:\s*name)?|certify\s*that\s*(?:shri|smt|kumari)?|name)\s*[:\-]?\s*([A-Za-z\s\.\,\'\-]+?)(?=\n|\r|s\/o|d\/o|resident\s*of|domicile|$)/i);
    if (nameMatch && nameMatch[1]) {
      candidates.push({
        fieldName: 'resident_name',
        rawValue: nameMatch[1].trim(),
        contextHint: nameMatch[0].trim(),
      });
    }

    // 2. Domicile State
    const stateMatch =
      fullText.match(/(?:domicile\s*(?:state|of)|resident\s*of\s*(?:state\s*of)?|state\s*of)\s*([A-Za-z\s]+?)(?=\n|\r|since|for\s*the|district|$)/i) ||
      fullText.match(/(?:government\s*of)\s*([A-Za-z\s]+?)(?=\n|\r|department|office)/i);
    if (stateMatch && (stateMatch[1] || stateMatch[0])) {
      const val = (stateMatch[1] || stateMatch[0]).trim();
      candidates.push({
        fieldName: 'domicile_state',
        rawValue: val,
        contextHint: stateMatch[0].trim(),
      });
    }

    // 3. Certificate Number
    const certMatch =
      fullText.match(/(?:certificate\s*(?:no\.?|num(?:ber)?)|cert\s*no\.?|domicile\s*no\.?)\s*[:\-]?\s*([A-Za-z0-9\-\/]+)/i);
    if (certMatch && certMatch[1]) {
      candidates.push({
        fieldName: 'certificate_number',
        rawValue: certMatch[1].trim(),
        contextHint: certMatch[0].trim(),
      });
    }

    // 4. Issue Date
    const dateMatch =
      fullText.match(/(?:date\s*of\s*issue|issue\s*date|dated)\s*[:\-]?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/i);
    if (dateMatch && dateMatch[1]) {
      candidates.push({
        fieldName: 'issue_date',
        rawValue: dateMatch[1].trim(),
        contextHint: dateMatch[0].trim(),
      });
    }

    return candidates;
  }
}
