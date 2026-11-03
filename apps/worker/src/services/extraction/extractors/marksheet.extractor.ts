import type { ICategoryExtractor, ExtractorContext, RawFieldCandidate } from './base.extractor.js';

export class MarksheetExtractor implements ICategoryExtractor {
  extract(context: ExtractorContext): RawFieldCandidate[] {
    const { fullText } = context;
    const candidates: RawFieldCandidate[] = [];

    // 1. Candidate Name
    const nameMatch =
      fullText.match(/(?:candidate(?:'s)?\s*name|student(?:\s*name)?|name\s*of\s*candidate|this\s*is\s*to\s*certify\s*that|candidate)\s*[:\-]\s*([A-Za-z\s\.\,\'\-]+?)(?=\n|\r|roll|father|mother|reg|$)/i) ||
      fullText.match(/(?:certify\s*that)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/);
    if (nameMatch && nameMatch[1]) {
      candidates.push({
        fieldName: 'candidate_name',
        rawValue: nameMatch[1].trim(),
        contextHint: nameMatch[0].trim(),
      });
    }

    // 2. Roll Number
    const rollMatch =
      fullText.match(/(?:roll\s*(?:no\.?|num(?:ber)?)|reg(?:istration)?\s*(?:no\.?|num(?:ber)?)|enrollment\s*no\.?)\s*[:\-]?\s*([A-Za-z0-9\-\/]+)/i);
    if (rollMatch && rollMatch[1]) {
      candidates.push({
        fieldName: 'roll_number',
        rawValue: rollMatch[1].trim(),
        contextHint: rollMatch[0].trim(),
      });
    }

    // 3. Institution / Board Name
    const boardMatch =
      fullText.match(/(?:central\s*board\s*of\s*secondary\s*education|cbse|council\s*for\s*the\s*indian\s*school\s*certificate|cisce|icse|isc|board\s*of\s*high\s*school|state\s*board|university\s*of\s*[A-Za-z\s]+|institute\s*of\s*[A-Za-z\s]+|school\s*name\s*[:\-]\s*[A-Za-z0-9\s]+)/i);
    if (boardMatch && boardMatch[0]) {
      candidates.push({
        fieldName: 'institution_name',
        rawValue: boardMatch[0].trim(),
        contextHint: boardMatch[0].trim(),
      });
    }

    // 4. Examination Year
    const yearMatch =
      fullText.match(/(?:year\s*of\s*passing|passing\s*year|examination\s*year|exam\s*year|session)\s*[:\-]?\s*(\d{4}(?:\s*-\s*\d{2,4})?)/i) ||
      fullText.match(/(?:examination|exam)\s*(?:held\s*in|of)?\s*(\d{4})/i) ||
      fullText.match(/\b(20[0-2][0-9]|19[8-9][0-9])\b/);
    if (yearMatch && (yearMatch[1] || yearMatch[0])) {
      const yr = (yearMatch[1] || yearMatch[0]).trim();
      candidates.push({
        fieldName: 'examination_year',
        rawValue: yr,
        contextHint: yearMatch[0].trim(),
      });
    }

    // 5. Total Marks Obtained & Maximum Marks
    const ratioMatch =
      fullText.match(/(?:total|grand\s*total|aggregate|marks\s*obtained)?\s*[:\-]?\s*(\d{2,4})\s*(?:\/|\s*out\s*of\s*)\s*(\d{2,4})/i);

    const tableTotalMatch =
      fullText.match(/Total\s*(?:\n|\r\n|\s+)\s*(\d{2,4})\s*(?:\n|\r\n|\s+)\s*(\d{2,4})/i);

    if (ratioMatch && ratioMatch[1] && ratioMatch[2]) {
      candidates.push({
        fieldName: 'total_marks_obtained',
        rawValue: ratioMatch[1].trim(),
        contextHint: ratioMatch[0].trim(),
      });
      candidates.push({
        fieldName: 'maximum_marks',
        rawValue: ratioMatch[2].trim(),
        contextHint: ratioMatch[0].trim(),
      });
    } else if (tableTotalMatch && tableTotalMatch[1] && tableTotalMatch[2]) {
      const n1 = parseInt(tableTotalMatch[1], 10);
      const n2 = parseInt(tableTotalMatch[2], 10);
      const maxM = Math.max(n1, n2);
      const obtM = Math.min(n1, n2);
      candidates.push({
        fieldName: 'total_marks_obtained',
        rawValue: String(obtM),
        contextHint: tableTotalMatch[0].trim(),
      });
      candidates.push({
        fieldName: 'maximum_marks',
        rawValue: String(maxM),
        contextHint: tableTotalMatch[0].trim(),
      });
    } else {
      const obtainedMatch = fullText.match(/(?:total\s*(?:marks)?\s*obtained|grand\s*total|marks\s*obtained|total\s*marks)\s*[:\-]?\s*(\d{2,4})/i);
      if (obtainedMatch && obtainedMatch[1]) {
        candidates.push({
          fieldName: 'total_marks_obtained',
          rawValue: obtainedMatch[1].trim(),
          contextHint: obtainedMatch[0].trim(),
        });
      }

      const maxMatch = fullText.match(/(?:maximum\s*marks|max(?:\.|\s*marks)?|total\s*max\s*marks)\s*[:\-]?\s*(\d{2,4})/i);
      if (maxMatch && maxMatch[1]) {
        candidates.push({
          fieldName: 'maximum_marks',
          rawValue: maxMatch[1].trim(),
          contextHint: maxMatch[0].trim(),
        });
      }
    }

    // 6. Percentage
    const percentageMatch =
      fullText.match(/(?:percentage|percent| aggregate\s*\%|marks\s*\%)\s*[:\-]?\s*(\d{1,3}(?:\.\d{1,2})?)\s*\%?/i);
    if (percentageMatch && percentageMatch[1]) {
      candidates.push({
        fieldName: 'percentage',
        rawValue: percentageMatch[1].trim(),
        contextHint: percentageMatch[0].trim(),
      });
    }

    // 7. Division / Grade
    const gradeMatch =
      fullText.match(/(?:overall\s*grade|final\s*grade|grade)\s*[:\-]?\s*([A-F][\+\-]?|Pass|First|Second|Third|Distinction)/i);
    const divisionMatch =
      fullText.match(/(?:division|div)\s*[:\-]?\s*([A-Za-z0-9\+\-]+(?:\s*division)?)/i);

    if (gradeMatch && gradeMatch[1]) {
      candidates.push({
        fieldName: 'division_or_grade',
        rawValue: gradeMatch[1].trim(),
        contextHint: gradeMatch[0].trim(),
      });
    } else if (divisionMatch && divisionMatch[1]) {
      candidates.push({
        fieldName: 'division_or_grade',
        rawValue: divisionMatch[1].trim(),
        contextHint: divisionMatch[0].trim(),
      });
    }

    return candidates;
  }
}
