import type { OcrBoundingBox, OcrPage } from '../../../types/index.js';
import type { ICategoryExtractor, ExtractorContext, RawFieldCandidate } from './base.extractor.js';
import {
  buildSpatialRows,
  cleanHonorificSpacing,
  enclosingBbox,
  findValueBySpatialLabels,
  type SpatialRow,
} from '../spatial-helper.js';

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
  const collapsed = clean.replace(/\s+/g, '');
  if (WORD_NUMS[clean] !== undefined) return WORD_NUMS[clean]!;
  if (WORD_NUMS[collapsed] !== undefined) return WORD_NUMS[collapsed]!;

  const parts = clean.split(/\s+/).filter(Boolean);
  let total = 0;
  for (const p of parts) {
    if (WORD_NUMS[p] !== undefined) {
      total += WORD_NUMS[p]!;
    } else {
      return null;
    }
  }
  return total > 0 && total <= 100 ? total : null;
}

const KNOWN_BOARDS_AND_UNIVERSITIES: Array<{ pattern: RegExp; spaceless?: string; name: string }> = [
  { pattern: /l?\s*ovely\s*p?\s*rofessional\s*u?\s*niversity|\blpu\b/i, spaceless: 'ovelyprofessionaluniversity', name: 'LOVELY PROFESSIONAL UNIVERSITY' },
  { pattern: /central\s*board\s*of\s*secondary\s*education|\bcbse\b/i, spaceless: 'centralboardofsecondaryeducation', name: 'CENTRAL BOARD OF SECONDARY EDUCATION' },
  { pattern: /board\s*of\s*secondary\s*education[\s,]*madhya\s*pradesh|\bmpbse\b/i, spaceless: 'boardofsecondaryeducationmadhyapradesh', name: 'BOARD OF SECONDARY EDUCATION, MADHYA PRADESH' },
  { pattern: /council\s*for\s*the\s*indian\s*school\s*certificate|\bcisce\b|\bicse\b|\bisc\b/i, spaceless: 'councilfortheindianschoolcertificate', name: 'COUNCIL FOR THE INDIAN SCHOOL CERTIFICATE EXAMINATIONS' },
  { pattern: /national\s*institute\s*of\s*open\s*schooling|\bnios\b/i, spaceless: 'nationalinstituteofopenschooling', name: 'NATIONAL INSTITUTE OF OPEN SCHOOLING' },
  { pattern: /board\s*of\s*high\s*school\s*and\s*intermediate\s*education|\bupmsp\b|u\.?p\.?\s*board/i, name: 'BOARD OF HIGH SCHOOL AND INTERMEDIATE EDUCATION, U.P.' },
  { pattern: /maharashtra\s*state\s*board(?:\s*of\s*secondary)?|\bmsbshse\b/i, name: 'MAHARASHTRA STATE BOARD OF SECONDARY & HIGHER SECONDARY EDUCATION' },
  { pattern: /board\s*of\s*secondary\s*education[\s,]*rajasthan|\brbse\b/i, name: 'BOARD OF SECONDARY EDUCATION, RAJASTHAN' },
  { pattern: /bihar\s*school\s*examination\s*board|\bbseb\b/i, name: 'BIHAR SCHOOL EXAMINATION BOARD' },
  { pattern: /gujarat\s*secondary(?:\s*and\s*higher\s*secondary)?\s*education\s*board|\bgseb\b/i, name: 'GUJARAT SECONDARY & HIGHER SECONDARY EDUCATION BOARD' },
  { pattern: /karnataka\s*(?:secondary\s*education|school\s*examination).*board|\bkseeb\b|\bkseab\b/i, name: 'KARNATAKA SCHOOL EXAMINATION AND ASSESSMENT BOARD' },
  { pattern: /punjab\s*school\s*education\s*board|\bpseb\b/i, name: 'PUNJAB SCHOOL EDUCATION BOARD' },
  { pattern: /board\s*of\s*school\s*education[\s,]*haryana|\bhbse\b|\bbseh\b/i, name: 'BOARD OF SCHOOL EDUCATION, HARYANA' },
  { pattern: /west\s*bengal\s*(?:board\s*of\s*secondary|council\s*of\s*higher)|\bwbbse\b|\bwbchse\b/i, name: 'WEST BENGAL BOARD OF SECONDARY EDUCATION' },
  { pattern: /delhi\s*university|university\s*of\s*delhi/i, name: 'UNIVERSITY OF DELHI' },
  { pattern: /mumbai\s*university|university\s*of\s*mumbai/i, name: 'UNIVERSITY OF MUMBAI' },
  { pattern: /anna\s*university/i, name: 'ANNA UNIVERSITY' },
  { pattern: /dr\.?\s*a\.?p\.?j\.?\s*abdul\s*kalam|\baktu\b|\buptu\b/i, name: 'DR. A.P.J. ABDUL KALAM TECHNICAL UNIVERSITY' },
  { pattern: /visvesvaraya\s*technological\s*university|\bvtu\b/i, name: 'VISVESVARAYA TECHNOLOGICAL UNIVERSITY' },
  { pattern: /jawaharlal\s*nehru\s*technological\s*university|\bjntu\b/i, name: 'JAWAHARLAL NEHRU TECHNOLOGICAL UNIVERSITY' },
  { pattern: /savitribai\s*phule\s*pune\s*university|pune\s*university|\bsppu\b/i, name: 'SAVITRIBAI PHULE PUNE UNIVERSITY' },
  { pattern: /gujarat\s*technological\s*university|\bgtu\b/i, name: 'GUJARAT TECHNOLOGICAL UNIVERSITY' },
  { pattern: /a\.?p\.?\s*j\.?\s*abdul\s*kalam\s*technological|\bktu\b/i, name: 'APJ ABDUL KALAM TECHNOLOGICAL UNIVERSITY' },
  { pattern: /maulana\s*abul\s*kalam\s*azad\s*university|\bmakaut\b/i, name: 'MAULANA ABUL KALAM AZAD UNIVERSITY OF TECHNOLOGY' },
  { pattern: /rajiv\s*gandhi\s*proudyogiki|\brgpv\b/i, name: 'RAJIV GANDHI PROUDYOGIKI VISHWAVIDYALAYA' },
  { pattern: /amity\s*university/i, name: 'AMITY UNIVERSITY' },
  { pattern: /chandigarh\s*university/i, name: 'CHANDIGARH UNIVERSITY' },
  { pattern: /manipal\s*(?:academy|university)|\bmahe\b/i, name: 'MANIPAL ACADEMY OF HIGHER EDUCATION' },
  { pattern: /vellore\s*institute\s*of\s*technology|\bvit\b/i, name: 'VELLORE INSTITUTE OF TECHNOLOGY' },
  { pattern: /birla\s*institute\s*of\s*technology|\bbits\s*pilani\b/i, name: 'BITS PILANI' },
  { pattern: /srm\s*(?:institute|university)/i, name: 'SRM INSTITUTE OF SCIENCE AND TECHNOLOGY' },
  { pattern: /thapar\s*(?:institute|university)/i, name: 'THAPAR INSTITUTE OF ENGINEERING AND TECHNOLOGY' },
  { pattern: /calcutta\s*university|university\s*of\s*calcutta/i, name: 'UNIVERSITY OF CALCUTTA' },
  { pattern: /panjab\s*university/i, name: 'PANJAB UNIVERSITY' },
  { pattern: /banaras\s*hindu\s*university|\bbhu\b/i, name: 'BANARAS HINDU UNIVERSITY' },
  { pattern: /osmania\s*university/i, name: 'OSMANIA UNIVERSITY' },
  { pattern: /indira\s*gandhi\s*national\s*open\s*university|\bignou\b/i, name: 'INDIRA GANDHI NATIONAL OPEN UNIVERSITY' },
];

