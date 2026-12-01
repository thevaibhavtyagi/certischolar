import type { ICategoryExtractor, ExtractorContext, RawFieldCandidate } from './base.extractor.js';
import {
  buildSpatialRows,
  cleanHonorificSpacing,
  findValueBySpatialLabels,
  parseIndianCurrencyWords,
  type SpatialRow,
} from '../spatial-helper.js';

export class IncomeExtractor implements ICategoryExtractor {
  extract(context: ExtractorContext): RawFieldCandidate[] {
    const { fullText, pages } = context;
    const candidates: RawFieldCandidate[] = [];

    const spatialRows = buildSpatialRows(pages);
    const orderedText =
      spatialRows.length > 0 ? spatialRows.map((r) => r.text).join('\n') : fullText;
    const searchText = `${orderedText}\n${fullText}`;

    // 1. Beneficiary / Student Name (handles "This is certify that Mr.KARSHANNARANGOJIYA", "Shri/Smt", "Applicant Name")
    const parseBeneficiary = (raw: string): string | null => {
      const cleaned = cleanHonorificSpacing(raw)
        .replace(/^(?:that|is|to|certify|beneficiary\s*name|applicant\s*name|name)\b[\s：:\-]*/i, '')
        .replace(/\b(?:s\/o|d\/o|w\/o|son\s*of|daughter\s*of|wife\s*of|father|caste|resident|residing|village|district|whose)\b.*$/i, '')
        .replace(/[^\w\s\.]+$/g, '')
        .trim();
      if (!cleaned || cleaned.length < 3 || cleaned.length > 60) return null;
      if (/^(?:government|income|certificate|annual|family|gujarat|india|digital|office)$/i.test(cleaned)) {
        return null;
      }
      return cleaned;
    };

    const benSpatial = findValueBySpatialLabels(
      spatialRows,
      [
        /(?:this\s*is\s*(?:to\s*)?certif(?:y|ied)\s*(?:that)?|certify\s*that)/i,
        /(?:beneficiary(?:\s*name)?|name\s*of\s*(?:the\s*)?(?:applicant|beneficiary|candidate|person)|applicant(?:\s*name)?)/i,
      ],
      parseBeneficiary,
      { checkBelow: true, checkAbove: false, maxRightGap: 0.55 }
    );

    if (benSpatial) {
      candidates.push({
        fieldName: 'beneficiary_name',
        rawValue: benSpatial.value,
        contextHint: benSpatial.evidence,
        preferredPage: benSpatial.pageNumber,
        preferredBbox: benSpatial.bbox,
        sourceEvidenceOverride: benSpatial.evidence,
      });
    } else {
      const nameMatch =
        searchText.match(/(?:beneficiary(?:\s*name)?|name\s*of\s*(?:applicant|beneficiary)|certif(?:y|ied)\s*(?:that)?)\s*[:\-]?\s*([A-Za-z\s\.\,\'\-]+?)(?=\n|\r|s\/o|d\/o|w\/o|son\s*of|daughter\s*of|father|caste|resident|residing|$)/i) ||
        searchText.match(/(?:shri|smt|kumari|mr\.?|ms\.?)\s*([A-Z][A-Za-z\s]{2,45})/);
      if (nameMatch?.[1]) {
        const val = parseBeneficiary(nameMatch[1]) || nameMatch[1].trim();
        candidates.push({
          fieldName: 'beneficiary_name',
          rawValue: val,
          contextHint: nameMatch[0].trim(),
        });
      }
    }

    // 2. Father / Guardian / Husband Name (handles "Son of  NARANBHAI", "S/O", "Father's Name:")
    const parseFather = (raw: string): string | null => {
      const cleaned = cleanHonorificSpacing(raw)
        .replace(/^(?:shri|mr\.?|late)\s+/i, '')
        .replace(/\b(?:residing|resident|village|taluka|district|annual|income|caste|at\s+post)\b.*$/i, '')
        .replace(/[^\w\s\.]+$/g, '')
        .trim();
      if (!cleaned || cleaned.length < 3 || cleaned.length > 55) return null;
      return cleaned;
    };

    const fatherSpatial = findValueBySpatialLabels(
      spatialRows,
      [
        /(?:father(?:'s)?\s*name|guardian(?:'s)?\s*name|husband(?:'s)?\s*name|\bs\/o\b|\bd\/o\b|\bw\/o\b|\bc\/o\b|son\s*of|daughter\s*of|wife\s*of)/i,
      ],
      parseFather,
      { checkBelow: true, checkAbove: false, maxRightGap: 0.50 }
    );

    if (fatherSpatial) {
      candidates.push({
        fieldName: 'father_or_guardian_name',
        rawValue: fatherSpatial.value,
        contextHint: fatherSpatial.evidence,
        preferredPage: fatherSpatial.pageNumber,
        preferredBbox: fatherSpatial.bbox,
        sourceEvidenceOverride: fatherSpatial.evidence,
      });
    } else {
      const fatherMatch = searchText.match(
        /(?:father(?:'s)?\s*name|guardian(?:'s)?\s*name|s\/o|d\/o|w\/o|son\s*of|daughter\s*of)\s*[:\-]?\s*([A-Za-z\s\.\,\'\-]+?)(?=\n|\r|resident|residing|village|annual|income|$)/i
      );
      if (fatherMatch?.[1]) {
        candidates.push({
          fieldName: 'father_or_guardian_name',
          rawValue: parseFather(fatherMatch[1]) || fatherMatch[1].trim(),
          contextHint: fatherMatch[0].trim(),
        });
      }
    }

    // 3. Annual Family Income (INR) - prioritize explicit Total/Family annual income over line items
    const parseIncomeDigits = (raw: string): string | null => {
      const m = raw.match(/(?:rs\.?|inr|\u20B9)?\s*([0-9\,]+(?:\.[0-9]+)?)\s*(?:\/[-=]|\bper\s*annum|\bannual|\bonly)?/i);
      if (!m?.[1]) return null;
      const numeric = parseFloat(m[1].replace(/,/g, ''));
      // Ignore trivial/zero parent breakdown line items when looking up primary total income
      if (!Number.isFinite(numeric) || numeric <= 0) return null;
      return m[1].trim();
    };

    const incomeSpatial = findValueBySpatialLabels(
      spatialRows,
      [
        /total\s*annual\s*income\s*(?:rs\.?|inr|\u20B9)?/i,
        /annual\s*(?:family\s*)?income\s*(?:from\s*all.*?)?(?:is|rs\.?|inr|\u20B9)?/i,
        /family\s*income/i,
      ],
      (txt) => {
        // Look specifically after 'is' or currency prefix first when inside long prose sentence
        const afterIs = txt.match(/(?:is|rs\.?|inr|\u20B9)\s*([0-9][0-9\,]*(?:\.[0-9]+)?)/i);
        if (afterIs?.[1]) return afterIs[1].trim();
        return parseIncomeDigits(txt);
      },
      { checkBelow: false, checkAbove: false, maxRightGap: 0.65 }
    );

    if (incomeSpatial) {
      candidates.push({
        fieldName: 'annual_income',
        rawValue: incomeSpatial.value,
        contextHint: incomeSpatial.evidence,
        preferredPage: incomeSpatial.pageNumber,
        preferredBbox: incomeSpatial.bbox,
        sourceEvidenceOverride: incomeSpatial.evidence,
      });
    } else {
      const incomeMatch =
        searchText.match(/(?:total\s*annual\s*income|annual\s*(?:family\s*)?income|family\s*income|income)[^\n\r]{0,60}?(?:rs\.?|inr|\u20B9|is)\s*([0-9][0-9\,]*(?:\.[0-9]+)?)/i) ||
        searchText.match(/(?:rs\.?|inr|\u20B9)\s*([0-9\,]+(?:\.[0-9]+)?)\s*(?:\/[-=]|per\s*annum|annual)/i);
      if (incomeMatch?.[1] && parseFloat(incomeMatch[1].replace(/,/g, '')) > 0) {
        candidates.push({
          fieldName: 'annual_income',
          rawValue: incomeMatch[1].trim(),
          contextHint: incomeMatch[0].trim(),
        });
      } else {
        // Fallback: Indian Words ("Rs. In words ( Ninety two Thousand Only )")
        const wordsMatch = searchText.match(/(?:in\s*words|rupees)\s*[\(\[:\-]*\s*([A-Za-z\s]{5,60}?)(?:\)|only|$)/i);
        if (wordsMatch?.[1]) {
          const parsedWords = parseIndianCurrencyWords(wordsMatch[1]);
          if (parsedWords !== null) {
            candidates.push({
              fieldName: 'annual_income',
              rawValue: String(parsedWords),
              contextHint: wordsMatch[0].trim(),
            });
          }
        }
      }
    }

    // 4. Certificate / Application Number (supports "Certificate No.:: 10/2025", UP/DL/MH/RJ state codes)
    const parseCertNo = (raw: string): string | null => {
      const cleaned = raw.replace(/^[：:\s\-]+/, '').trim();
      const m = cleaned.match(/^([A-Za-z0-9\-\/]{4,24})/);
      if (!m?.[1]) return null;
      const val = m[1];
      if (!/\d/.test(val)) return null;
      // Do not confuse an explicit DD/MM/YYYY date with a certificate number
      if (/^\d{2}\/\d{2}\/\d{4}$/.test(val)) return null;
      return val;
    };

    const certSpatial = findValueBySpatialLabels(
      spatialRows,
      [
        /(?:certificate\s*(?:no\.?|num(?:ber)?|id)|cert\.?\s*no\.?|application\s*(?:no\.?|id)|token\s*no\.?|barcode\s*no\.?|sl\.?\s*no\.?)/i,
      ],
      parseCertNo,
      { checkBelow: true, checkAbove: false, maxRightGap: 0.35 }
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
      const certNoMatch =
        searchText.match(/(?:certificate\s*(?:no\.?|num(?:ber)?)|cert\s*no\.?|application\s*no\.?|token\s*no\.?)\s*[：:\-]*\s*([A-Za-z0-9\-\/]{4,24})/i) ||
        searchText.match(/([A-Z]{2,4}\/[0-9]{4}\/[0-9]{4,12})/);
      if (certNoMatch?.[1]) {
        const val = parseCertNo(certNoMatch[1]);
        if (val) {
          candidates.push({
            fieldName: 'certificate_number',
            rawValue: val,
            contextHint: certNoMatch[0].trim(),
          });
        }
      }
    }

    // 5. Issuing Authority (all Indian state revenue designations, spaced or spaceless OCR)
    const AUTHORITY_PATTERNS: Array<{ rx: RegExp; canonical: string }> = [
      { rx: /talati\s*cum\s*mantri/i, canonical: 'Talati cum Mantri' },
      { rx: /naib\s*te?hsildar/i, canonical: 'Naib Tehsildar' },
      { rx: /ta?hsildar/i, canonical: 'Tahsildar / Tehsildar' },
      { rx: /sub[-\s]*divisional\s*magistrate|\bsdm\b/i, canonical: 'Sub-Divisional Magistrate (SDM)' },
      { rx: /sub[-\s]*divisional\s*officer|\bsdo\b/i, canonical: 'Sub-Divisional Officer (SDO)' },
      { rx: /mandal\s*revenue\s*officer|\bmro\b/i, canonical: 'Mandal Revenue Officer (MRO)' },
      { rx: /revenue\s*divisional\s*officer|\brdo\b/i, canonical: 'Revenue Divisional Officer (RDO)' },
      { rx: /village\s*administrative\s*officer|\bvao\b/i, canonical: 'Village Administrative Officer (VAO)' },
      { rx: /mamlatdar/i, canonical: 'Mamlatdar' },
      { rx: /circle\s*officer/i, canonical: 'Circle Officer' },
      { rx: /revenue\s*officer/i, canonical: 'Revenue Officer' },
      { rx: /revenue\s*inspector/i, canonical: 'Revenue Inspector' },
      { rx: /executive\s*magistrate/i, canonical: 'Executive Magistrate' },
      { rx: /district\s*magistrate/i, canonical: 'District Magistrate' },
      { rx: /deputy\s*commissioner/i, canonical: 'Deputy Commissioner' },
      { rx: /block\s*development\s*officer|\bbdo\b/i, canonical: 'Block Development Officer' },
      { rx: /competent\s*authority/i, canonical: 'Competent Authority' },
      { rx: /patwari|talathi|gram\s*sevak|sarpanch|anchaladhikari/i, canonical: 'Revenue / Panchayat Authority' },
    ];

    let authorityCandidate: RawFieldCandidate | null = null;
    for (const row of spatialRows) {
      for (const seg of row.items) {
        const hit = AUTHORITY_PATTERNS.find((p) => p.rx.test(seg.text));
        if (hit) {
          authorityCandidate = {
            fieldName: 'issuing_authority',
            rawValue: hit.canonical,
            contextHint: seg.text,
            preferredPage: row.pageNumber,
            preferredBbox: seg.bbox,
            sourceEvidenceOverride: seg.text,
          };
          break;
        }
      }
      if (authorityCandidate) break;
    }

    if (!authorityCandidate) {
      for (const hit of AUTHORITY_PATTERNS) {
        const m = searchText.match(hit.rx);
        if (m) {
          authorityCandidate = {
            fieldName: 'issuing_authority',
            rawValue: hit.canonical,
            contextHint: m[0],
          };
          break;
        }
      }
    }

    if (!authorityCandidate) {
      const genericAuth = searchText.match(
        /(?:issuing\s*authority|issued\s*by|digitally\s*signed\s*by)\s*[：:\-]?\s*([A-Za-z\s\.]{4,50})(?=\n|\r|$)/i
      );
      if (genericAuth?.[1]) {
        authorityCandidate = {
          fieldName: 'issuing_authority',
          rawValue: genericAuth[1].trim(),
          contextHint: genericAuth[0].trim(),
        };
      }
    }

    if (authorityCandidate) {
      candidates.push(authorityCandidate);
    }

    // 6. Date of Issue (supports "Date :: 16/04/2025", "Date of Issue", "Dated", etc.)
    const parseDateToken = (raw: string): string | null => {
      const m = raw.match(/(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4}|\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}|\d{1,2}[\s\-]+[A-Za-z]{3,9}[\s\-]+\d{4})/);
      return m?.[1] ? m[1].trim() : null;
    };

    const dateSpatial = findValueBySpatialLabels(
      spatialRows,
      [
        /(?:date\s*of\s*issue|issue\s*date|dated|(?<![a-z])date\b|दिनांक)/i,
      ],
      parseDateToken,
      { checkBelow: true, checkAbove: false, maxRightGap: 0.40 }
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
        /(?:date\s*of\s*issue|issue\s*date|dated|\bdate\b)\s*[：:\-]*\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/i
      );
      if (dateMatch?.[1]) {
        candidates.push({
          fieldName: 'issue_date',
          rawValue: dateMatch[1].trim(),
          contextHint: dateMatch[0].trim(),
        });
      }
    }

    // 7. Validity Period / Financial Year (never captures unrelated currency text)
    const validitySpatial = this.extractValidityPeriod(spatialRows, searchText);
    if (validitySpatial) {
      candidates.push(validitySpatial);
    }

    return candidates;
  }

  private extractValidityPeriod(
    spatialRows: SpatialRow[],
    searchText: string
  ): RawFieldCandidate | null {
    // Pattern 1: Explicit duration or expiry date ("valid for three years...", "validforthreeyears...", "Valid up to 31/03/2027")
    const spacelessDurRx =
      /valid\s*(?:for|up\s*to|till)\s*(one|two|three|four|five|\d{1,2})\s*(years|year|yrs|yr|months|month)/i;
    const durationRx =
      /(?:valid\s*(?:for|up\s*to|till|until)|validity\s*(?:period)?)\s*[：:\-]?\s*(three\s*years?|two\s*years?|one\s*year|\d{1,2}\s*(?:years?|yrs?|months?)|\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/i;

    for (const row of spatialRows) {
      const m = row.text.match(spacelessDurRx) || row.text.match(durationRx);
      if (m) {
        const cleanDuration =
          m[2] !== undefined
            ? `Valid for ${m[1]!.trim()} ${m[2]!.trim()}`
            : `Valid ${m[1]!.replace(/^(three|two|one|four|five)(years?|yrs?|months?)$/i, 'for $1 $2').trim()}`;
        return {
          fieldName: 'validity_period',
          rawValue: cleanDuration,
          contextHint: row.text,
          preferredPage: row.pageNumber,
          preferredBbox: row.items[0]?.bbox,
          sourceEvidenceOverride: row.text,
        };
      }
    }

    // Pattern 2: Financial / Assessment Year WITH digits only (e.g., "Financial Year: 2025-26")
    const fyRx = /(?:financial\s*year|assessment\s*year|f\.?\s*y\.?)\s*[：:\-]?\s*(20\d{2}\s*(?:-|to|\/)\s*\d{2,4}|20\d{2})/i;
    for (const row of spatialRows) {
      const fy = row.text.match(fyRx);
      if (fy?.[1]) {
        return {
          fieldName: 'validity_period',
          rawValue: `FY ${fy[1].trim()}`,
          contextHint: row.text,
          preferredPage: row.pageNumber,
          preferredBbox: row.items[0]?.bbox,
          sourceEvidenceOverride: row.text,
        };
      }
    }

    const fallbackDuration = searchText.match(durationRx) || searchText.match(spacelessDurRx) || searchText.match(fyRx);
    if (fallbackDuration?.[1]) {
      const val = fallbackDuration[2]
        ? `Valid for ${fallbackDuration[1].trim()} ${fallbackDuration[2].trim()}`
        : fallbackDuration[1].trim();
      return {
        fieldName: 'validity_period',
        rawValue: val,
        contextHint: fallbackDuration[0].trim(),
      };
    }

    return null;
  }
}
