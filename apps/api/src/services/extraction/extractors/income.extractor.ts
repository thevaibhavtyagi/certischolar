import type { ICategoryExtractor, ExtractorContext, RawFieldCandidate } from './base.extractor.js';

export class IncomeExtractor implements ICategoryExtractor {
  extract(context: ExtractorContext): RawFieldCandidate[] {
    const { fullText } = context;
    const candidates: RawFieldCandidate[] = [];

    // 1. Beneficiary / Student Name
    const nameMatch =
      fullText.match(/(?:beneficiary(?:\s*name)?|name\s*of\s*(?:applicant|beneficiary)|certify\s*that\s*(?:shri|smt|kumari)?|applicant(?:\s*name)?)\s*[:\-]?\s*([A-Za-z\s\.\,\'\-]+?)(?=\n|\r|s\/o|d\/o|w\/o|father|caste|resident|$)/i) ||
      fullText.match(/(?:shri|smt|kumari)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/);
    if (nameMatch && nameMatch[1]) {
      candidates.push({
        fieldName: 'beneficiary_name',
        rawValue: nameMatch[1].trim(),
        contextHint: nameMatch[0].trim(),
      });
    }

    // 2. Father / Guardian Name
    const fatherMatch =
      fullText.match(/(?:father(?:'s)?\s*name|guardian(?:'s)?\s*name|s\/o|d\/o|w\/o|son\s*of|daughter\s*of)\s*[:\-]?\s*([A-Za-z\s\.\,\'\-]+?)(?=\n|\r|resident|village|annual|income|$)/i);
    if (fatherMatch && fatherMatch[1]) {
      candidates.push({
        fieldName: 'father_or_guardian_name',
        rawValue: fatherMatch[1].trim(),
        contextHint: fatherMatch[0].trim(),
      });
    }

    // 3. Annual Income
    const incomeMatch =
      fullText.match(/(?:annual\s*(?:family\s*)?income|total\s*(?:annual\s*)?income|family\s*income|income)\s*[:\-]?\s*(?:rs\.?|inr|₹)?\s*([0-9\,]+(?:\.[0-9]+)?)/i) ||
      fullText.match(/(?:rs\.?|inr|₹)\s*([0-9\,]+(?:\.[0-9]+)?)\s*(?:\/[-=]|per\s*annum|annual)/i);
    if (incomeMatch && incomeMatch[1]) {
      candidates.push({
        fieldName: 'annual_income',
        rawValue: incomeMatch[1].trim(),
        contextHint: incomeMatch[0].trim(),
      });
    }

    // 4. Certificate Number
    const certNoMatch =
      fullText.match(/(?:certificate\s*(?:no\.?|num(?:ber)?)|cert\s*no\.?|application\s*no\.?|token\s*no\.?)\s*[:\-]?\s*([A-Za-z0-9\-\/]+)/i) ||
      fullText.match(/([A-Z]{2,4}\/[0-9]{4}\/[0-9]{4,10})/);
    if (certNoMatch && (certNoMatch[1] || certNoMatch[0])) {
      const val = (certNoMatch[1] || certNoMatch[0]).trim();
      candidates.push({
        fieldName: 'certificate_number',
        rawValue: val,
        contextHint: certNoMatch[0].trim(),
      });
    }

    // 5. Issuing Authority
    const authorityMatch =
      fullText.match(/(?:tahsildar|tehsildar|sub-divisional\s*magistrate|sdm|revenue\s*officer|district\s*magistrate|competent\s*authority|taluk\s*officer)/i) ||
      fullText.match(/(?:issuing\s*authority|issued\s*by)\s*[:\-]?\s*([A-Za-z\s\.]+)/i);
    if (authorityMatch && (authorityMatch[1] || authorityMatch[0])) {
      candidates.push({
        fieldName: 'issuing_authority',
        rawValue: (authorityMatch[1] || authorityMatch[0]).trim(),
        contextHint: authorityMatch[0].trim(),
      });
    }

    // 6. Issue Date
    const dateMatch =
      fullText.match(/(?:date\s*of\s*issue|issue\s*date|dated)\s*[:\-]?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/i);
    if (dateMatch && dateMatch[1]) {
      candidates.push({
        fieldName: 'issue_date',
        rawValue: dateMatch[1].trim(),
        contextHint: dateMatch[0].trim(),
      });
    }

    // 7. Validity Period
    const validityMatch =
      fullText.match(/(?:valid\s*for|valid\s*up\s*to|financial\s*year|validity)\s*[:\-]?\s*([A-Za-z0-9\s\-\/\.]+)/i);
    if (validityMatch && validityMatch[1]) {
      candidates.push({
        fieldName: 'validity_period',
        rawValue: validityMatch[1].trim(),
        contextHint: validityMatch[0].trim(),
      });
    }

    return candidates;
  }
}
