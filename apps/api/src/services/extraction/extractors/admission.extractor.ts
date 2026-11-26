import type { ICategoryExtractor, ExtractorContext, RawFieldCandidate } from './base.extractor.js';

export class AdmissionExtractor implements ICategoryExtractor {
  extract(context: ExtractorContext): RawFieldCandidate[] {
    const { fullText } = context;
    const candidates: RawFieldCandidate[] = [];

    // 1. Student Name
    const nameMatch =
      fullText.match(/(?:student(?:\s*name)?|name\s*of\s*student|admitted\s*student|name)\s*[:\-]?\s*([A-Za-z\s\.\,\'\-]+?)(?=\n|\r|enroll|reg|course|fee|$)/i);
    if (nameMatch && nameMatch[1]) {
      candidates.push({
        fieldName: 'student_name',
        rawValue: nameMatch[1].trim(),
        contextHint: nameMatch[0].trim(),
      });
    }

    // 2. Enrollment / Admission Number
    const enrollMatch =
      fullText.match(/(?:enrollment(?:\s*no\.?|\s*number)?|admission(?:\s*no\.?|\s*number)?|application\s*no\.?)\s*[:\-]?\s*([A-Za-z0-9\-\/]+)/i);
    if (enrollMatch && enrollMatch[1]) {
      candidates.push({
        fieldName: 'enrollment_number',
        rawValue: enrollMatch[1].trim(),
        contextHint: enrollMatch[0].trim(),
      });
    }

    // 3. College / Institute Name
    const collegeMatch =
      fullText.match(/(?:college(?:\s*of)?|institute(?:\s*of)?|university(?:\s*of)?)\s*[:\-]?\s*([A-Za-z0-9\s\,\.\-]+?)(?=\n|\r|department|address|fee|$)/i);
    if (collegeMatch && (collegeMatch[1] || collegeMatch[0])) {
      candidates.push({
        fieldName: 'college_name',
        rawValue: (collegeMatch[1] || collegeMatch[0]).trim(),
        contextHint: collegeMatch[0].trim(),
      });
    }

    // 4. Course / Degree Name
    const courseMatch =
      fullText.match(/(?:course|program|degree|branch)\s*[:\-]?\s*([A-Za-z0-9\s\.\,\(\)\-]+?)(?=\n|\r|semester|year|fee|$)/i) ||
      fullText.match(/\b(b\.?tech|m\.?tech|b\.?sc|m\.?sc|b\.?a|m\.?a|b\.?com|m\.?com|bca|mca|bba|mba|phd)\b/i);
    if (courseMatch && (courseMatch[1] || courseMatch[0])) {
      candidates.push({
        fieldName: 'course_name',
        rawValue: (courseMatch[1] || courseMatch[0]).trim(),
        contextHint: courseMatch[0].trim(),
      });
    }

    // 5. Fee Paid Amount
    const feeMatch =
      fullText.match(/(?:fee(?:\s*paid|\s*amount)?|amount\s*paid|total\s*fee|tuition\s*fee)\s*[:\-]?\s*(?:rs\.?|inr|₹)?\s*([0-9\,]+(?:\.[0-9]+)?)/i);
    if (feeMatch && feeMatch[1]) {
      candidates.push({
        fieldName: 'fee_paid_amount',
        rawValue: feeMatch[1].trim(),
        contextHint: feeMatch[0].trim(),
      });
    }

    return candidates;
  }
}