export class MarksheetExtractor implements ICategoryExtractor {
  extract(context: ExtractorContext): RawFieldCandidate[] {
    const { fullText, pages } = context;
    const candidates: RawFieldCandidate[] = [];

    const spatialRows = buildSpatialRows(pages);
    const orderedText =
      spatialRows.length > 0 ? spatialRows.map((r) => r.text).join('\n') : fullText;
    const searchText = `${orderedText}\n${fullText}`;
    const lines = orderedText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    // ==========================================
    // 1. CANDIDATE NAME (Spatial Row + Multi-Pattern Anchors)
    // ==========================================
    const nameRes = this.extractCandidateName(spatialRows, lines, searchText);
    if (nameRes) {
      candidates.push({
        fieldName: 'candidate_name',
        rawValue: nameRes.value,
        contextHint: nameRes.evidence || nameRes.value,
        preferredPage: nameRes.pageNumber,
        preferredBbox: nameRes.bbox,
        sourceEvidenceOverride: nameRes.evidence,
      });
    }

    // ==========================================
    // 2. ROLL NUMBER / REGISTRATION NO (Prefer Roll No over Regn No)
    // ==========================================
    const rollRes = this.extractRollOrRegNumber(spatialRows, lines, searchText);
    if (rollRes) {
      candidates.push({
        fieldName: 'roll_number',
        rawValue: rollRes.value,
        contextHint: rollRes.evidence || rollRes.value,
        preferredPage: rollRes.pageNumber,
        preferredBbox: rollRes.bbox,
        sourceEvidenceOverride: rollRes.evidence,
      });
    }

    // ==========================================
    // 3. INSTITUTION / UNIVERSITY / BOARD NAME
    // ==========================================
    const instRes = this.extractInstitutionName(searchText, spatialRows);
    if (instRes) {
      candidates.push({
        fieldName: 'institution_name',
        rawValue: instRes.value,
        contextHint: instRes.hint,
        preferredPage: instRes.pageNumber,
        preferredBbox: instRes.bbox,
        sourceEvidenceOverride: instRes.evidence,
      });
    }

    // ==========================================
    // 4. EXAMINATION YEAR (Avoiding DOB & Garbled Hindi Lines)
    // ==========================================
    const yearRes = this.extractExaminationYear(spatialRows, searchText);
    if (yearRes) {
      candidates.push({
        fieldName: 'examination_year',
        rawValue: yearRes.value,
        contextHint: yearRes.hint,
        preferredPage: yearRes.pageNumber,
        preferredBbox: yearRes.bbox,
        sourceEvidenceOverride: yearRes.hint,
      });
    }

    // ==========================================
    // 5. MARKS, GPA & PERCENTAGE ENGINE (Boards + Universities + Multi-Page)
    // ==========================================
    const marksCandidates = this.extractMarksAndPercentage(spatialRows, lines, searchText);
    candidates.push(...marksCandidates);

    // ==========================================
    // 6. DIVISION / GRADE / RESULT
    // ==========================================
    const pctCand = marksCandidates.find((c) => c.fieldName === 'percentage');
    const divRes = this.extractDivisionOrResult(
      searchText,
      pctCand ? parseFloat(pctCand.rawValue) : null
    );
    if (divRes) {
      candidates.push(divRes);
    }

    return candidates;
  }

