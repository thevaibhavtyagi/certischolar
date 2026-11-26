import type { ICategoryExtractor, ExtractorContext, RawFieldCandidate } from './base.extractor.js';

export class IdentityExtractor implements ICategoryExtractor {
  extract(context: ExtractorContext): RawFieldCandidate[] {
    const { fullText } = context;
    const candidates: RawFieldCandidate[] = [];

    // 1. Identity Number
    const aadhaarMatch = fullText.match(/\b(\d{4}\s\d{4}\s\d{4}|\d{12})\b/);
    const voterMatch = fullText.match(/\b([A-Z]{3}\d{7})\b/);
    const passportMatch = fullText.match(/\b([A-Z]\d{7})\b/);

    if (aadhaarMatch && aadhaarMatch[1]) {
      candidates.push({
        fieldName: 'identity_number',
        rawValue: aadhaarMatch[1].trim(),
        contextHint: aadhaarMatch[0].trim(),
      });
    } else if (voterMatch && voterMatch[1]) {
      candidates.push({
        fieldName: 'identity_number',
        rawValue: voterMatch[1].trim(),
        contextHint: voterMatch[0].trim(),
      });
    } else if (passportMatch && passportMatch[1]) {
      candidates.push({
        fieldName: 'identity_number',
        rawValue: passportMatch[1].trim(),
        contextHint: passportMatch[0].trim(),
      });
    }

    // 2. Full Name
    const nameMatch =
      fullText.match(/(?:name|full\s*name)\s*[:\-]?\s*([A-Za-z\s\.\,\'\-]+?)(?=\n|\r|dob|date|gender|year|address|s\/o|d\/o|$)/i) ||
      fullText.match(/(?:government\s*of\s*india|unique\s*identification\s*authority\s*of\s*india)\s*\n+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/i);
    if (nameMatch && nameMatch[1]) {
      candidates.push({
        fieldName: 'full_name',
        rawValue: nameMatch[1].trim(),
        contextHint: nameMatch[0].trim(),
      });
    }

    // 3. Date of Birth
    const dobMatch =
      fullText.match(/(?:dob|date\s*of\s*birth|birth\s*date)\s*[:\-]?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/i) ||
      fullText.match(/(?:year\s*of\s*birth|yob)\s*[:\-]?\s*(\d{4})/i);
    if (dobMatch && dobMatch[1]) {
      candidates.push({
        fieldName: 'date_of_birth',
        rawValue: dobMatch[1].trim(),
        contextHint: dobMatch[0].trim(),
      });
    }

    // 4. Gender
    const genderMatch =
      fullText.match(/\b(male|female|transgender)\b/i) ||
      fullText.match(/(?:gender|sex)\s*[:\-]?\s*([A-Za-z]+)/i);
    if (genderMatch && genderMatch[1]) {
      const g = genderMatch[1].toUpperCase();
      candidates.push({
        fieldName: 'gender',
        rawValue: g.startsWith('F') ? 'FEMALE' : g.startsWith('T') ? 'TRANSGENDER' : 'MALE',
        contextHint: genderMatch[0].trim(),
      });
    }

    // 5. Address
    const addressMatch =
      fullText.match(/(?:address|residence)\s*[:\-]?\s*([A-Za-z0-9\s\,\.\-\/\#]+?)(?=\n\n|pin|pincode|uidai|$)/i);
    if (addressMatch && addressMatch[1]) {
      candidates.push({
        fieldName: 'address',
        rawValue: addressMatch[1].trim(),
        contextHint: addressMatch[0].trim(),
      });
    }

    return candidates;
  }
}
