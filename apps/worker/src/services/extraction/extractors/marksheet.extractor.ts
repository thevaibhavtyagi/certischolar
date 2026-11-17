import type { ICategoryExtractor, ExtractorContext, RawFieldCandidate } from './base.extractor.js';

// Word-to-number dictionary for Indian marksheet TOTAL IN WORDS column
const WORD_NUMS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100,
  twentyone: 21, twentytwo: 22, twentythree: 23, twentyfour: 24, twentyfive: 25, twentysix: 26, twentyseven: 27, twentyeight: 28, twentynine: 29,
  thirtyone: 31, thirtytwo: 32, thirtythree: 33, thirtyfour: 34, thirtyfive: 35, thirtysix: 36, thirtyseven: 37, thirtyeight: 38, thirtynine: 39,
  fortyone: 41, fortytwo: 42, fortythree: 43, fortyfour: 44, fortyfive: 45, fortysix: 46, fortyseven: 47, fortyeight: 48, fortynine: 49,
  fiftyone: 51, fiftytwo: 52, fiftythree: 53, fiftyfour: 54, fiftyfive: 55, fiftysix: 56, fiftyseven: 57, fiftyeight: 58, fiftynine: 59,
  sixtyone: 61, sixtytwo: 62, sixtythree: 63, sixtyfour: 64, sixtyfive: 65, sixtysix: 66, sixtyseven: 67, sixtyeight: 68, sixtynine: 69,
  seventyone: 71, seventytwo: 72, seventythree: 73, seventyfour: 74, seventyfive: 75, seventysix: 76, seventyseven: 77, seventyeight: 78, seventynine: 79,
  eightyone: 81, eightytwo: 82, eightythree: 83, eightyfour: 84, eightyfive: 85, eightysix: 86, eightyseven: 87, eightyeight: 88, eightynine: 89,
  ninetyone: 91, ninetytwo: 92, ninetythree: 93, ninetyfour: 94, ninetyfive: 95, ninetysix: 96, ninetyseven: 97, ninetyeight: 98, ninetynine: 99,
};

function parseWordNumber(text: string): number | null {
  if (!text) return null;
  const clean = text.toLowerCase().replace(/[^a-z\s]/g, ' ').trim();
  if (WORD_NUMS[clean] !== undefined) return WORD_NUMS[clean];

  // Try splitting by space: e.g. "FIFTY SEVEN"
  const parts = clean.split(/\s+/).filter(Boolean);
  let total = 0;
  for (const p of parts) {
    if (WORD_NUMS[p] !== undefined) {
      total += WORD_NUMS[p];
    } else {
      return null;
    }
  }
  return total > 0 && total <= 100 ? total : null;
}

export class MarksheetExtractor implements ICategoryExtractor {
  extract(context: ExtractorContext): RawFieldCandidate[] {
    const { fullText, pages } = context;
    const candidates: RawFieldCandidate[] = [];
    const lines: string[] = fullText.split(/\r?\n/).map((l) => l.trim()).filter((l): l is string => Boolean(l));
    const ocrLines = pages && pages[0] && pages[0].lines ? pages[0].lines : [];

    // ==========================================
    // 1. CANDIDATE NAME
    // ==========================================
    let candName: string | null = null;
    let nameHint: string = '';

    // Pattern A: "SHRI / SUSHRI / श्री / सुश्री / KM. / KUMARI" prefix (MP, UP, Rajasthan, Bihar state boards)
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      if (/^(?:SHRI\s*[\/\\]\s*SUSHRI|SHRI|SUSHRI|श्री|सुश्री|KM\.?|KUMARI)\b/i.test(line)) {
        // May be on same line: "SHRI/SUSHRI CHOUNA YADAV"
        const sameMatch = line.match(/(?:SHRI\s*[\/\\]\s*SUSHRI|SHRI|SUSHRI|श्री|सुश्री|KM\.?|KUMARI)[\s\:\-\/]+([A-Za-z\s\.]{3,40})/i);
        if (sameMatch && sameMatch[1] && this.isValidPersonName(sameMatch[1].trim())) {
          candName = sameMatch[1].trim().toUpperCase();
          nameHint = line;
          break;
        }
        // Or on the line right after or next+1 line (skipping Hindi/labels like "WHOSE")
        for (let j = i + 1; j <= Math.min(i + 3, lines.length - 1); j++) {
          const next = lines[j];
          if (!next || /^(?:WHOSE|THAT|IS|NAME)$/i.test(next.trim())) continue;
          if (this.isValidPersonName(next)) {
            candName = next.toUpperCase();
            nameHint = next;
            break;
          }
        }
        if (candName) break;
      }
    }