  private extractCandidateName(
    spatialRows: SpatialRow[],
    lines: string[],
    searchText: string
  ): { value: string; pageNumber?: number; bbox?: OcrBoundingBox; evidence?: string } | null {
    const parseNameCandidate = (rawText: string, allowSingleConcat: boolean): string | null => {
      if (!rawText) return null;
      let cleaned = cleanHonorificSpacing(rawText)
        .replace(/^(?:that|is|to|certify|name|candidate(?:'s)?\s*name|student(?:'s)?\s*name)\b[\s：:\-]*/i, '')
        .replace(/\b(?:s\/o|d\/o|w\/o|son\s+of|daughter\s+of|wife\s+of|roll\s*no|reg(?:n)?\.?\s*no|bearing|whose|mother(?:'s)?|father(?:'s)?|dob|date\s*of\s*birth)\b.*$/i, '')
        .replace(/^(?:mr|mrs|ms|shri|sushri|km|kumari)\.?\s+/i, '')
        .replace(/[^A-Za-z\s\.]+$/g, '')
        .replace(/\s{2,}/g, ' ')
        .trim();

      if (!this.isValidPersonName(cleaned, allowSingleConcat)) return null;
      return cleaned.toUpperCase();
    };

    // 1. Primary explicit Student / Candidate Name spatial labels (excluding Mother's / Father's Name)
    if (spatialRows.length > 0) {
      const explicitLabelMatch = findValueBySpatialLabels(
        spatialRows,
        [
          /(?<!(?:mother|father|guardian|husband|school|college|university|board|institute)[\s'’s\/]*)\b(?:candidate(?:'s)?\s*name|student(?:'s)?\s*name|name\s*of\s*(?:the\s*)?(?:candidate|student|examinee)|examinee\s*name|pupil(?:'s)?\s*name)\b/i,
          /this\s*is\s*(?:to\s*)?certif(?:y|ied)\s*(?:that)?|certify\s*that/i,
          /^(?:shri\s*[\/\\]\s*sushri|shri|sushri|km\.?|kumari|mr\.?|ms\.?)\b/i,
        ],
        (text) => parseNameCandidate(text, true),
        { checkBelow: true, checkAbove: false, maxRightGap: 0.55 }
      );
      if (explicitLabelMatch) {
        return explicitLabelMatch;
      }

      // Check inverted CBSE layout ("<NAME> \n This is to certify that" or "<NAME> \n NAME")
      const invertedMatch = findValueBySpatialLabels(
        spatialRows,
        [
          /this\s*is\s*(?:to\s*)?certif(?:y|ied)\s*(?:that)?/i,
          /^(?:name|candidate\s*name|student\s*name)$/i,
        ],
        (text) => parseNameCandidate(text, false),
        { checkBelow: false, checkAbove: true, maxRightGap: 0.45 }
      );
      if (invertedMatch) {
        return invertedMatch;
      }
    }

    // 2. Line & Text Regex Fallbacks
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!;
      if (/^(?:mother|father|guardian|school|college|university)/i.test(line)) continue;

      if (/(?:this\s+is\s+to\s+certify\s*(?:that)?|certify\s*that|प्रमाणित\s*किया\s*जाता)/i.test(line)) {
        const inline = line.match(/(?:this\s+is\s+to\s+certify\s*(?:that)?|certify\s*that)\s*[：:\-]?\s*([A-Za-z\s\.]{3,45})/i);
        if (inline?.[1]) {
          const parsed = parseNameCandidate(inline[1], true);
          if (parsed) return { value: parsed, evidence: line };
        }
        if (i + 1 < lines.length) {
          const parsed = parseNameCandidate(lines[i + 1]!, true);
          if (parsed) return { value: parsed, evidence: lines[i + 1] };
        }
        if (i > 0) {
          const parsed = parseNameCandidate(lines[i - 1]!, false);
          if (parsed) return { value: parsed, evidence: lines[i - 1] };
        }
      }

      if (/^(?:shri\s*[\/\\]\s*sushri|shri|sushri|km\.?|kumari)\b/i.test(line)) {
        const parsed = parseNameCandidate(line, false);
        if (parsed) return { value: parsed, evidence: line };
        if (i + 1 < lines.length) {
          const parsedNext = parseNameCandidate(lines[i + 1]!, false);
          if (parsedNext) return { value: parsedNext, evidence: lines[i + 1] };
        }
      }

      if (/(?<!(?:mother|father|guardian|husband|school)[\s's]*)\b(?:candidate(?:'s)?\s*name|student(?:'s)?\s*name|name\s*of\s*(?:candidate|student|examinee))\b/i.test(line)) {
        const inline = line.match(/(?:candidate(?:'s)?\s*name|student(?:'s)?\s*name|name\s*of\s*(?:candidate|student|examinee))\s*[：:\-]?\s*([A-Za-z\s\.]{3,45})/i);
        if (inline?.[1]) {
          const parsed = parseNameCandidate(inline[1], true);
          if (parsed) return { value: parsed, evidence: line };
        }
        if (i + 1 < lines.length) {
          const parsed = parseNameCandidate(lines[i + 1]!, true);
          if (parsed) return { value: parsed, evidence: lines[i + 1] };
        }
      }
    }

    const explicitRegex = searchText.match(
      /(?:candidate(?:'s)?\s*name|student(?:'s)?\s*name|name\s*of\s*(?:candidate|student|examinee)|(?<!(?:mother|father|guardian|husband|school)[\s's]*)\bname)\s*[：:\-][^\S\r\n]*([A-Za-z\.\s]{3,45})/i
    );
    if (explicitRegex?.[1]) {
      const parsed = parseNameCandidate(explicitRegex[1], true);
      if (parsed) return { value: parsed, evidence: explicitRegex[0].trim() };
    }

    return null;
  }

  private extractRollOrRegNumber(
    spatialRows: SpatialRow[],
    lines: string[],
    searchText: string
  ): { value: string; pageNumber?: number; bbox?: OcrBoundingBox; evidence?: string } | null {
    const parseRollToken = (raw: string): string | null => {
      const cleaned = raw.replace(/^[：:\s\-]+/, '').trim();
      const m = cleaned.match(/^([A-Za-z0-9\-\/]{5,18})/);
      if (!m?.[1]) return null;
      const val = m[1];
      if (!/\d/.test(val)) return null;
      // Reject dates DD/MM/YYYY and pure 4-digit years
      if (/^\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}$/.test(val)) return null;
      if (/^(?:19|20)\d{2}$/.test(val)) return null;
      return val;
    };

    const primaryRollLabels = [
      /\broll\s*no\.?|\broll\s*number|\brollno\b|\broi[!l1]\s*no\.?|\brail\s*no\.?|\br[o0i!|la]{2,4}\.?\s*no\.?|अनुक्रमांक/i,
      /\bseat\s*(?:no\.?|number)|\bhall\s*ticket\s*(?:no\.?|number)|\bht\s*no\.?|\busn\b|\bprn\b/i,
    ];
    const secondaryRegLabels = [
      /registration\s*(?:no\.?|number)|reg(?:n)?\.?\s*no\.?|enrol(?:l)?ment\s*(?:no\.?|number)|\bstudent\s*id\b/i,
    ];

    // Phase 1: Spatial primary Roll Number (handles split 'Roll' + 'No.' + '25609137' and '25181418 \n Roi! No.')
    if (spatialRows.length > 0) {
      const primarySpatial = findValueBySpatialLabels(
        spatialRows,
        primaryRollLabels,
        parseRollToken,
        { checkBelow: true, checkAbove: true, maxRightGap: 0.35 }
      );
      if (primarySpatial) return primarySpatial;
    }

    // Phase 1 text match
    const primaryMatch = searchText.match(
      /(?:roll\s*no\.?|roll\s*number|rollno\.?|roi[!l1]\s*no\.?|rail\s*no\.?|seat\s*no\.?|hall\s*ticket\s*no\.?|\busn\b|\bprn\b|अनुक्रमांक)\s*[：:\.\-]?\s*([A-Za-z0-9\-\/]{5,18})/i
    );
    if (primaryMatch?.[1]) {
      const val = parseRollToken(primaryMatch[1]);
      if (val) return { value: val, evidence: primaryMatch[0].trim() };
    }

    // Line-adjacent primary roll fallback
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!;
      if (/(?:roll\s*(?:no\.?|num)|roi[!l1]\s*no|rail\s*no|अनुक्रमांक|seat\s*no)/i.test(line)) {
        if (i + 1 < lines.length) {
          const next = parseRollToken(lines[i + 1]!);
          if (next) return { value: next, evidence: lines[i + 1] };
        }
        if (i > 0) {
          const prev = parseRollToken(lines[i - 1]!);
          if (prev) return { value: prev, evidence: lines[i - 1] };
        }
      }
    }

    // Phase 2: Spatial Registration / Enrolment Number fallback
    if (spatialRows.length > 0) {
      const secondarySpatial = findValueBySpatialLabels(
        spatialRows,
        secondaryRegLabels,
        parseRollToken,
        { checkBelow: true, checkAbove: true, maxRightGap: 0.35 }
      );
      if (secondarySpatial) return secondarySpatial;
    }

    const regMatch = searchText.match(
      /(?:registration\s*(?:no\.?|number)|reg(?:n)?\.?\s*no\.?|enrol(?:l)?ment\s*(?:no\.?|number))\s*[：:\.\-]?\s*([A-Za-z0-9\-\/]{5,18})/i
    );
    if (regMatch?.[1]) {
      const val = parseRollToken(regMatch[1]);
      if (val) return { value: val, evidence: regMatch[0].trim() };
    }

    return null;
  }

  private extractInstitutionName(
    fullText: string,
    spatialRows: SpatialRow[]
  ): {
    value: string;
    hint: string;
    pageNumber?: number;
    bbox?: OcrBoundingBox;
    evidence?: string;
  } | null {
    // Collapse OCR-split uppercase boxed initials (e.g. "P ROFESSIONAL" -> "PROFESSIONAL",
    // "U NIVERSITY" -> "UNIVERSITY") without affecting normal prose or words like "OF".
    const collapseSplitInitials = (raw: string): string =>
      raw
        .replace(/\b([A-Z])\s+([A-Z]{2,})\b/g, '$1$2')
        .replace(/\s+/g, ' ')
        .trim();

    const toSpaceless = (raw: string): string =>
      raw.replace(/[\s\-\,\.\(\)]+/g, '').toLowerCase();

    const cleanNoSpaces = toSpaceless(fullText);
    const topRows = spatialRows.slice(0, 15);

    const findKnownEntryRegion = (entry: {
      pattern: RegExp;
      spaceless?: string;
      name: string;
    }): { pageNumber: number; bbox?: OcrBoundingBox; evidence: string } | null => {
      // Single-row check first: leave bbox undefined so findSpatialMatch keeps tight word-level boxes
      for (const row of topRows) {
        const collapsed = collapseSplitInitials(row.text);
        if (
          entry.pattern.test(row.text) ||
          entry.pattern.test(collapsed) ||
          (entry.spaceless && toSpaceless(row.text).includes(entry.spaceless))
        ) {
          return { pageNumber: row.pageNumber, evidence: row.text };
        }
      }

      // Contiguous multi-row window check (shortest span first) for stacked headers/logos
      for (let winLen = 2; winLen <= 4; winLen++) {
        for (let start = 0; start <= topRows.length - winLen; start++) {
          const slice = topRows.slice(start, start + winLen);
          const firstRow = slice[0]!;
          let contiguous = true;
          for (let k = 1; k < slice.length; k++) {
            const prev = slice[k - 1]!;
            const curr = slice[k]!;
            if (curr.pageNumber !== firstRow.pageNumber || curr.y - prev.y > 0.1) {
              contiguous = false;
              break;
            }
          }
          if (!contiguous) continue;

          const joinedRaw = slice.map((r) => r.text).join(' ').replace(/\s+/g, ' ').trim();
          const joinedCollapsed = collapseSplitInitials(joinedRaw);
          if (
            entry.pattern.test(joinedRaw) ||
            entry.pattern.test(joinedCollapsed) ||
            (entry.spaceless && toSpaceless(joinedRaw).includes(entry.spaceless))
          ) {
            const boxes = slice.flatMap((r) => r.items.map((item) => item.bbox));
            return {
              pageNumber: firstRow.pageNumber,
              bbox: enclosingBbox(boxes),
              evidence: joinedRaw,
            };
          }
        }
      }

      return null;
    };

    for (const entry of KNOWN_BOARDS_AND_UNIVERSITIES) {
      const region = findKnownEntryRegion(entry);
      if (region) {
        return {
          value: entry.name,
          hint: region.evidence,
          pageNumber: region.pageNumber,
          bbox: region.bbox,
          evidence: region.bbox ? region.evidence : undefined,
        };
      }
      if (
        entry.pattern.test(fullText) ||
        (entry.spaceless && cleanNoSpaces.includes(entry.spaceless))
      ) {
        return { value: entry.name, hint: entry.name };
      }
    }

    const tidySpacing = (raw: string): string => {
      const upper = raw.trim().toUpperCase();
      if (upper.includes(' ') || upper.length < 14) return upper;
      return upper
        .replace(/(INSTITUTE|UNIVERSITY|COLLEGE|BOARD|COUNCIL|SCHOOL|ACADEMY|TECHNOLOGY|ENGINEERING|SCIENCE|EDUCATION|NATIONAL|INDIAN|STATE|CENTRAL|TECHNICAL|MEDICAL|MANAGEMENT)/g, ' $1 ')
        .replace(/(INSTITUTE|UNIVERSITY|BOARD|COUNCIL|COLLEGE|SCHOOL)\s*OF/g, '$1 OF ')
        .replace(/OF\s*(TECHNOLOGY|SCIENCE|EDUCATION|ENGINEERING|INDIA|DELHI|MUMBAI|MADRAS|GUJARAT|PUNE)/g, ' OF $1')
        .replace(/\s+/g, ' ')
        .trim();
    };

    const headerInstPattern =
      /(?:university\s*of\s*[A-Za-z\s\&\.]{3,}|[A-Za-z\s\&\.]{3,}\s*(?:state\s*)?board(?:\s*of\s*[A-Za-z\s]+)?|[A-Za-z\s\&\.]{3,}\s*(?:university|deemed\s*university|institute\s*of\s*technology))/i;

    const headerStopPattern =
      /^(?:provisional|academic\s*transcript|statement\s*of\s*marks|marks\s*statement|marksheet|grade\s*card|score\s*card|student(?:'s)?\s*name|candidate(?:'s)?\s*name|roll\s*no|reg(?:n|istration)?\.?\s*no|enrol(?:l)?ment|father(?:'s)?\s*name|mother(?:'s)?\s*name|programme|course|department|semester|term|date\s*of|s\.?no)\b/i;

    // Look in top header rows first for University / Board / Institute line
    for (const row of spatialRows.slice(0, 12)) {
      const candidateText = collapseSplitInitials(row.text);
      const m = candidateText.match(headerInstPattern);
      if (m?.[0] && !/examination|certificate|marksheet|transcript/i.test(m[0])) {
        return { value: tidySpacing(m[0]), hint: row.text };
      }
    }

    // Stacked multi-line generic header fallback (e.g., boxed/wrapped University or Institute header)
    const headerRows: SpatialRow[] = [];
    for (const row of spatialRows.slice(0, 8)) {
      if (headerRows.length > 0 && row.pageNumber !== headerRows[0]!.pageNumber) break;
      if (row.y > 0.35) break;
      if (
        headerStopPattern.test(row.text.trim()) ||
        /academic\s*transcript|marks\s*statement|statement\s*of\s*marks|marksheet/i.test(row.text)
      ) {
        break;
      }
      if (headerRows.length > 0 && row.y - headerRows[headerRows.length - 1]!.y > 0.1) break;
      headerRows.push(row);
    }

    if (headerRows.length >= 2) {
      const joinedRaw = headerRows.map((r) => r.text).join(' ').replace(/\s+/g, ' ').trim();
      const joinedCollapsed = collapseSplitInitials(joinedRaw);
      const m = joinedCollapsed.match(headerInstPattern);
      if (m?.[0] && !/examination|certificate|marksheet|transcript|provisional/i.test(m[0])) {
        const matchTokens = m[0]
          .toLowerCase()
          .split(/\s+/)
          .filter((t) => t.length >= 3);
        const matchingRows = headerRows.filter((r) => {
          const rc = collapseSplitInitials(r.text).toLowerCase();
          return matchTokens.some((tok) => rc.includes(tok));
        });
        const bboxRows = matchingRows.length > 0 ? matchingRows : headerRows;
        const evidence = bboxRows.map((r) => r.text).join(' ').replace(/\s+/g, ' ').trim();
        const boxes = bboxRows.flatMap((r) => r.items.map((item) => item.bbox));
        return {
          value: tidySpacing(m[0]),
          hint: evidence,
          pageNumber: bboxRows[0]!.pageNumber,
          bbox: enclosingBbox(boxes),
          evidence,
        };
      }
    }

    const stateMatch = fullText.match(
      /(?:uttar\s*pradesh|madhya\s*pradesh|bihar|rajasthan|maharashtra|karnataka|punjab|haryana|gujarat|tamil\s*nadu|kerala|odisha|west\s*bengal)\s*(?:state)?\s*board(?:\s*of\s*(?:secondary|higher\s*secondary|intermediate)\s*education)?/i
    );
    if (stateMatch?.[0]) return { value: tidySpacing(stateMatch[0]), hint: stateMatch[0].trim() };

    const univMatch = fullText.match(
      /(?:university\s*of\s*[A-Za-z\s]{3,35}|[A-Za-z\s]{3,35}(?:university|deemed\s*university|institute\s*of\s*technology))/i
    );
    if (univMatch?.[0]) return { value: tidySpacing(univMatch[0]), hint: univMatch[0].trim() };

    const schoolMatch = fullText.match(
      /(?:board|school|college|vidyalaya|academy|institute)\s*(?:name)?\s*[：:\-]?\s*([A-Za-z0-9\s\,\.\-]{4,60})(?=\n|\r|$)/i
    );
    if (schoolMatch?.[1]) return { value: tidySpacing(schoolMatch[1]), hint: schoolMatch[0].trim() };

    return null;
  }

  private extractExaminationYear(
    spatialRows: SpatialRow[],
    searchText: string
  ): { value: string; hint: string; pageNumber?: number; bbox?: OcrBoundingBox } | null {
    const isMojibake = (s: string) => /[\u00C0-\u024F=~|]/.test(s);

    const patterns: RegExp[] = [
      /(?:year\s*of\s*passing|passing\s*year|examination\s*year|exam\s*year|academic\s*session|session)\s*[：:\-]?\s*(20[0-3]\d|19[8-9]\d)(?:\s*-\s*\d{2,4})?/i,
      /(?:date\s*of\s*initial\s*registration\s*[：:\-]?\s*[A-Za-z]+,?\s*(20[0-3]\d|19[8-9]\d))/i,
      /(?:senior\s*school|secondary\s*school|higher\s*secondary|certificate\s*examination|board\s*examination|semester\s*examination|annual\s*examination|exam\s*held\s*in)[^\n]{0,45}?(?<![0-9])(20[0-3]\d|19[8-9]\d)\b/i,
      /(?:examination|exam|semester|term)\s*[：:\-]?\s*(?:[A-Za-z]{2,12}\s*[-,]?\s*)?(?<![0-9])(20[0-3]\d|19[8-9]\d)\b/i,
      /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s*[-,]?\s*(20[0-3]\d)\b/i,
    ];

    // Prefer clean spatial ASCII rows first so garbled Hindi doesn't steal focus
    for (const rx of patterns) {
      for (const row of spatialRows) {
        if (isMojibake(row.text)) continue;
        if (/(?:date\s*of\s*birth|\bdob\b|established|affiliated|since\s+19|since\s+20)/i.test(row.text)) continue;
        const m = row.text.match(rx);
        if (m?.[1]) {
          const tokenSeg = row.items.find((it) => it.text.includes(m[1]!)) || row.items[row.items.length - 1];
          return {
            value: m[1],
            hint: row.text,
            pageNumber: row.pageNumber,
            bbox: tokenSeg?.bbox,
          };
        }
      }
    }

    for (const rx of patterns) {
      const m = searchText.match(rx);
      if (m?.[1]) return { value: m[1], hint: m[0].trim() };
    }

    // Fallback: Result declaration / Dated year, excluding DOB/estd/regn/certificate lines
    for (const row of spatialRows) {
      if (isMojibake(row.text)) continue;
      if (/(?:birth|\bdob\b|since|estd|regn|registration|certificate\s*no)/i.test(row.text)) continue;
      const m = row.text.match(/(?<![0-9])(20[0-3]\d)(?!\d)/);
      if (m?.[1] && /(?:dated|result|declared|20\d{2})/i.test(row.text)) {
        const tokenSeg = row.items.find((it) => it.text.includes(m[1]!));
        return {
          value: m[1],
          hint: row.text,
          pageNumber: row.pageNumber,
          bbox: tokenSeg?.bbox,
        };
      }
    }

    const genericYear = searchText.match(/(?<![0-9\/])(20[0-3]\d|19[8-9]\d)\b/);
    if (genericYear?.[1]) {
      return { value: genericYear[1], hint: genericYear[0] };
    }

    return null;
  }

  private extractMarksAndPercentage(
    spatialRows: SpatialRow[],
    _lines: string[],
    searchText: string
  ): RawFieldCandidate[] {
    const out: RawFieldCandidate[] = [];
    let obtainedMarks: number | null = null;
    let maximumMarks: number | null = null;
    let marksHint = 'Total Marks';
    let marksBbox: OcrBoundingBox | undefined;
    let marksPage = 1;
    let marksEvidenceOverride: string | undefined;

    // 1. State Board Grand Total Row (MP/UP/Bihar Boards)
    for (let i = 0; i < spatialRows.length; i++) {
      const row = spatialRows[i]!;
      if (/(?:grand\s*total|gran[do]\s*total|aggregate\s*marks|महायोग|कुल\s*अंक)/i.test(row.text)) {
        const nearby: number[] = [];
        for (let j = Math.max(0, i); j <= Math.min(spatialRows.length - 1, i + 2); j++) {
          const m = spatialRows[j]!.text.match(/\b(\d{2,4})\b/g);
          if (m) {
            for (const n of m) {
              const v = parseInt(n, 10);
              if (v >= 50 && v <= 3000) nearby.push(v);
            }
          }
        }
        if (nearby.length >= 2) {
          const maxV = Math.max(...nearby);
          const obtV = Math.min(...nearby);
          if (maxV >= 100 && obtV < maxV && obtV >= 35) {
            obtainedMarks = obtV;
            maximumMarks = maxV;
            marksHint = row.text;
            marksPage = row.pageNumber;
            marksBbox = enclosingBbox(row.items.map((it) => it.bbox));
            break;
          }
        }
      }
    }

    // 2. Explicit ratio match ("450 / 500", "418 out of 500")
    if (obtainedMarks === null || maximumMarks === null) {
      const ratioMatch = searchText.match(
        /(?:total(?:\s*marks)?(?:\s*obtained)?|grand\s*total|aggregate(?:\s*marks)?|marks\s*obtained)\s*[：:\-]?\s*(\d{2,4})\s*(?:\/|\s*out\s*of\s*)\s*(\d{2,4})/i
      );
      if (ratioMatch?.[1] && ratioMatch?.[2]) {
        const o = parseInt(ratioMatch[1], 10);
        const m = parseInt(ratioMatch[2], 10);
        if (m >= 100 && o >= 0) {
          obtainedMarks = o;
          maximumMarks = m;
          marksHint = ratioMatch[0].trim();
        }
      }
    }

    // 3. Separate explicit Total & Maximum Marks fields
    if (obtainedMarks === null || maximumMarks === null) {
      const explicitObtained = searchText.match(
        /(?:total\s*(?:marks)?\s*obtained|grand\s*total|marks\s*obtained|total\s*marks(?!\s*in\s*words|\s*\|\s*total))\s*[：:\-]?\s*(\d{2,4})/i
      );
      const explicitMax = searchText.match(
        /(?:maximum\s*marks|max(?:\.|\s*marks)?|total\s*max\s*marks)\s*[：:\-]?\s*(\d{2,4})/i
      );
      if (explicitObtained?.[1] && explicitMax?.[1]) {
        const o = parseInt(explicitObtained[1], 10);
        const m = parseInt(explicitMax[1], 10);
        if (m >= 100 && o >= 0) {
          obtainedMarks = o;
          maximumMarks = m;
          marksHint = explicitObtained[0].trim();
        }
      }
    }

    // 4. Dynamic Subject Table Aggregation (CBSE, ICSE, State Boards across ANY margin width)
    if (obtainedMarks === null || maximumMarks === null) {
      const tableRes = parseDynamicSubjectTable(spatialRows);
      if (tableRes && tableRes.subjects.length >= 3) {
        obtainedMarks = tableRes.totalObtained;
        maximumMarks = tableRes.totalMax;
        marksPage = tableRes.pageNumber;
        marksBbox = tableRes.totalsBbox;
        marksEvidenceOverride = `Computed from ${tableRes.subjects.length} academic subjects (${tableRes.subjects.map((s) => s.total).join('+')} = ${obtainedMarks}/${maximumMarks})`;
        marksHint = marksEvidenceOverride;
      }
    }

    // 5. University TGPA / SGPA / CGPA / YGPA / OGPA (with course credit rows on multi-page transcripts)
    let extractedGpa: number | null = null;
    let gpaHint = '';
    const gpaMatch = searchText.match(
      /\b(CGPA|TGPA|SGPA|OGPA|GPA|YGPA)\s*[：:\-=]?\s*(\d{1,2}(?:\.\d{1,2})?)\b/i
    );
    if (gpaMatch?.[2]) {
      const val = parseFloat(gpaMatch[2]);
      if (val > 0 && val <= 10) {
        extractedGpa = val;
        gpaHint = gpaMatch[0].trim();
      }
    }

    // 6. Explicit Equivalent Percentage / Percentage (ignoring passing/eligibility rule % thresholds)
    let extractedPct: number | null = null;
    let pctHint = '';
    const labeledPctMatch = searchText.match(
      /(?:equivalent\s*percentage|percentage(?:\s*obtained)?|aggregate\s*\%|marks\s*\%)\s*[：:\-]?\s*(\d{1,3}(?:\.\d{1,2})?)\s*\%?/i
    );
    if (labeledPctMatch?.[1]) {
      const p = parseFloat(labeledPctMatch[1]);
      if (p >= 0 && p <= 100) {
        extractedPct = p;
        pctHint = labeledPctMatch[0].trim();
      }
    } else {
      // Check lines with "%" only if not part of minimum/pass/attendance rule prose
      for (const row of spatialRows) {
        if (/(?:minimum|min\.?|attendance|criteria|qualifying|rule|requirement|under|below)/i.test(row.text)) {
          continue;
        }
        const m = row.text.match(/\b(\d{1,3}(?:\.\d{1,2})?)\s*%/);
        if (m?.[1]) {
          const p = parseFloat(m[1]);
          if (p >= 20 && p <= 100) {
            extractedPct = p;
            pctHint = row.text;
            break;
          }
        }
      }
      if (extractedPct === null) {
        const barePct = searchText.match(/\b(\d{1,3}(?:\.\d{1,2})?)\s*%/);
        if (barePct?.[1]) {
          const p = parseFloat(barePct[1]);
          if (p >= 0 && p <= 100) {
            extractedPct = p;
            pctHint = barePct[0];
          }
        }
      }
    }

    // University transcript normalization if no raw marks were printed
    if (obtainedMarks === null || maximumMarks === null) {
      if (extractedPct !== null) {
        obtainedMarks = Math.round(extractedPct * 100) / 100;
        maximumMarks = 100;
        marksHint = pctHint || `${extractedPct}%`;
      } else if (extractedGpa !== null) {
        extractedPct = Math.round(extractedGpa * 10 * 100) / 100;
        obtainedMarks = extractedPct;
        maximumMarks = 100;
        marksHint = gpaHint || `${extractedGpa} GPA`;
      }
    }

    if (obtainedMarks !== null && maximumMarks !== null) {
      const formattedObtained =
        maximumMarks === 100 && !Number.isInteger(obtainedMarks)
          ? obtainedMarks.toFixed(2)
          : String(obtainedMarks);
      out.push({
        fieldName: 'total_marks_obtained',
        rawValue: formattedObtained,
        contextHint: marksHint,
        preferredPage: marksBbox ? marksPage : undefined,
        preferredBbox: marksBbox,
        sourceEvidenceOverride: marksEvidenceOverride,
      });
      out.push({
        fieldName: 'maximum_marks',
        rawValue: String(maximumMarks),
        contextHint: marksHint,
        preferredPage: marksBbox ? marksPage : undefined,
        preferredBbox: marksBbox,
        sourceEvidenceOverride: marksEvidenceOverride,
      });
    }

    if (extractedPct !== null) {
      out.push({
        fieldName: 'percentage',
        rawValue: extractedPct.toFixed(2),
        contextHint: pctHint || marksHint || `${extractedPct}%`,
      });
    } else if (obtainedMarks !== null && maximumMarks !== null && maximumMarks > 0) {
      const computedPct = ((obtainedMarks / maximumMarks) * 100).toFixed(2);
      out.push({
        fieldName: 'percentage',
        rawValue: computedPct,
        contextHint: marksHint,
        preferredPage: marksBbox ? marksPage : undefined,
        preferredBbox: marksBbox,
        sourceEvidenceOverride: marksEvidenceOverride
          ? `${computedPct}% ${marksEvidenceOverride}`
          : undefined,
      });
    }

    return out;
  }

  private extractDivisionOrResult(
    searchText: string,
    pct: number | null
  ): RawFieldCandidate | null {
    let divVal: string | null = null;
    let divHint = '';

    const explicitDivMatch = searchText.match(
      /\b(?:FIRST\s*DIV(?:ISION)?\s*WITH\s*DISTINCTION|PASS\s*IN\s*FIRST\s*DIV(?:ISION)?|PASSINFIRSTDIVISION|FIRST\s*DIV(?:ISION)?|FIRSTDIVISION|DISTINCTION|SECOND\s*DIV(?:ISION)?|SECONDDIVISION|THIRD\s*DIV(?:ISION)?)\b/i
    );
    if (explicitDivMatch) {
      const raw = explicitDivMatch[0].toUpperCase();
      if (/DISTINCTION/i.test(raw) && /FIRST/i.test(raw)) divVal = 'FIRST DIVISION WITH DISTINCTION';
      else if (/FIRST/i.test(raw)) divVal = 'PASS IN FIRST DIVISION';
      else if (/SECOND/i.test(raw)) divVal = 'SECOND DIVISION';
      else if (/THIRD/i.test(raw)) divVal = 'THIRD DIVISION';
      else if (/DISTINCTION/i.test(raw)) divVal = 'FIRST DIVISION WITH DISTINCTION';
      divHint = explicitDivMatch[0];
    }

    if (!divVal) {
      const resMatch =
        searchText.match(/(?:result|परिणाम)[^\n]{0,35}?\b(PASS(?:ED)?|PASSS|FAIL|COMPARTMENT|QUALIFIED|PROMOTED)\b/i) ||
        searchText.match(/\b(PASS(?:ED)?|FAIL|COMPARTMENT)\b/i);
      if (resMatch?.[1]) {
        const normRes = resMatch[1].trim().toUpperCase();
        divVal = normRes.startsWith('PASS') ? 'PASS' : normRes;
        divHint = resMatch[0].trim();
      }
    }

    if (!divVal && pct !== null) {
      if (pct >= 75) divVal = 'FIRST DIVISION WITH DISTINCTION';
      else if (pct >= 60) divVal = 'FIRST DIVISION';
      else if (pct >= 50) divVal = 'SECOND DIVISION';
      else if (pct >= 33) divVal = 'PASS';
      divHint = 'PASS';
    }

    if (!divVal) return null;
    return {
      fieldName: 'division_or_grade',
      rawValue: divVal,
      contextHint: divHint || divVal,
    };
  }

  private isValidPersonName(str: string, allowSingleWord: boolean): boolean {
    if (!str || str.length < 3 || str.length > 50) return false;
    if (
      /(?:EXAMINATION|BOARD|CERTIFICATE|STATEMENT|SECONDARY|SENIOR\s*SCHOOL|MINISTRY|GOVERNMENT|CENTRAL|DELHI|MADHYA|PRADESH|COUNCIL|RESULT|PASSED|SCHOOL|COLLEGE|ROLL|REGN|REGISTRATION|SHRI|SUSHRI|KUMARI|DATE|PUPIL|CANDIDATE|MOTHER|FATHER|GUARDIAN|CENTRE|REGULAR|PRIVATE|ENROLMENT|NUMBER|SUBJECT|THEORY|PRACTICAL|GRADE|PROGRAMME|BACHELOR|TECHNOLOGY|ENGINEERING|INITIAL|PROVISIONAL|ACADEMIC|TRANSCRIPT|MARKS)/i.test(
        str
      )
    ) {
      return false;
    }
    const clean = str.trim();
    if (!/^[A-Za-z\s\.]{3,50}$/.test(clean)) return false;
    const words = clean.split(/\s+/).filter(Boolean);
    if (allowSingleWord) {
      return words.length >= 2 || (words.length === 1 && clean.length >= 5);
    }
    return words.length >= 2;
  }
}

/**
 * Parses subject tables across school marksheets regardless of horizontal margin crop
 * using dynamic header column detection, arithmetic (theory + ia == total), and word numbers.
 */

export interface ParsedSchoolSubject {
  subjectCode?: string;
  subjectName: string;
  total: number;
  max: number;
  grade?: string;
  bbox?: OcrBoundingBox;
}

export interface ParsedSchoolSubjectTableResult {
  subjects: ParsedSchoolSubject[];
  totalObtained: number;
  totalMax: number;
  pageNumber: number;
  totalsBbox?: OcrBoundingBox;
}

export function extractSchoolSubjectsFromPages(
  pages: OcrPage[]
): ParsedSchoolSubjectTableResult | null {
  return parseDynamicSubjectTable(buildSpatialRows(pages));
}

export function parseDynamicSubjectTable(
  spatialRows: SpatialRow[]
): ParsedSchoolSubjectTableResult | null {
  if (!spatialRows || spatialRows.length < 6) return null;

  const byPage = new Map<number, SpatialRow[]>();
  for (const r of spatialRows) {
    const arr = byPage.get(r.pageNumber) || [];
    arr.push(r);
    byPage.set(r.pageNumber, arr);
  }

  for (const [pageNumber, pageRows] of byPage.entries()) {
    let headerIdx = pageRows.findIndex((r) =>
      /(?:MARKS\s*OBTAINED|SUBJECT\s*(?:CODE|NAME)|THEORY|SUB\.\s*CODE|विषय)/i.test(r.text)
    );
    if (headerIdx >= 0) {
      for (let k = headerIdx; k < Math.min(pageRows.length, headerIdx + 4); k++) {
        if (/\bTOTAL\b/i.test(pageRows[k]!.text) && !/IN\s*WORDS/i.test(pageRows[k]!.text.replace(/TOTAL/i, ''))) {
          headerIdx = k;
          break;
        }
        if (/\bTHEORY\b/i.test(pageRows[k]!.text) || /\bTOTAL\b/i.test(pageRows[k]!.text)) {
          headerIdx = k;
        }
      }
    }

    const footerIdx = pageRows.findIndex(
      (r, idx) =>
        idx > Math.max(0, headerIdx) &&
        /(?:GRAND\s*TOTAL|CO-?SCHOLASTIC|RESULT|PASSINFIRSTDIVISION|DATED\s*:|CONTROLLER\s*OF\s*EXAM)/i.test(
          r.text
        )
    );

    let detectedTotalX: number | null = null;
    const headerWindow = pageRows.slice(
      Math.max(0, headerIdx - 2),
      Math.min(pageRows.length, Math.max(2, headerIdx + 3))
    );
    for (const hr of headerWindow) {
      for (const seg of hr.items) {
        for (const w of seg.words.length > 0 ? seg.words : [{ text: seg.text, bbox: seg.bbox }]) {
          if (/^total$/i.test(w.text.trim()) || /^total\|/i.test(w.text.trim())) {
            detectedTotalX = w.bbox.x;
            break;
          }
        }
        if (detectedTotalX !== null) break;
      }
      if (detectedTotalX !== null) break;
    }

    const startY = headerIdx >= 0 ? pageRows[headerIdx]!.y + 0.012 : 0.42;
    const endY = footerIdx >= 0 ? pageRows[footerIdx]!.y : 0.88;

    const subjects: ParsedSchoolSubject[] = [];

    for (const row of pageRows) {
      if (row.y < startY || row.y >= endY) continue;
      const isCoScholastic =
        row.items.some((l) => /\b(500|502|503)\b/.test(l.text)) ||
        /WORK\s*EXPERIENCE|GENERAL\s*STUDIES|HEALTH\s*(?:&|AND)\s*PHYSICAL/i.test(row.text);
      if (isCoScholastic) continue;
      if (/(?:TOTAL\s*\|\s*TOTAL|THEORY|SUBJECT|POSITIONAL|GRADE|MARKS\s*OBTAINED|ADDITIONAL\s*SUB)/i.test(row.text)) {
        continue;
      }

      let subjectCode: string | undefined;
      const nameParts: string[] = [];
      let detectedGrade: string | undefined;
      const numTokens: Array<{ val: number; x: number; bbox: OcrBoundingBox }> = [];

      for (const seg of row.items) {
        const words = seg.words.length > 0 ? seg.words : [{ text: seg.text, bbox: seg.bbox, confidence: seg.confidence }];
        for (const w of words) {
          const cleanTok = w.text.trim();
          if (!cleanTok) continue;
          if (!subjectCode && w.bbox.x < 0.25 && /^\d{3}[A-Z]?$/.test(cleanTok)) {
            subjectCode = cleanTok;
            continue;
          }
          if (/^\d{2,3}$/.test(cleanTok)) {
            const val = parseInt(cleanTok, 10);
            if (val >= 0 && val <= 100 && w.bbox.x >= 0.25) {
              numTokens.push({ val, x: w.bbox.x, bbox: w.bbox });
            }
          } else if (w.bbox.x >= 0.72 && /^(?:A1|A2|B1|B2|C1|C2|D1|D2|E|P|F)$/i.test(cleanTok)) {
            detectedGrade = cleanTok.toUpperCase();
          } else if (
            w.bbox.x >= 0.1 &&
            w.bbox.x < 0.56 &&
            /[A-Za-z]{2,}/.test(cleanTok) &&
            !NUMBER_WORDS_CHECK_RX.test(cleanTok)
          ) {
            nameParts.push(cleanTok);
          }
        }
      }

      let matchedTotal: { val: number; bbox?: OcrBoundingBox } | null = null;

      // Priority 1: Token inside dynamically detected Total column window (or default 0.56..0.68)
      const minColX = detectedTotalX !== null ? Math.max(0.35, detectedTotalX - 0.04) : 0.56;
      const maxColX = detectedTotalX !== null ? Math.min(0.85, detectedTotalX + 0.08) : 0.68;
      const minScore = detectedTotalX !== null ? 0 : 20;
      const colMatches = numTokens.filter(
        (n) => n.x >= minColX && n.x <= maxColX && n.val >= minScore && n.val <= 100
      );
      if (colMatches.length > 0) {
        matchedTotal = {
          val: colMatches[colMatches.length - 1]!.val,
          bbox: colMatches[colMatches.length - 1]!.bbox,
        };
      }

      // Priority 2: Arithmetic triplet check (theory + practical = total)
      if (!matchedTotal && numTokens.length >= 3) {
        const sortedNums = [...numTokens].sort((a, b) => a.x - b.x);
        for (let a = 0; a < sortedNums.length - 2; a++) {
          const n1 = sortedNums[a]!;
          const n2 = sortedNums[a + 1]!;
          const n3 = sortedNums[a + 2]!;
          if (n1.val > 0 && n2.val > 0 && n1.val + n2.val === n3.val && n3.val <= 100) {
            matchedTotal = { val: n3.val, bbox: n3.bbox };
            break;
          }
        }
      }

      // Priority 3: Word-number column fallback
      if (!matchedTotal) {
        for (const seg of row.items) {
          const parsed = parseWordNumber(seg.text);
          if (parsed !== null && parsed > 0 && parsed <= 100) {
            matchedTotal = { val: parsed, bbox: seg.bbox };
            break;
          }
        }
      }

      if (matchedTotal) {
        const subjectName = nameParts.join(' ').replace(/\s+/g, ' ').trim() || subjectCode || `Subject ${subjects.length + 1}`;
        subjects.push({
          subjectCode,
          subjectName,
          total: matchedTotal.val,
          max: 100,
          grade: detectedGrade,
          bbox: matchedTotal.bbox,
        });
      }
    }

    if (subjects.length >= 3) {
      const academicSubs = subjects.slice(0, 6);
      const totalObtained = academicSubs.reduce((sum, s) => sum + s.total, 0);
      const totalMax = academicSubs.length * 100;
      const totalsBbox = enclosingBbox(academicSubs.map((s) => s.bbox));
      return {
        subjects: academicSubs,
        totalObtained,
        totalMax,
        pageNumber,
        totalsBbox,
      };
    }
  }

  return null;
}

const NUMBER_WORDS_CHECK_RX =
  /^(?:ZERO|ONE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE|TEN|ELEVEN|TWELVE|THIRTEEN|FOURTEEN|FIFTEEN|SIXTEEN|SEVENTEEN|EIGHTEEN|NINETEEN|TWENTY|THIRTY|FORTY|FIFTY|SIXTY|SEVENTY|EIGHTY|NINETY|HUNDRED)$/i;
