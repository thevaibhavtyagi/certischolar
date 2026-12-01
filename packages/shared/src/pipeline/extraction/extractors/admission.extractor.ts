import type { ICategoryExtractor, ExtractorContext, RawFieldCandidate } from './base.extractor.js';
import {
  buildSpatialRows,
  cleanHonorificSpacing,
  findValueBySpatialLabels,
} from '../spatial-helper.js';

export class AdmissionExtractor implements ICategoryExtractor {
  extract(context: ExtractorContext): RawFieldCandidate[] {
    const { fullText, pages } = context;
    const candidates: RawFieldCandidate[] = [];

    const spatialRows = buildSpatialRows(pages);
    const orderedText =
      spatialRows.length > 0 ? spatialRows.map((r) => r.text).join('\n') : fullText;
    const searchText = `${orderedText}\n${fullText}`;

    // 1. Student Name
    const nameSpatial = findValueBySpatialLabels(
      spatialRows,
      [/(?:student(?:\s*name)?|name\s*of\s*(?:the\s*)?student|admitted\s*student|name)/i],
      (txt) => {
        const cleaned = cleanHonorificSpacing(txt)
          .replace(/\b(?:enroll|reg|course|fee|branch|semester).*$/i, '')
          .trim();
        return cleaned.length >= 3 && cleaned.length <= 55 ? cleaned : null;
      }
    );
    if (nameSpatial) {
      candidates.push({
        fieldName: 'student_name',
        rawValue: nameSpatial.value,
        contextHint: nameSpatial.evidence,
        preferredPage: nameSpatial.pageNumber,
        preferredBbox: nameSpatial.bbox,
        sourceEvidenceOverride: nameSpatial.evidence,
      });
    } else {
      const nameMatch = searchText.match(
        /(?:student(?:\s*name)?|name\s*of\s*student|admitted\s*student|name)\s*[：:\-]?\s*([A-Za-z\s\.\,\'\-]+?)(?=\n|\r|enroll|reg|course|fee|$)/i
      );
      if (nameMatch?.[1]) {
        candidates.push({
          fieldName: 'student_name',
          rawValue: nameMatch[1].trim(),
          contextHint: nameMatch[0].trim(),
        });
      }
    }

    // 2. Enrollment / Admission Number
    const enrollSpatial = findValueBySpatialLabels(
      spatialRows,
      [/(?:enrol(?:l)?ment(?:\s*no\.?|\s*number)?|admission(?:\s*no\.?|\s*number)?|receipt\s*no\.?|application\s*no\.?)/i],
      (txt) => {
        const m = txt.match(/^([A-Za-z0-9\-\/]{4,24})/);
        return m?.[1] && /\d/.test(m[1]) ? m[1] : null;
      }
    );
    if (enrollSpatial) {
      candidates.push({
        fieldName: 'enrollment_number',
        rawValue: enrollSpatial.value,
        contextHint: enrollSpatial.evidence,
        preferredPage: enrollSpatial.pageNumber,
        preferredBbox: enrollSpatial.bbox,
        sourceEvidenceOverride: enrollSpatial.evidence,
      });
    } else {
      const enrollMatch = searchText.match(
        /(?:enrol(?:l)?ment(?:\s*no\.?|\s*number)?|admission(?:\s*no\.?|\s*number)?|application\s*no\.?)\s*[：:\-]?\s*([A-Za-z0-9\-\/]+)/i
      );
      if (enrollMatch?.[1]) {
        candidates.push({
          fieldName: 'enrollment_number',
          rawValue: enrollMatch[1].trim(),
          contextHint: enrollMatch[0].trim(),
        });
      }
    }

    // 3. College / Institute Name
    const collegeMatch = searchText.match(
      /(?:college(?:\s*of)?|institute(?:\s*of)?|university(?:\s*of)?)\s*[：:\-]?\s*([A-Za-z0-9\s\,\.\-]+?)(?=\n|\r|department|address|fee|$)/i
    );
    if (collegeMatch && (collegeMatch[1] || collegeMatch[0])) {
      candidates.push({
        fieldName: 'college_name',
        rawValue: (collegeMatch[1] || collegeMatch[0]).trim(),
        contextHint: collegeMatch[0].trim(),
      });
    }

    // 4. Course / Degree Name
    const courseMatch =
      searchText.match(/(?:course|program|programme|degree|branch)\s*[：:\-]?\s*([A-Za-z0-9\s\.\,\(\)\-\&]+?)(?=\n|\r|semester|year|fee|$)/i) ||
      searchText.match(/\b(b\.?tech|m\.?tech|b\.?e\.?|b\.?sc|m\.?sc|b\.?a|m\.?a|b\.?com|m\.?com|bca|mca|bba|mba|mbbs|b\.?pharm|phd)\b/i);
    if (courseMatch && (courseMatch[1] || courseMatch[0])) {
      candidates.push({
        fieldName: 'course_name',
        rawValue: (courseMatch[1] || courseMatch[0]).trim(),
        contextHint: courseMatch[0].trim(),
      });
    }

    // 5. Fee Paid Amount
    const feeSpatial = findValueBySpatialLabels(
      spatialRows,
      [/(?:total\s*fee\s*paid|fee(?:\s*paid|\s*amount)?|amount\s*paid|total\s*fee|tuition\s*fee)/i],
      (txt) => {
        const m = txt.match(/(?:rs\.?|inr|\u20B9)?\s*([0-9][0-9\,]*(?:\.[0-9]+)?)/i);
        return m?.[1] ? m[1].trim() : null;
      }
    );
    if (feeSpatial) {
      candidates.push({
        fieldName: 'fee_paid_amount',
        rawValue: feeSpatial.value,
        contextHint: feeSpatial.evidence,
        preferredPage: feeSpatial.pageNumber,
        preferredBbox: feeSpatial.bbox,
        sourceEvidenceOverride: feeSpatial.evidence,
      });
    } else {
      const feeMatch = searchText.match(
        /(?:fee(?:\s*paid|\s*amount)?|amount\s*paid|total\s*fee|tuition\s*fee)\s*[：:\-]?\s*(?:rs\.?|inr|\u20B9)?\s*([0-9\,]+(?:\.[0-9]+)?)/i
      );
      if (feeMatch?.[1]) {
        candidates.push({
          fieldName: 'fee_paid_amount',
          rawValue: feeMatch[1].trim(),
          contextHint: feeMatch[0].trim(),
        });
      }
    }

    return candidates;
  }
}