    // Pattern B: "Name of Candidate" / "Candidate's Name" / "Student Name" / "Name :"
    if (!candName) {
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;
        if (/(?:candidate(?:'s)?\s*name|student(?:\s*name)?|name\s*of\s*(?:candidate|student|examinee))/i.test(line)) {
          // Same line: "Student Name : Vaibhav Tyagi" or "Name of Candidate: ARPIT KUMAR"
          const m = line.match(/(?:candidate(?:'s)?\s*name|student(?:\s*name)?|name\s*of\s*(?:candidate|student|examinee))\s*[：:\-]?\s*([A-Za-z\s\.]{3,40})/i);
          if (m && m[1] && this.isValidPersonName(m[1].trim())) {
            candName = m[1].trim().toUpperCase();
            nameHint = line;
            break;
          }
          // Check line before or line after
          if (i > 0) {
            const prev = lines[i - 1]?.replace(/^[：:\s\-]+/, '').trim();
            if (prev && this.isValidPersonName(prev)) {
              candName = prev.toUpperCase();
              nameHint = lines[i - 1]!;
              break;
            }
          }
          if (i + 1 < lines.length) {
            const next = lines[i + 1]?.replace(/^[：:\s\-]+/, '').trim();
            if (next && this.isValidPersonName(next)) {
              candName = next.toUpperCase();
              nameHint = lines[i + 1]!;
              break;
            }
          }
        }
      }
    }

    // Pattern C: "NAME" label where candidate name precedes: e.g. "ANKUR HARIKOO \n NAME"
    if (!candName) {
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;
        if (/^(?:NAME|CANDIDATE\s*NAME|STUDENT\s*NAME)$/i.test(line)) {
          if (i > 0) {
            const prev = lines[i - 1]?.replace(/^[：:\s\-]+/, '').trim();
            if (prev && this.isValidPersonName(prev)) {
              candName = prev.toUpperCase();
              nameHint = prev;
              break;
            }
          }
        }
      }
    }

    // Pattern D: "This is to certify that" pattern (CBSE, ICSE, Universities)
    if (!candName) {
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;
        if (/This\s+is\s+to\s+certify|certify\s+that|प्रमाणित\s*किया\s*जाता/i.test(line)) {
          // Line before
          if (i > 0) {
            const prev = lines[i - 1]?.replace(/^[：:\s\-]+/, '').trim();
            if (prev && this.isValidPersonName(prev)) {
              candName = prev.toUpperCase();
              nameHint = prev;
              break;
            }
          }
          // Line after
          if (i + 1 < lines.length) {
            const next = lines[i + 1]?.replace(/^[：:\s\-]+/, '').trim();
            if (next && this.isValidPersonName(next)) {
              candName = next.toUpperCase();
              nameHint = next;
              break;
            }
          }
          // Same line
          const m = line.match(/(?:This\s+is\s+to\s+certify(?:\s+that)?|certify\s+that)\s*[：:\-]?\s*([A-Za-z\s\.]{3,40})/i);
          if (m && m[1] && this.isValidPersonName(m[1].trim())) {
            candName = m[1].trim().toUpperCase();
            nameHint = line;
            break;
          }
        }
      }
    }

    // Pattern E: Line preceding Father's / Mother's Name (e.g. CHOUNA YADAV \n FATHERS/HUSBAND'SNAMEIS)
    if (!candName) {
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;
        if (/(?:father(?:'s)?|husband(?:'s)?|mother(?:'s)?)/i.test(line)) {
          if (i > 0) {
            const prev = lines[i - 1]?.replace(/^[：:\s\-]+/, '').trim();
            if (prev && this.isValidPersonName(prev)) {
              candName = prev.toUpperCase();
              nameHint = prev;
              break;
            }
          }
        }
      }
    }

    // Pattern F: Explicit Name: regex match
    if (!candName) {
      const nameMatch = fullText.match(
        /(?:candidate(?:'s)?\s*name|student(?:\s*name)?|name\s*of\s*(?:candidate|student|examinee)|(?<!(?:father|mother|guardian)[\s\'s]*)\bname)\s*[：:\-][^\S\r\n]*([A-Za-z0-9\.\,\'\-]+(?:[^\S\r\n]+[A-Za-z0-9\.\,\'\-]+)*)/i
      );
      if (nameMatch && nameMatch[1] && this.isValidPersonName(nameMatch[1].trim())) {
        candName = nameMatch[1].trim().toUpperCase();
        nameHint = nameMatch[0].trim();
      }
    }

    if (candName) {
      candidates.push({
        fieldName: 'candidate_name',
        rawValue: candName,
        contextHint: nameHint || candName,
      });
    }

    // ==========================================
    // 2. ROLL NUMBER / REGISTRATION NO
    // ==========================================
    let rollVal: string | null = null;
    let rollHint: string = '';

    // Strategy A: Spatial lookup (Table headers & horizontal row alignments)
    if (ocrLines && ocrLines.length > 5) {
      for (const labelLine of ocrLines) {
        if (!labelLine || !labelLine.text || !labelLine.bbox) continue;
        const text = labelLine.text.trim();
        const isHeader = /^(?:registration\s*no\.?|reg(?:n)?\.?\s*no\.?|roll\s*no\.?|roll\s*number|rollno|enrollment\s*no\.?|enrolment\s*no\.?|prn|seat\s*no\.?|usn|अनुक्रमांक)$/i.test(text);

        if (isHeader) {
          const lBox = labelLine.bbox;

          // 1. Look horizontally to the right on the same row: abs(y - label.y) < 0.02 and x >= label.x
          const rightTokens = ocrLines.filter((l) => {
            if (!l || !l.bbox || !l.text) return false;
            const isSameRow = Math.abs(l.bbox.y - lBox.y) < 0.022;
            const isRight = l.bbox.x >= lBox.x;
            const cleanDigits = l.text.replace(/^[：:\s\-]+/, '').trim();
            return isSameRow && isRight && /^[A-Za-z0-9\-\/]{6,16}$/.test(cleanDigits);
          });

          if (rightTokens.length > 0) {
            rightTokens.sort((a, b) => a.bbox.x - b.bbox.x);
            const first = rightTokens[0];
            if (first) {
              rollVal = first.text.replace(/^[：:\s\-]+/, '').trim();
              rollHint = first.text.trim();
              break;
            }
          }

          // 2. Look vertically below: y > label.y and close x (MP Board column layout)
          const belowTokens = ocrLines.filter((l) => {
            if (!l || !l.bbox || !l.text) return false;
            const isBelow = l.bbox.y > lBox.y && l.bbox.y < lBox.y + 0.15;
            const isAligned = Math.abs(l.bbox.x - lBox.x) < 0.12;
            const cleanDigits = l.text.replace(/^[：:\s\-]+/, '').trim();
            return isBelow && isAligned && /^[A-Za-z0-9\-\/]{6,16}$/.test(cleanDigits);
          });

          if (belowTokens.length > 0) {
            belowTokens.sort((a, b) => a.bbox.y - b.bbox.y);
            const firstBelow = belowTokens[0];
            if (firstBelow) {
              rollVal = firstBelow.text.replace(/^[：:\s\-]+/, '').trim();
              rollHint = firstBelow.text.trim();
              break;
            }
          }
        }
      }
    }

    // Strategy B: Explicit Roll / Registration Number in text (colon, full-width colon, hyphen)
    if (!rollVal) {
      const explicitRoll = fullText.match(
        /(?:registration\s*no\.?|reg(?:n)?\.?\s*no\.?|roll\s*no\.?|roll\s*num(?:ber)?|rollno\.?|r[o0i!|l]{2,4}\.?\s*no\.?|अनुक्रमांक|enrollment\s*no\.?|enrolment\s*no\.?|seat\s*no\.?|usn|prn)\s*[：:\.\-]?\s*([A-Za-z0-9\-\/]{6,16})/i
      );
      if (explicitRoll && explicitRoll[1] && /\d/.test(explicitRoll[1])) {
        rollVal = explicitRoll[1].trim();
        rollHint = explicitRoll[0].trim();
      }
    }

    // Strategy C: Roll / Registration label on adjacent lines
    if (!rollVal) {
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;
        const isRollLabel = /(?:registration\s*no\.?|reg(?:n)?\.?\s*no\.?|roll\s*(?:no\.?|num(?:ber)?)|r[o0i!|l]{2,4}\.?|अनुक्रमांक|rollno|enrollment\s*no\.?|enrolment\s*no\.?|seat\s*no\.?|usn|prn)/i.test(line);

        if (isRollLabel) {
          // Line before: e.g. "：12400485 \n Registration No." or "25181418 \n Roll No."
          if (i > 0) {
            const prev = lines[i - 1]?.replace(/^[：:\s\-]+/, '').trim();
            if (prev && /^[A-Za-z0-9\-\/]{6,16}$/.test(prev) && /\d/.test(prev)) {
              rollVal = prev;
              rollHint = lines[i - 1]!;
              break;
            }
          }
          // Line after: e.g. "Registration No. \n 12400485" or "RollNo. \n 7605424"
          if (i + 1 < lines.length) {
            const next = lines[i + 1]?.replace(/^[：:\s\-]+/, '').trim();
            if (next && /^[A-Za-z0-9\-\/]{6,16}$/.test(next) && /\d/.test(next)) {
              rollVal = next;
              rollHint = lines[i + 1]!;
              break;
            }
          }
          if (i + 2 < lines.length) {
            const next1 = lines[i + 1];
            const next2 = lines[i + 2]?.replace(/^[：:\s\-]+/, '').trim();
            if (next1 && next2 && /^[A-Za-z0-9\-\/]{6,16}$/.test(next2) && /^(?:no\.?|num(?:ber)?)$/i.test(next1)) {
              rollVal = next2;
              rollHint = lines[i + 2]!;
              break;
            }
          }
        }
      }
    }

    // Strategy D: Fallback to standalone PRN / Seat No / Enrollment
    if (!rollVal) {
      const regMatch = fullText.match(/(?:reg(?:istration)?\s*(?:no\.?|num(?:ber)?)|enrollment\s*no\.?|enrolment\s*no\.?|seat\s*no\.?)\s*[：:\-]?\s*([A-Za-z0-9\-\/]{6,16})/i);
      if (regMatch && regMatch[1] && /\d/.test(regMatch[1])) {
        rollVal = regMatch[1].trim();
        rollHint = regMatch[0].trim();
      }
    }

    if (rollVal) {
      candidates.push({
        fieldName: 'roll_number',
        rawValue: rollVal,
        contextHint: rollHint || rollVal,
      });
    }

    // ==========================================
    // 3. INSTITUTION / UNIVERSITY / BOARD NAME
    // ==========================================
    let boardVal: string | null = null;
    let boardHint: string = '';

    const textCleanNoSpaces = fullText.replace(/[\s\-\,\.]+/g, '').toLowerCase();

    // 1. Lovely Professional University / LPU
    if (
      textCleanNoSpaces.includes('lovelyprofessionaluniversity') ||
      textCleanNoSpaces.includes('ovelyrofessionalniversity') ||
      textCleanNoSpaces.includes('ovelyprofessionaluniversity') ||
      /lovely\s*professional\s*university|ovely\s*rofessional\s*niversity|\blpu\b/i.test(fullText)
    ) {
      boardVal = 'LOVELY PROFESSIONAL UNIVERSITY';
      boardHint = 'LOVELY PROFESSIONAL UNIVERSITY';
    } else if (textCleanNoSpaces.includes('boardofsecondaryeducationmadhyapradesh') || /madhya\s*pradesh[\s\S]{0,30}?board/i.test(fullText)) {
      boardVal = 'BOARD OF SECONDARY EDUCATION, MADHYA PRADESH';
      boardHint = 'BOARD OF SECONDARY EDUCATION';
    } else if (textCleanNoSpaces.includes('centralboardofsecondaryeducation') || /cbse/i.test(fullText)) {
      boardVal = 'CENTRAL BOARD OF SECONDARY EDUCATION';
      boardHint = 'CENTRAL BOARD OF SECONDARY EDUCATION';
    } else if (textCleanNoSpaces.includes('councilfortheindianschoolcertificate') || /cisce|icse|isc/i.test(fullText)) {
      boardVal = 'COUNCIL FOR THE INDIAN SCHOOL CERTIFICATE EXAMINATIONS';
      boardHint = 'COUNCIL FOR THE INDIAN SCHOOL CERTIFICATE';
    } else {
      // Known Universities & Institutes
      const knownUnivs = [
        { pattern: /delhi\s*university|university\s*of\s*delhi|\bdu\b/i, name: 'UNIVERSITY OF DELHI' },
        { pattern: /mumbai\s*university|university\s*of\s*mumbai/i, name: 'UNIVERSITY OF MUMBAI' },
        { pattern: /anna\s*university/i, name: 'ANNA UNIVERSITY' },
        { pattern: /dr\.?\s*a\.?p\.?j\.?\s*abdul\s*kalam|aktu|uptu/i, name: 'DR. A.P.J. ABDUL KALAM TECHNICAL UNIVERSITY' },
        { pattern: /visvesvaraya\s*technological\s*university|\bvtu\b/i, name: 'VISVESVARAYA TECHNOLOGICAL UNIVERSITY' },
        { pattern: /jawaharlal\s*nehru\s*technological\s*university|\bjntu\b/i, name: 'JAWAHARLAL NEHRU TECHNOLOGICAL UNIVERSITY' },
        { pattern: /amity\s*university/i, name: 'AMITY UNIVERSITY' },
        { pattern: /chandigarh\s*university|\bcu\b/i, name: 'CHANDIGARH UNIVERSITY' },
        { pattern: /manipal\s*academy|manipal\s*university|\bmahe\b/i, name: 'MANIPAL ACADEMY OF HIGHER EDUCATION' },
        { pattern: /vellore\s*institute\s*of\s*technology|\bvit\b/i, name: 'VELLORE INSTITUTE OF TECHNOLOGY' },
        { pattern: /birla\s*institute\s*of\s*technology|\bbits\s*pilani\b/i, name: 'BITS PILANI' },
        { pattern: /srm\s*institute|srm\s*university/i, name: 'SRM INSTITUTE OF SCIENCE AND TECHNOLOGY' },
        { pattern: /thapar\s*institute|thapar\s*university/i, name: 'THAPAR INSTITUTE OF ENGINEERING AND TECHNOLOGY' },
        { pattern: /calcutta\s*university|university\s*of\s*calcutta/i, name: 'UNIVERSITY OF CALCUTTA' },
        { pattern: /panjab\s*university/i, name: 'PANJAB UNIVERSITY' },
        { pattern: /pune\s*university|savitribai\s*phule/i, name: 'SAVITRIBAI PHULE PUNE UNIVERSITY' },
      ];

      for (const ku of knownUnivs) {
        if (ku.pattern.test(fullText)) {
          boardVal = ku.name;
          boardHint = ku.name;
          break;
        }
      }

      if (!boardVal) {
        const stateMatch = fullText.match(/(?:up|uttar\s*pradesh|bihar|rajasthan|maharashtra|karnataka|punjab|haryana|gujarat)\s*(?:state)?\s*board(?:\s*of\s*secondary\s*education)?/i);
        const univMatch = fullText.match(/(?:university\s*of\s*[A-Za-z\s]+|[A-Za-z\s]+(?:university|deemed\s*university|institute\s*of\s*technology)|institute\s*of\s*[A-Za-z\s]+)/i);
        const schoolMatch = fullText.match(/(?:school|college|vidyalaya|academy|institute|university)\s+(?:name\s*[：:\-]?\s*)?([A-Za-z0-9\s\,\.\-]{4,})(?=\n|\r|$)/i);

        if (stateMatch) {
          boardVal = stateMatch[0].trim();
          boardHint = stateMatch[0].trim();
        } else if (univMatch) {
          boardVal = univMatch[0].trim();
          boardHint = univMatch[0].trim();
        } else if (schoolMatch && schoolMatch[1]) {
          boardVal = schoolMatch[1].trim();
          boardHint = schoolMatch[0].trim();
        }
      }
    }

    if (boardVal) {
      candidates.push({
        fieldName: 'institution_name',
        rawValue: boardVal,
        contextHint: boardHint,
      });
    }

    // ==========================================
    // 4. EXAMINATION YEAR
    // ==========================================
    const yearMatch =
      fullText.match(/(?:year\s*of\s*passing|passing\s*year|examination\s*year|exam\s*year|session)\s*[：:\-]?\s*(\d{4}(?:\s*-\s*\d{2,4})?)/i) ||
      fullText.match(/(?:date\s*of\s*initial\s*registration\s*[：:\-]?\s*[A-Za-z]+,?\s*(\d{4}))/i) ||
      fullText.match(/(?:examination|exam)\s*(?:held\s*in|of)?\s*,?\s*(\d{4})/i) ||
      fullText.match(/\b(20[0-2][0-9]|19[8-9][0-9])\b/);

    if (yearMatch && (yearMatch[1] || yearMatch[0])) {
      const yr = (yearMatch[1] || yearMatch[0])!;
      candidates.push({
        fieldName: 'examination_year',
        rawValue: yr.trim(),
        contextHint: yearMatch[0]!.trim(),
      });
    }

    // ==========================================
    // 5. MARKS & PERCENTAGE ENGINE
    // ==========================================
    let obtainedMarks: number | null = null;
    let maximumMarks: number | null = null;
    let marksHint: string = '';

    // Approach 1: State Board Grand Total row (MP Board, UP Board, etc.)
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      if (/(?:grand\s*total|gran[do]\s*total|i\/?ord\s*total|ordtotal|महायोग|कुल\s*अंक)/i.test(line)) {
        const nearbyNums: number[] = [];
        for (let j = Math.max(0, i - 1); j <= Math.min(lines.length - 1, i + 3); j++) {
          const l = lines[j];
          if (!l) continue;
          const m = l.match(/\b(\d{2,4})\b/g);
          if (m) {
            for (const n of m) {
              const val = parseInt(n, 10);
              if (val >= 100 && val <= 3000) nearbyNums.push(val);
            }
          }
        }
        if (nearbyNums.length >= 2) {
          const maxVal = Math.max(...nearbyNums);
          const obtVal = Math.min(...nearbyNums);
          if (maxVal >= 100 && obtVal < maxVal && obtVal >= 50) {
            obtainedMarks = obtVal;
            maximumMarks = maxVal;
            marksHint = line;
            break;
          }
        }
      }
    }

    // Approach 2: Strict ratio match "Total Marks: 450 / 500" or "Grand Total: 450 out of 500"
    if (obtainedMarks === null || maximumMarks === null) {
      const strictRatioMatch = fullText.match(
        /(?:total(?:\s*marks)?(?:\s*obtained)?|grand\s*total|aggregate(?:\s*marks)?|marks\s*obtained)\s*[：:\-]?\s*(\d{2,4})\s*(?:\/|\s*out\s*of\s*)\s*(\d{2,4})/i
      );
      if (strictRatioMatch && strictRatioMatch[1] && strictRatioMatch[2]) {
        const o = parseInt(strictRatioMatch[1], 10);
        const m = parseInt(strictRatioMatch[2], 10);
        if (m >= 100) {
          obtainedMarks = o;
          maximumMarks = m;
          marksHint = strictRatioMatch[0].trim();
        }
      }
    }

    // Approach 3: Separate Total and Max fields
    if (obtainedMarks === null || maximumMarks === null) {
      const explicitObtained = fullText.match(
        /(?:total\s*(?:marks)?\s*obtained|grand\s*total|marks\s*obtained|total\s*marks(?!\s*in\s*words))\s*[：:\-]?\s*(\d{2,4})/i
      );
      const explicitMax = fullText.match(
        /(?:maximum\s*marks|max(?:\.|\s*marks)?|total\s*max\s*marks)\s*[：:\-]?\s*(\d{2,4})/i
      );
      if (explicitObtained && explicitObtained[1] && explicitMax && explicitMax[1]) {
        const o = parseInt(explicitObtained[1], 10);
        const m = parseInt(explicitMax[1], 10);
        if (m >= 100) {
          obtainedMarks = o;
          maximumMarks = m;
          marksHint = explicitObtained[0].trim();
        }
      }
    }

    // Approach 4: Subject-Wise Marksheet Aggregation (CBSE, ICSE & State Boards)
    if (obtainedMarks === null || maximumMarks === null) {
      const subjectTableResult = this.parseSubjectTable(ocrLines);
      if (subjectTableResult && subjectTableResult.subjects.length >= 3) {
        obtainedMarks = subjectTableResult.totalObtained;
        maximumMarks = subjectTableResult.totalMax;
        marksHint = subjectTableResult.hint;
      }
    }

    // Approach 5: University TGPA / SGPA / CGPA / OGPA conversion
    let extractedGpa: number | null = null;
    let gpaHint: string = '';
    const gpaMatch = fullText.match(
      /\b(TGPA|SGPA|CGPA|OGPA|GPA|YGPA)\s*[：:\-]?\s*(\d{1,2}(?:\.\d{1,2})?)\b/i
    );
    if (gpaMatch && gpaMatch[2]) {
      const val = parseFloat(gpaMatch[2]);
      if (val >= 0 && val <= 10) {
        extractedGpa = val;
        gpaHint = gpaMatch[0].trim();
      }
    }

    // Approach 6: Explicit Equivalent Percentage / Percentage
    let extractedPct: number | null = null;
    let pctHint: string = '';
    const percentageMatch =
      fullText.match(/(?:equivalent\s*percentage|percentage|percent|aggregate\s*\%|marks\s*\%)\s*[：:\-]?\s*(\d{1,3}(?:\.\d{1,2})?)\s*\%?/i) ||
      fullText.match(/\b(\d{1,3}(?:\.\d{1,2})?)\s*%/);

    if (percentageMatch && percentageMatch[1]) {
      const p = parseFloat(percentageMatch[1]);
      if (p >= 0 && p <= 100) {
        extractedPct = p;
        pctHint = percentageMatch[0].trim();
      }
    }

    // Reconcile University Marks for GPA & Percentage-based Transcripts:
    // If raw marks out of 500 are not printed, but Percentage or GPA is present:
    // Derive a normalized 100-point scale: e.g. 90.00% -> 90 / 100 (or 9.00 GPA -> 90 / 100)
    if (obtainedMarks === null || maximumMarks === null) {
      if (extractedPct !== null) {
        obtainedMarks = Math.round(extractedPct);
        maximumMarks = 100;
        marksHint = pctHint || `${extractedPct}%`;
      } else if (extractedGpa !== null) {
        extractedPct = Math.round(extractedGpa * 10 * 100) / 100;
        obtainedMarks = Math.round(extractedGpa * 10);
        maximumMarks = 100;
        marksHint = gpaHint || `${extractedGpa} GPA`;
      }
    }

    if (obtainedMarks !== null && maximumMarks !== null) {
      candidates.push({
        fieldName: 'total_marks_obtained',
        rawValue: String(obtainedMarks),
        contextHint: marksHint || 'Total Marks',
      });
      candidates.push({
        fieldName: 'maximum_marks',
        rawValue: String(maximumMarks),
        contextHint: marksHint || 'Maximum Marks',
      });
    }

    // ==========================================
    // 6. PERCENTAGE
    // ==========================================
    if (extractedPct !== null) {
      candidates.push({
        fieldName: 'percentage',
        rawValue: extractedPct.toFixed(2),
        contextHint: pctHint || marksHint || `${extractedPct}%`,
      });
    } else if (obtainedMarks !== null && maximumMarks !== null && maximumMarks > 0) {
      const computedPct = ((obtainedMarks / maximumMarks) * 100).toFixed(2);
      candidates.push({
        fieldName: 'percentage',
        rawValue: computedPct,
        contextHint: marksHint || 'PASS',
      });
    }

    // ==========================================
    // 7. DIVISION / GRADE
    // ==========================================
    let divVal: string | null = null;
    let divHint: string = '';

    // A. Check explicit text: "PASS IN FIRST DIVISION" / "FIRST DIVISION WITH DISTINCTION" / "DISTINCTION"
    const explicitDivMatch = fullText.match(
      /\b(?:FIRST\s*DIV(?:ISION)?\s*WITH\s*DISTINCTION|PASS\s*IN\s*FIRST\s*DIV(?:ISION)?|PASSINFIRSTDIVISION|FIRST\s*DIV(?:ISION)?|FIRSTDIVISION|DISTINCTION|SECOND\s*DIV(?:ISION)?|SECONDDIVISION|THIRD\s*DIV(?:ISION)?)\b/i
    );
    if (explicitDivMatch) {
      const raw = explicitDivMatch[0].toUpperCase();
      if (/DISTINCTION/i.test(raw) && /FIRST/i.test(raw)) {
        divVal = 'FIRST DIVISION WITH DISTINCTION';
      } else if (/FIRST/i.test(raw)) {
        divVal = 'PASS IN FIRST DIVISION';
      } else if (/SECOND/i.test(raw)) {
        divVal = 'SECOND DIVISION';
      } else if (/DISTINCTION/i.test(raw)) {
        divVal = 'FIRST DIVISION WITH DISTINCTION';
      }
      divHint = explicitDivMatch[0];
    }

    // B. Check for Result: PASS / FAIL / COMPARTMENT
    if (!divVal) {
      const resMatch =
        fullText.match(/(?:result|परिणाम)[\s\S]{0,35}?\b(PASS|FAIL|COMPARTMENT)\b/i) ||
        fullText.match(/\b(PASS|FAIL|COMPARTMENT)\b/i);
      if (resMatch && (resMatch[1] || resMatch[0])) {
        const matchedStr = (resMatch[1] || resMatch[0])!;
        divVal = matchedStr.trim().toUpperCase();
        divHint = resMatch[0]!.trim();
      }
    }

    // C. Deducing division for university transcript when percentage/GPA is present
    if (!divVal && extractedPct !== null) {
      if (extractedPct >= 75) {
        divVal = 'FIRST DIVISION WITH DISTINCTION';
      } else if (extractedPct >= 60) {
        divVal = 'FIRST DIVISION';
      } else if (extractedPct >= 50) {
        divVal = 'SECOND DIVISION';
      } else if (extractedPct >= 33) {
        divVal = 'PASS';
      }
      divHint = pctHint || gpaHint || 'PASS';
    }

    if (divVal) {
      candidates.push({
        fieldName: 'division_or_grade',
        rawValue: divVal,
        contextHint: divHint,
      });
    }

    return candidates;
  }

  /**
   * Validates if a text line looks like a valid person name
   */
  private isValidPersonName(str: string): boolean {
    if (!str || str.length < 3 || str.length > 45) return false;
    // Exclude administrative/header keywords
    if (
      /(?:EXAMINATION|BOARD|CERTIFICATE|STATEMENT|SECONDARY|MARKS|MINISTRY|GOVERNMENT|DELHI|CENTRAL|BHOPAL|MADHYA|PRADESH|COUNCIL|RESULT|PASSED|SCHOOL|COLLEGE|ROLL|SHRI|SUSHRI|KUMARI|DATE|PUPIL|CANDIDATE|CENTRE|REGULAR|PRIVATE|ENROLMENT|NUMBER|SUBJECT|THEORY|GRADE|PROGRAMME|BACHELOR|TECHNOLOGY|ENGINEERING|INITIAL|REGISTRATION|PROVISIONAL|ACADEMIC|TRANSCRIPT)/i.test(
        str
      )
    ) {
      return false;
    }
    // Must contain letters and spaces, at least 2 words
    return /^[A-Za-z\s\.]{3,45}$/.test(str) && str.trim().split(/\s+/).length >= 2;
  }

  /**
   * Parses subject rows from spatial OCR lines in CBSE and State Board marksheets
   */
  private parseSubjectTable(ocrLines: any[]): { subjects: any[]; totalObtained: number; totalMax: number; hint: string } | null {
    if (!ocrLines || ocrLines.length < 10) return null;

    const subjects: Array<{ total: number; hint: string }> = [];

    // Locate subject table boundaries dynamically
    const headerIdx = ocrLines.findIndex((l) => l && l.text && /(?:MARKS\s*OBTAINED|MABKS\s*CETAINED|SUBJECT\s*WISE|SUB\.|SUBJECT|विषय)/i.test(l.text));
    const footerIdx = ocrLines.findIndex((l, idx) => idx > headerIdx && l && l.text && /(?:RESULT|PASSINFIRSTDIVISION|GRAND\s*TOTAL|ORDTOTAL|महायोग|परिणाम)/i.test(l.text));

    const startY = headerIdx >= 0 && ocrLines[headerIdx]?.bbox ? ocrLines[headerIdx].bbox.y + 0.02 : 0.45;
    const endY = footerIdx >= 0 && ocrLines[footerIdx]?.bbox ? ocrLines[footerIdx].bbox.y : 0.85;

    const sortedLines = [...ocrLines].filter((l) => l && l.bbox && typeof l.bbox.y === 'number' && l.bbox.y >= startY && l.bbox.y < endY);

    // Group lines into rows by y-coordinate proximity
    const rows: any[][] = [];
    let currentRow: any[] = [];
    let currentY: number | null = null;
    for (const l of sortedLines.sort((a, b) => a.bbox.y - b.bbox.y)) {
      if (currentY === null || Math.abs(l.bbox.y - currentY) <= 0.012) {
        currentRow.push(l);
        currentY = l.bbox.y;
      } else {
        rows.push(currentRow);
        currentRow = [l];
        currentY = l.bbox.y;
      }
    }
    if (currentRow.length > 0) rows.push(currentRow);

    for (const row of rows) {
      // Ignore rows belonging to internal co-scholastic codes 500, 502, 503
      const isCoScholastic = row.some((l) => /\b(500|502|503)\b/.test(l.text) || /WORK\s*EXPERIENCE|GENERAL\s*STUDIES|PHYHEALTH|HEALTH/i.test(l.text));
      if (isCoScholastic) continue;

      // 1. Try finding numeric total tokens in Total column (x between 0.58 and 0.66)
      const numbers = row
        .filter((l) => l && l.text && /^\d{2,3}$/.test(l.text.trim()))
        .map((l) => ({
          val: parseInt(l.text.trim(), 10),
          raw: l.text.trim(),
          bbox: l.bbox,
        }));

      const totalTokens = numbers.filter((n) => n.bbox && n.bbox.x >= 0.58 && n.bbox.x <= 0.66 && n.val <= 100 && n.val >= 25);
      if (totalTokens.length > 0) {
        for (const tt of totalTokens) {
          subjects.push({ total: tt.val, hint: 'TOTAL' });
        }
      } else {
        // 2. Fallback to Total in Words column (e.g. FIFTY SEVEN, EIGHTY THREE, etc.)
        for (const l of row) {
          if (!l || !l.text) continue;
          const parsed = parseWordNumber(l.text);
          if (parsed !== null && parsed > 0 && parsed <= 100) {
            subjects.push({ total: parsed, hint: 'TOTAL' });
          }
        }
      }
    }

    if (subjects.length >= 3) {
      // In Indian high school marksheets, take up to 5 or 6 academic subjects
      const academicSubs = subjects.slice(0, 6);
      const totalObtained = academicSubs.reduce((sum, s) => sum + s.total, 0);
      const totalMax = academicSubs.length * 100;
      return {
        subjects: academicSubs,
        totalObtained,
        totalMax,
        hint: 'TOTAL',
      };
    }

    return null;
  }
}
