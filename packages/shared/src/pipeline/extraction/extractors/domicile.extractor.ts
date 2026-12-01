import type { ICategoryExtractor, ExtractorContext, RawFieldCandidate } from './base.extractor.js';
import {
  buildSpatialRows,
  cleanHonorificSpacing,
  findValueBySpatialLabels,
} from '../spatial-helper.js';

const INDIAN_STATES_AND_UTS =
  /\b(Andhra\s*Pradesh|Arunachal\s*Pradesh|Assam|Bihar|Chhattisgarh|Goa|Gujarat|Haryana|Himachal\s*Pradesh|Jharkhand|Karnataka|Kerala|Madhya\s*Pradesh|Maharashtra|Manipur|Meghalaya|Mizoram|Nagaland|Odisha|Punjab|Rajasthan|Sikkim|Tamil\s*Nadu|Telangana|Tripura|Uttar\s*Pradesh|Uttarakhand|West\s*Bengal|Delhi|NCT\s*of\s*Delhi|Jammu\s*(?:&|and)\s*Kashmir|Ladakh|Chandigarh|Puducherry)\b/i;

export class DomicileExtractor implements ICategoryExtractor {
  extract(context: ExtractorContext): RawFieldCandidate[] {
    const { fullText, pages } = context;
    const candidates: RawFieldCandidate[] = [];

    const spatialRows = buildSpatialRows(pages);
    const orderedText =
      spatialRows.length > 0 ? spatialRows.map((r) => r.text).join('\n') : fullText;
    const searchText = `${orderedText}\n${fullText}`;

    // 1. Resident Name
    const parseName = (raw: string): string | null => {
      const cleaned = cleanHonorificSpacing(raw)
        .replace(/^(?:shri|smt|kumari|mr\.?|ms\.?)\s+/i, '')
        .replace(/\b(?:s\/o|d\/o|w\/o|resident\s*of|residing|domicile).*$/i, '')
        .trim();
      return cleaned.length >= 3 && cleaned.length <= 55 ? cleaned : null;
    };

    const nameSpatial = findValueBySpatialLabels(
      spatialRows,
      [/(?:resident(?:\s*name)?|this\s*is\s*(?:to\s*)?certif(?:y|ied)\s*(?:that)?|name)/i],
      parseName
    );
    if (nameSpatial) {
      candidates.push({
        fieldName: 'resident_name',
        rawValue: nameSpatial.value,
        contextHint: nameSpatial.evidence,
        preferredPage: nameSpatial.pageNumber,
        preferredBbox: nameSpatial.bbox,
        sourceEvidenceOverride: nameSpatial.evidence,
      });
    } else {
      const nameMatch = searchText.match(
        /(?:resident(?:\s*name)?|certif(?:y|ied)\s*(?:that)?\s*(?:shri|smt|kumari)?|name)\s*[：:\-]?\s*([A-Za-z\s\.\,\'\-]+?)(?=\n|\r|s\/o|d\/o|resident\s*of|domicile|$)/i
      );
      if (nameMatch?.[1]) {
        candidates.push({
          fieldName: 'resident_name',
          rawValue: parseName(nameMatch[1]) || nameMatch[1].trim(),
          contextHint: nameMatch[0].trim(),
        });
      }
    }

    // 2. Domicile State
    const stateMatch =
      searchText.match(/(?:domicile\s*(?:state|of)|resident\s*of\s*(?:state\s*of)?|state\s*of)\s*([A-Za-z\s]{3,35}?)(?=\n|\r|since|for\s*the|district|$)/i) ||
      searchText.match(/(?:government\s*of)\s*([A-Za-z\s]{3,35}?)(?=\n|\r|department|office)/i) ||
      searchText.match(INDIAN_STATES_AND_UTS);
    if (stateMatch && (stateMatch[1] || stateMatch[0])) {
      candidates.push({
        fieldName: 'domicile_state',
        rawValue: (stateMatch[1] || stateMatch[0]).trim(),
        contextHint: stateMatch[0].trim(),
      });
    }

    // 3. Certificate Number
    const certSpatial = findValueBySpatialLabels(
      spatialRows,
      [/(?:certificate\s*(?:no\.?|num(?:ber)?|id)|cert\.?\s*no\.?|domicile\s*no\.?)/i],
      (txt) => {
        const m = txt.match(/^([A-Za-z0-9\-\/]{4,24})/);
        return m?.[1] && /\d/.test(m[1]) ? m[1] : null;
      }
    );
    if (certSpatial) {
      candidates.push({
        fieldName: 'certificate_number',
        rawValue: certSpatial.value,
        contextHint: certSpatial.evidence,
        preferredPage: certSpatial.pageNumber,
        preferredBbox: certSpatial.bbox,
        sourceEvidenceOverride: certSpatial.evidence,
      });
    } else {
      const certMatch = searchText.match(
        /(?:certificate\s*(?:no\.?|num(?:ber)?)|cert\s*no\.?|domicile\s*no\.?)\s*[：:\-]?\s*([A-Za-z0-9\-\/]+)/i
      );
      if (certMatch?.[1]) {
        candidates.push({
          fieldName: 'certificate_number',
          rawValue: certMatch[1].trim(),
          contextHint: certMatch[0].trim(),
        });
      }
    }

    // 4. Issue Date
    const dateSpatial = findValueBySpatialLabels(
      spatialRows,
      [/(?:date\s*of\s*issue|issue\s*date|dated|(?<![a-z])date\b)/i],
      (txt) => {
        const m = txt.match(/(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/);
        return m?.[1] ? m[1].trim() : null;
      }
    );
    if (dateSpatial) {
      candidates.push({
        fieldName: 'issue_date',
        rawValue: dateSpatial.value,
        contextHint: dateSpatial.evidence,
        preferredPage: dateSpatial.pageNumber,
        preferredBbox: dateSpatial.bbox,
        sourceEvidenceOverride: dateSpatial.evidence,
      });
    } else {
      const dateMatch = searchText.match(
        /(?:date\s*of\s*issue|issue\s*date|dated|\bdate\b)\s*[：:\-]?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/i
      );
      if (dateMatch?.[1]) {
        candidates.push({
          fieldName: 'issue_date',
          rawValue: dateMatch[1].trim(),
          contextHint: dateMatch[0].trim(),
        });
      }
    }

    return candidates;
  }
}
