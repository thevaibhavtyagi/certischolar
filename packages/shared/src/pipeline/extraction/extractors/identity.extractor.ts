import type { ICategoryExtractor, ExtractorContext, RawFieldCandidate } from './base.extractor.js';
import {
  buildSpatialRows,
  cleanHonorificSpacing,
  findValueBySpatialLabels,
} from '../spatial-helper.js';

const IDENTITY_HEADER_NOISE =
  /(?:government\s*of\s*india|unique\s*identification|authority\s*of\s*india|aadhaar|uidai|income\s*tax|election\s*commission|republic\s*of\s*india|dob|date\s*of\s*birth|year\s*of\s*birth|male|female|transgender|permanent\s*account|address|enrolment|download)/i;

export class IdentityExtractor implements ICategoryExtractor {
  extract(context: ExtractorContext): RawFieldCandidate[] {
    const { fullText, pages } = context;
    const candidates: RawFieldCandidate[] = [];

    const spatialRows = buildSpatialRows(pages);
    const orderedText =
      spatialRows.length > 0 ? spatialRows.map((r) => r.text).join('\n') : fullText;
    const searchText = `${orderedText}\n${fullText}`;

    // 1. Identity Number (Unmasked Aadhaar — excluding 16-digit VID / 16-digit numbers, Masked Aadhaar, PAN, Voter EPIC, Passport)
    const strippedVidText = searchText
      .replace(/\bVID\b[^\n]*?\d{4}[ \t]*\d{4}[ \t]*\d{4}[ \t]*\d{4}/gi, '')
      .replace(/\b\d{4}[ \t]+\d{4}[ \t]+\d{4}[ \t]+\d{4}\b/g, '');
    const aadhaarMatch = strippedVidText.match(/\b(\d{4}[ \t]*\d{4}[ \t]*\d{4})\b/);
    const maskedAadhaarMatch = strippedVidText.match(/\b([Xx\*]{4}[ \t]*[Xx\*]{4}[ \t]*\d{4})\b/);
    const panMatch = searchText.match(/\b([A-Z]{5}\d{4}[A-Z])\b/);
    const voterMatch = searchText.match(/\b([A-Z]{3}\d{7})\b/);
    const passportMatch = searchText.match(/\b([A-Z]\d{7})\b/);

    if (aadhaarMatch?.[1]) {
      candidates.push({
        fieldName: 'identity_number',
        rawValue: aadhaarMatch[1].replace(/\s+/g, ' ').trim(),
        contextHint: aadhaarMatch[0].trim(),
      });
    } else if (maskedAadhaarMatch?.[1]) {
      candidates.push({
        fieldName: 'identity_number',
        rawValue: maskedAadhaarMatch[1].replace(/\s+/g, ' ').trim(),
        contextHint: maskedAadhaarMatch[0].trim(),
      });
    } else if (panMatch?.[1]) {
      candidates.push({
        fieldName: 'identity_number',
        rawValue: panMatch[1].trim(),
        contextHint: panMatch[0].trim(),
      });
    } else if (voterMatch?.[1]) {
      candidates.push({
        fieldName: 'identity_number',
        rawValue: voterMatch[1].trim(),
        contextHint: voterMatch[0].trim(),
      });
    } else if (passportMatch?.[1]) {
      candidates.push({
        fieldName: 'identity_number',
        rawValue: passportMatch[1].trim(),
        contextHint: passportMatch[0].trim(),
      });
    }

    // 2. Full Name (labeled OR Aadhaar/PAN visual anchor above DOB / Gender)
    const parseName = (raw: string): string | null => {
      const cleaned = cleanHonorificSpacing(raw)
        .replace(/^(?:full\s*name|name|holder\s*name)\b[\s：:\-]*/i, '')
        .replace(/\b(?:dob|date\s*of\s*birth|year\s*of\s*birth|gender|male|female|s\/o|d\/o|w\/o|father).*$/i, '')
        .replace(/[^A-Za-z\s\.]+$/g, '')
        .trim();
      if (!cleaned || cleaned.length < 3 || cleaned.length > 55) return null;
      if (IDENTITY_HEADER_NOISE.test(cleaned)) return null;
      if (!/^[A-Za-z\s\.]{3,55}$/.test(cleaned)) return null;
      return cleaned;
    };

    const nameSpatial = findValueBySpatialLabels(
      spatialRows,
      [/(?:full\s*name|(?<!father['’s\s]*)(?<!mother['’s\s]*)\bname\b)/i],
      parseName,
      { checkBelow: true, checkAbove: false, maxRightGap: 0.45 }
    );

    if (nameSpatial) {
      candidates.push({
        fieldName: 'full_name',
        rawValue: nameSpatial.value,
        contextHint: nameSpatial.evidence,
        preferredPage: nameSpatial.pageNumber,
        preferredBbox: nameSpatial.bbox,
        sourceEvidenceOverride: nameSpatial.evidence,
      });
    } else {
      const nameMatch =
        searchText.match(/(?:full\s*name|(?<!father['’s\s]*)(?<!mother['’s\s]*)\bname)\s*[：:\-]?\s*([A-Za-z\s\.\,\'\-]+?)(?=\n|\r|dob|date|gender|year|address|s\/o|d\/o|$)/i) ||
        searchText.match(/(?:government\s*of\s*india|unique\s*identification\s*authority\s*of\s*india)\s*\n+\s*([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)+)/i);

      if (nameMatch?.[1] && parseName(nameMatch[1])) {
        candidates.push({
          fieldName: 'full_name',
          rawValue: parseName(nameMatch[1])!,
          contextHint: nameMatch[0].trim(),
        });
      } else {
        // Real Aadhaar / PAN layout without "Name:" label: check 1-3 rows above DOB / YOB / Gender
        let matchedAboveDob = false;
        for (let r = 1; r < spatialRows.length; r++) {
          const row = spatialRows[r]!;
          if (/(?:dob|date\s*of\s*birth|year\s*of\s*birth|\byob\b|\/dob)/i.test(row.text)) {
            for (let up = r - 1; up >= Math.max(0, r - 3); up--) {
              const candRow = spatialRows[up]!;
              const val = parseName(candRow.text);
              if (val && val.split(/\s+/).length >= 2) {
                candidates.push({
                  fieldName: 'full_name',
                  rawValue: val,
                  contextHint: candRow.text,
                  preferredPage: candRow.pageNumber,
                  preferredBbox: candRow.items[0]?.bbox,
                  sourceEvidenceOverride: candRow.text,
                });
                matchedAboveDob = true;
                break;
              }
            }
            break;
          }
        }
        if (!matchedAboveDob) {
          const textLines = searchText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
          for (let i = 1; i < textLines.length; i++) {
            if (/(?:dob|date\s*of\s*birth|year\s*of\s*birth|\byob\b|\/dob)/i.test(textLines[i]!)) {
              for (let up = i - 1; up >= Math.max(0, i - 3); up--) {
                const val = parseName(textLines[up]!);
                if (val && val.split(/\s+/).length >= 2) {
                  candidates.push({
                    fieldName: 'full_name',
                    rawValue: val,
                    contextHint: textLines[up]!,
                  });
                  break;
                }
              }
              break;
            }
          }
        }
      }
    }

    // 3. Date of Birth (supports DOB, DateofBirth, Year of Birth)
    const dobSpatial = findValueBySpatialLabels(
      spatialRows,
      [/(?:date\s*of\s*birth|\bdob\b|birth\s*date|year\s*of\s*birth|\byob\b)/i],
      (txt) => {
        const m = txt.match(/(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4}|\d{1,2}\s+[A-Za-z]+\s+\d{4}|\d{4})/);
        return m?.[1] ? m[1].trim() : null;
      },
      { checkBelow: true, checkAbove: false, maxRightGap: 0.4 }
    );

    if (dobSpatial) {
      candidates.push({
        fieldName: 'date_of_birth',
        rawValue: dobSpatial.value,
        contextHint: dobSpatial.evidence,
        preferredPage: dobSpatial.pageNumber,
        preferredBbox: dobSpatial.bbox,
        sourceEvidenceOverride: dobSpatial.evidence,
      });
    } else {
      const dobMatch =
        searchText.match(/(?:dob|date\s*of\s*birth|birth\s*date)\s*[：:\-]?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/i) ||
        searchText.match(/(?:year\s*of\s*birth|yob)\s*[：:\-]?\s*(\d{4})/i);
      if (dobMatch?.[1]) {
        candidates.push({
          fieldName: 'date_of_birth',
          rawValue: dobMatch[1].trim(),
          contextHint: dobMatch[0].trim(),
        });
      }
    }

    // 4. Gender
    const genderMatch =
      searchText.match(/\b(male|female|transgender)\b/i) ||
      searchText.match(/(?:gender|sex)\s*[：:\-]?\s*([A-Za-z]+)/i);
    if (genderMatch?.[1]) {
      const g = genderMatch[1].toUpperCase();
      candidates.push({
        fieldName: 'gender',
        rawValue: g.startsWith('F') ? 'FEMALE' : g.startsWith('T') ? 'TRANSGENDER' : 'MALE',
        contextHint: genderMatch[0].trim(),
      });
    }

    // 5. Address
    const addressMatch = searchText.match(
      /(?:address|residence)\s*[：:\-]?\s*([A-Za-z0-9 \t\,\.\-\/\#]+?)(?=\r?\n|\bpin\b|\bpincode\b|\buidai\b|\d{4}[ \t]+\d{4}[ \t]+\d{4}|$)/i
    );
    if (addressMatch?.[1]) {
      candidates.push({
        fieldName: 'address',
        rawValue: addressMatch[1].trim(),
        contextHint: addressMatch[0].trim(),
      });
    }

    return candidates;
  }
}
