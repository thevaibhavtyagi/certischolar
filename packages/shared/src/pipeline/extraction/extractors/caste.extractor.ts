import type { ICategoryExtractor, ExtractorContext, RawFieldCandidate } from './base.extractor.js';
import {
  buildSpatialRows,
  cleanHonorificSpacing,
  findValueBySpatialLabels,
} from '../spatial-helper.js';

export class CasteExtractor implements ICategoryExtractor {
  extract(context: ExtractorContext): RawFieldCandidate[] {
    const { fullText, pages } = context;
    const candidates: RawFieldCandidate[] = [];

    const spatialRows = buildSpatialRows(pages);
    const orderedText =
      spatialRows.length > 0 ? spatialRows.map((r) => r.text).join('\n') : fullText;
    const searchText = `${orderedText}\n${fullText}`;

    // 1. Candidate Name
    const parseName = (raw: string): string | null => {
      const cleaned = cleanHonorificSpacing(raw)
        .replace(/^(?:shri|smt|kumari|mr\.?|ms\.?)\s+/i, '')
        .replace(/\b(?:s\/o|d\/o|w\/o|son\s*of|daughter\s*of|caste|belongs|community).*$/i, '')
        .trim();
      return cleaned.length >= 3 && cleaned.length <= 55 ? cleaned : null;
    };

    const nameSpatial = findValueBySpatialLabels(
      spatialRows,
      [
        /(?:candidate(?:'s)?\s*name|name\s*of\s*(?:the\s*)?candidate|this\s*is\s*(?:to\s*)?certif(?:y|ied)\s*(?:that)?)/i,
      ],
      parseName
    );

    if (nameSpatial) {
      candidates.push({
        fieldName: 'candidate_name',
        rawValue: nameSpatial.value,
        contextHint: nameSpatial.evidence,
        preferredPage: nameSpatial.pageNumber,
        preferredBbox: nameSpatial.bbox,
        sourceEvidenceOverride: nameSpatial.evidence,
      });
    } else {
      const nameMatch = searchText.match(
        /(?:candidate(?:'s)?\s*name|name\s*of\s*candidate|certif(?:y|ied)\s*(?:that)?\s*(?:shri|smt|kumari)?)\s*[：:\-]?\s*([A-Za-z\s\.\,\'\-]+?)(?=\n|\r|s\/o|d\/o|caste|belongs|$)/i
      );
      if (nameMatch?.[1]) {
        candidates.push({
          fieldName: 'candidate_name',
          rawValue: parseName(nameMatch[1]) || nameMatch[1].trim(),
          contextHint: nameMatch[0].trim(),
        });
      }
    }

    // 2. Category (SC/ST/OBC/EWS - supports spaceless OCR like ScheduledCaste / NonCreamyLayer)
    const categoryMatch = searchText.match(
      /\b(scheduled\s*caste|scheduled\s*tribe|other\s*backward\s*class(?:es)?|non\s*[-\s]*creamy\s*layer|economically\s*weaker\s*section|obc[-\s]*ncl|\bsc\b|\bst\b|\bobc\b|\bews\b)\b/i
    );
    if (categoryMatch?.[1]) {
      const cat = categoryMatch[1].toUpperCase().replace(/\s+/g, '');
      let normalizedCat = 'GENERAL';
      if (cat.includes('SC') || cat.includes('SCHEDULEDCASTE')) normalizedCat = 'SC';
      else if (cat.includes('ST') || cat.includes('SCHEDULEDTRIBE')) normalizedCat = 'ST';
      else if (cat.includes('OBC') || cat.includes('OTHERBACKWARD') || cat.includes('CREAMYLAYER')) normalizedCat = 'OBC';
      else if (cat.includes('EWS') || cat.includes('ECONOMICALLYWEAKER')) normalizedCat = 'EWS';

      candidates.push({
        fieldName: 'category',
        rawValue: normalizedCat,
        contextHint: categoryMatch[0].trim(),
      });
    }

    // 3. Caste / Sub-Caste Name
    const casteMatch = searchText.match(
      /(?:sub\s*[-\s]*caste|caste|community|tribe)\s*[：:\-]?\s*([A-Za-z\s]{3,40}?)(?=\n|\r|which\s*is|under|recognized|$)/i
    );
    if (casteMatch?.[1]) {
      candidates.push({
        fieldName: 'caste_name',
        rawValue: casteMatch[1].trim(),
        contextHint: casteMatch[0].trim(),
      });
    }

    // 4. Certificate Number
    const certSpatial = findValueBySpatialLabels(
      spatialRows,
      [/(?:certificate\s*(?:no\.?|num(?:ber)?|id)|cert\.?\s*no\.?|application\s*no\.?)/i],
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
        /(?:certificate\s*(?:no\.?|num(?:ber)?)|cert\s*no\.?|application\s*no\.?)\s*[：:\-]?\s*([A-Za-z0-9\-\/]+)/i
      );
      if (certMatch?.[1]) {
        candidates.push({
          fieldName: 'certificate_number',
          rawValue: certMatch[1].trim(),
          contextHint: certMatch[0].trim(),
        });
      }
    }

    // 5. Issuing District / State
    const districtMatch = searchText.match(
      /(?:district|state|issued\s*at)\s*[：:\-]?\s*([A-Za-z\s]{3,40}?)(?=\n|\r|dated|pin|$)/i
    );
    if (districtMatch?.[1]) {
      candidates.push({
        fieldName: 'issuing_district',
        rawValue: districtMatch[1].trim(),
        contextHint: districtMatch[0].trim(),
      });
    }

    return candidates;
  }
}
