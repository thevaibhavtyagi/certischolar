import { describe, it, expect } from 'vitest';
import { DocumentCategory, ExtractionReviewReason } from '@certischolar/shared';
import { fieldExtractorService } from '@certischolar/shared/pipeline';

describe('Module M4: FieldExtractorService', () => {
  it('should cleanly extract marksheet fields and verify consistent percentage', () => {
    const fullText = `
      CENTRAL BOARD OF SECONDARY EDUCATION
      MARKS STATEMENT - SENIOR SCHOOL CERTIFICATE EXAMINATION 2023
      Roll No: 12654321
      Candidate Name: AARAV SHARMA
      Mother's Name: SUNITA SHARMA
      Father's Name: RAJESH SHARMA
      Total Marks Obtained: 450
      Maximum Marks: 500
      Percentage: 90.00%
      Result / Division: PASS IN FIRST DIVISION
    `;

    const outcome = fieldExtractorService.extract({
      fullText,
      category: DocumentCategory.ACADEMIC_MARKSHEET,
      pages: [
        {
          page_number: 1,
          width: 800,
          height: 1100,
          text: fullText,
          lines: [
            {
              text: 'Candidate Name: AARAV SHARMA',
              confidence: 0.95,
              bbox: { x: 0.1, y: 0.2, width: 0.5, height: 0.03 },
              words: [
                { text: 'Candidate', confidence: 0.96, bbox: { x: 0.1, y: 0.2, width: 0.15, height: 0.03 } },
                { text: 'Name:', confidence: 0.95, bbox: { x: 0.26, y: 0.2, width: 0.08, height: 0.03 } },
                { text: 'AARAV', confidence: 0.95, bbox: { x: 0.35, y: 0.2, width: 0.1, height: 0.03 } },
                { text: 'SHARMA', confidence: 0.94, bbox: { x: 0.46, y: 0.2, width: 0.14, height: 0.03 } },
              ],
            },
          ],
        },
      ],
    });

    expect(outcome.detectedCategory).toBe(DocumentCategory.ACADEMIC_MARKSHEET);
    expect(outcome.requiresReview).toBe(false);
    expect(outcome.missingRequiredCount).toBe(0);
    expect(outcome.validationWarnings).toHaveLength(0);

    const nameField = outcome.fields.find((f) => f.fieldName === 'candidate_name');
    expect(nameField?.value).toBe('AARAV SHARMA');
    expect(nameField?.confidence).toBeGreaterThanOrEqual(0.85);
    expect(nameField?.bbox).toBeDefined();

    const rollField = outcome.fields.find((f) => f.fieldName === 'roll_number');
    expect(rollField?.value).toBe('12654321');

    const totalField = outcome.fields.find((f) => f.fieldName === 'total_marks_obtained');
    expect(totalField?.value).toBe(450);

    const maxField = outcome.fields.find((f) => f.fieldName === 'maximum_marks');
    expect(maxField?.value).toBe(500);

    const pctField = outcome.fields.find((f) => f.fieldName === 'percentage');
    expect(pctField?.value).toBe(90.0);

    // Core authenticity disclaimer verification
    expect(outcome.disclaimer).toContain('OCR and internal consistency checks do not prove document authenticity');
  });

  it('should detect a printed percentage that disagrees with recomputed marks (Consistency Check)', () => {
    const fullText = `
      CENTRAL BOARD OF SECONDARY EDUCATION
      Roll No: 99887766
      Candidate Name: ROHAN VERMA
      Passing Year: 2023
      Total Marks Obtained: 400
      Maximum Marks: 500
      Percentage: 88.00%
      Division: First
    `;

    // (400 / 500) * 100 = 80%, but printed percentage says 88%
    const outcome = fieldExtractorService.extract({
      fullText,
      category: DocumentCategory.ACADEMIC_MARKSHEET,
    });

    expect(outcome.requiresReview).toBe(true);
    expect(outcome.reviewReason).toBe(ExtractionReviewReason.VALIDATION_FAILED);

    const pctWarning = outcome.validationWarnings.find((w) => w.ruleName === 'percentage_consistency');
    expect(pctWarning).toBeDefined();
    expect(pctWarning?.message).toContain('disagrees with recomputed marks ratio');

    const pctField = outcome.fields.find((f) => f.fieldName === 'percentage');
    expect(pctField?.validationStatus).toBe('warning');
  });

  it('should detect obtained marks exceeding maximum marks and flag invalid', () => {
    const fullText = `
      CENTRAL BOARD OF SECONDARY EDUCATION
      Roll No: 11223344
      Candidate Name: ANANYA IYER
      Passing Year: 2023
      Total Marks Obtained: 550
      Maximum Marks: 500
      Percentage: 95.00%
    `;

    const outcome = fieldExtractorService.extract({
      fullText,
      category: DocumentCategory.ACADEMIC_MARKSHEET,
    });

    expect(outcome.requiresReview).toBe(true);
    expect(outcome.reviewReason).toBe(ExtractionReviewReason.VALIDATION_FAILED);

    const ratioWarning = outcome.validationWarnings.find((w) => w.ruleName === 'marks_ratio_consistency');
    expect(ratioWarning).toBeDefined();
    expect(ratioWarning?.message).toContain('cannot exceed maximum marks');
  });

  it('should extract income certificate details and validate positive income', () => {
    const fullText = `
      GOVERNMENT OF UTTAR PRADESH - REVENUE DEPARTMENT
      INCOME CERTIFICATE
      Certificate No: UP/2023/INC/9876543
      This is to certify that Shri ARUN PATEL
      Father's Name: DINESH PATEL
      Annual Family Income: Rs. 1,20,000/-
      Issuing Authority: Tahsildar
      Date of Issue: 15/06/2023
      Validity: Financial Year 2023-2024
    `;

    const outcome = fieldExtractorService.extract({
      fullText,
      category: DocumentCategory.INCOME_CERTIFICATE,
    });

    expect(outcome.requiresReview).toBe(false);
    const incomeField = outcome.fields.find((f) => f.fieldName === 'annual_income');
    expect(incomeField?.value).toBe(120000);
    expect(incomeField?.dataType).toBe('currency');

    const authorityField = outcome.fields.find((f) => f.fieldName === 'issuing_authority');
    expect(authorityField?.value).toContain('Tahsildar');

    const dateField = outcome.fields.find((f) => f.fieldName === 'issue_date');
    expect(dateField?.value).toBe('2023-06-15');
  });

  it('should extract identity document details (Aadhaar card)', () => {
    const fullText = `
      GOVERNMENT OF INDIA
      UNIQUE IDENTIFICATION AUTHORITY OF INDIA
      Name: PRIYA SUNDARAM
      DOB: 24/11/2002
      Gender: FEMALE
      Address: 42 Palm Avenue, Anna Nagar, Chennai 600040
      9876 5432 1098
    `;

    const outcome = fieldExtractorService.extract({
      fullText,
      category: DocumentCategory.IDENTITY_DOCUMENT,
    });

    expect(outcome.requiresReview).toBe(false);
    const idField = outcome.fields.find((f) => f.fieldName === 'identity_number');
    expect(idField?.value).toBe('9876 5432 1098');

    const dobField = outcome.fields.find((f) => f.fieldName === 'date_of_birth');
    expect(dobField?.value).toBe('2002-11-24');

    const genderField = outcome.fields.find((f) => f.fieldName === 'gender');
    expect(genderField?.value).toBe('FEMALE');
  });

  it('should escalate to review when a required field is missing from OCR text', () => {
    const fullText = `
      BOARD OF EXAMINATION
      Candidate Name: MEERA NAIR
      Examination Year: 2023
      Percentage: 85.00%
      Division: First
    `;
    // Notice: Roll Number is missing completely!

    const outcome = fieldExtractorService.extract({
      fullText,
      category: DocumentCategory.ACADEMIC_MARKSHEET,
    });

    expect(outcome.requiresReview).toBe(true);
    expect(outcome.reviewReason).toBe(ExtractionReviewReason.MISSING_REQUIRED_FIELD);
    expect(outcome.missingRequiredCount).toBeGreaterThan(0);

    const rollField = outcome.fields.find((f) => f.fieldName === 'roll_number');
    expect(rollField?.value).toBeNull();
    expect(rollField?.isLowConfidence).toBe(true);
    expect(rollField?.validationStatus).toBe('invalid');
  });

  it('should cleanly extract real CBSE Class 10 marksheet with subject table and OCR variations', () => {
    const fullText = `
      036645
      CENTRAL BOARD OF SECONDARYEDUCATION
      MARKS STATEMENT CUM CERTIFICATE
      SECONDARYSCHOOL EXAMINATION, 2022
      VAIBHAV TYAGI
      This is to certify that
      25181418
      Roi! No.
      SUDHA TYAGI
      Mother's Name
      RAJNESH TYAGI
      Father's Name
      MARKS OBTAINED
      SUB. SUBJECT THEORY IA/T.PR. TOTAL TOTAL(INWORDS) GRADE
      184 ENGLISHLNG & LIT. 053 018 071 SEVENTY ONE C1
      002 HINDICOURSE-A 063 017 080 EIGHTY B2
      041 MATHEMATICS STANDARD 027 019 046 FORTY SIX D1
      086 SCIENCE 034 018 052 FIFTY TWO C2
      087 SOCIAL SCIENCE 062 018 080 EIGHTY B2
      402 INFORMATION TECHNOLOGY 023 048 071 SEVENTY ONE C1
      Result PASS
    `;

    const pages = [
      {
        page_number: 1,
        width: 1000,
        height: 1400,
        text: fullText,
        lines: [
          { text: 'CENTRAL BOARD OF SECONDARYEDUCATION', confidence: 0.99, bbox: { x: 0.21, y: 0.16, width: 0.55, height: 0.02 } },
          { text: 'SECONDARYSCHOOL EXAMINATION, 2022', confidence: 0.99, bbox: { x: 0.28, y: 0.24, width: 0.41, height: 0.02 } },
          { text: 'VAIBHAV TYAGI', confidence: 0.99, bbox: { x: 0.24, y: 0.28, width: 0.12, height: 0.015 } },
          { text: 'This is to certify that', confidence: 0.99, bbox: { x: 0.06, y: 0.29, width: 0.11, height: 0.012 } },
          { text: '25181418', confidence: 0.99, bbox: { x: 0.15, y: 0.32, width: 0.06, height: 0.012 } },
          { text: 'Roi! No.', confidence: 0.99, bbox: { x: 0.07, y: 0.32, width: 0.04, height: 0.012 } },
          { text: 'TOTALTOTAL', confidence: 0.99, bbox: { x: 0.61, y: 0.55, width: 0.10, height: 0.015 } },
          // Subject lines with spatial total marks at x=0.628
          { text: '184', bbox: { x: 0.09, y: 0.58, width: 0.02, height: 0.01 } },
          { text: '053', bbox: { x: 0.48, y: 0.58, width: 0.02, height: 0.01 } },
          { text: '018', bbox: { x: 0.55, y: 0.58, width: 0.02, height: 0.01 } },
          { text: '071', bbox: { x: 0.628, y: 0.58, width: 0.02, height: 0.01 } },
          { text: '002', bbox: { x: 0.09, y: 0.60, width: 0.02, height: 0.01 } },
          { text: '063', bbox: { x: 0.48, y: 0.60, width: 0.02, height: 0.01 } },
          { text: '017', bbox: { x: 0.55, y: 0.60, width: 0.02, height: 0.01 } },
          { text: '080', bbox: { x: 0.628, y: 0.60, width: 0.02, height: 0.01 } },
          { text: '041', bbox: { x: 0.09, y: 0.62, width: 0.02, height: 0.01 } },
          { text: '027', bbox: { x: 0.48, y: 0.62, width: 0.02, height: 0.01 } },
          { text: '019', bbox: { x: 0.55, y: 0.62, width: 0.02, height: 0.01 } },
          { text: '046', bbox: { x: 0.628, y: 0.62, width: 0.02, height: 0.01 } },
          { text: '086', bbox: { x: 0.09, y: 0.64, width: 0.02, height: 0.01 } },
          { text: '034', bbox: { x: 0.48, y: 0.64, width: 0.02, height: 0.01 } },
          { text: '018', bbox: { x: 0.55, y: 0.64, width: 0.02, height: 0.01 } },
          { text: '052', bbox: { x: 0.628, y: 0.64, width: 0.02, height: 0.01 } },
          { text: '087', bbox: { x: 0.09, y: 0.67, width: 0.02, height: 0.01 } },
          { text: '062', bbox: { x: 0.48, y: 0.67, width: 0.02, height: 0.01 } },
          { text: '018', bbox: { x: 0.55, y: 0.67, width: 0.02, height: 0.01 } },
          { text: '080', bbox: { x: 0.628, y: 0.67, width: 0.02, height: 0.01 } },
          { text: '402', bbox: { x: 0.08, y: 0.73, width: 0.02, height: 0.01 } },
          { text: '023', bbox: { x: 0.48, y: 0.73, width: 0.02, height: 0.01 } },
          { text: '048', bbox: { x: 0.55, y: 0.73, width: 0.02, height: 0.01 } },
          { text: '071', bbox: { x: 0.628, y: 0.73, width: 0.02, height: 0.01 } },
          { text: 'Result PASS', confidence: 0.99, bbox: { x: 0.55, y: 0.80, width: 0.15, height: 0.02 } },
        ],
      },
    ];

    const outcome = fieldExtractorService.extract({
      fullText,
      pages: pages as any,
      category: DocumentCategory.ACADEMIC_MARKSHEET,
    });

    expect(outcome.detectedCategory).toBe(DocumentCategory.ACADEMIC_MARKSHEET);
    expect(outcome.missingRequiredCount).toBe(0);
    expect(outcome.validationWarnings).toHaveLength(0);

    const nameField = outcome.fields.find((f) => f.fieldName === 'candidate_name');
    expect(nameField?.value).toBe('VAIBHAV TYAGI');
    expect(nameField?.confidence).toBeGreaterThanOrEqual(0.85);

    const rollField = outcome.fields.find((f) => f.fieldName === 'roll_number');
    expect(rollField?.value).toBe('25181418');

    const boardField = outcome.fields.find((f) => f.fieldName === 'institution_name');
    expect(boardField?.value).toBe('CENTRAL BOARD OF SECONDARY EDUCATION');

    const yearField = outcome.fields.find((f) => f.fieldName === 'examination_year');
    expect(yearField?.value).toBe(2022);

    const totalField = outcome.fields.find((f) => f.fieldName === 'total_marks_obtained');
    expect(totalField?.value).toBe(400);

    const maxField = outcome.fields.find((f) => f.fieldName === 'maximum_marks');
    expect(maxField?.value).toBe(600);

    const pctField = outcome.fields.find((f) => f.fieldName === 'percentage');
    expect(pctField?.value).toBe(66.67);

    const gradeField = outcome.fields.find((f) => f.fieldName === 'division_or_grade');
    expect(gradeField?.value).toBe('PASS');
  });

  it('should route unknown/unsupported documents immediately to review', () => {
    const fullText = 'Random unstructured text with no recognizable document headers.';
    const outcome = fieldExtractorService.extract({
      fullText,
      category: DocumentCategory.UNKNOWN_UNSUPPORTED,
    });

    expect(outcome.requiresReview).toBe(true);
    expect(outcome.reviewReason).toBe(ExtractionReviewReason.UNSUPPORTED_PROFILE);
    expect(outcome.fields).toHaveLength(0);
  });

  it('should not falsely bind long derived division labels onto short unrelated OCR tokens', () => {
    const fullText = `
      CENTRAL BOARD OF SECONDARY EDUCATION
      Candidate Name: TEST STUDENT
      Roll No: 12345678
      Result: FIRST DIVISION WITH DISTINCTION
    `;
    const outcome = fieldExtractorService.extract({
      fullText,
      category: DocumentCategory.ACADEMIC_MARKSHEET,
      pages: [
        {
          page_number: 1,
          width: 600,
          height: 800,
          text: fullText,
          lines: [
            {
              text: 'AT',
              confidence: 0.99,
              bbox: { x: 0.1, y: 0.5, width: 0.05, height: 0.02 },
              words: [{ text: 'AT', confidence: 0.99, bbox: { x: 0.1, y: 0.5, width: 0.05, height: 0.02 } }],
            },
            {
              text: 'Result: FIRST DIVISION WITH DISTINCTION',
              confidence: 0.98,
              bbox: { x: 0.2, y: 0.8, width: 0.5, height: 0.03 },
              words: [
                { text: 'FIRST', confidence: 0.98, bbox: { x: 0.3, y: 0.8, width: 0.08, height: 0.03 } },
                { text: 'DIVISION', confidence: 0.98, bbox: { x: 0.39, y: 0.8, width: 0.12, height: 0.03 } },
              ],
            },
          ],
        },
      ],
    });

    const divField = outcome.fields.find((f) => f.fieldName === 'division_or_grade');
    expect(divField?.bbox).toBeDefined();
    expect(divField?.bbox?.y).toBeCloseTo(0.8, 2);
  });

  it('should accurately extract jittered CBSE Class 12 marksheet fields, distinguish Roll No from Regn No, and aggregate 6 academic subjects', () => {
    const pages = [
      {
        page_number: 1,
        width: 800,
        height: 1120,
        text: '',
        lines: [
          {
            text: 'Regn. No.',
            confidence: 0.96,
            bbox: { x: 0.72, y: 0.08, width: 0.06, height: 0.015 },
            words: [{ text: 'Regn. No.', confidence: 0.96, bbox: { x: 0.72, y: 0.08, width: 0.06, height: 0.015 } }],
          },
          {
            text: 'U224/99001/0012',
            confidence: 0.99,
            bbox: { x: 0.79, y: 0.08, width: 0.12, height: 0.015 },
            words: [{ text: 'U224/99001/0012', confidence: 0.99, bbox: { x: 0.79, y: 0.08, width: 0.12, height: 0.015 } }],
          },
          {
            text: 'CENTRAL BOARD OF SECONDARY EDUCATION',
            confidence: 0.99,
            bbox: { x: 0.22, y: 0.16, width: 0.56, height: 0.025 },
            words: [
              { text: 'CENTRAL BOARD OF SECONDARY EDUCATION', confidence: 0.99, bbox: { x: 0.22, y: 0.16, width: 0.56, height: 0.025 } },
            ],
          },
          {
            text: 'SENIOR SCHOOL CERTIFICATE EXAMINATION, 2024',
            confidence: 0.98,
            bbox: { x: 0.28, y: 0.22, width: 0.44, height: 0.02 },
            words: [
              { text: 'SENIOR', confidence: 0.98, bbox: { x: 0.28, y: 0.22, width: 0.08, height: 0.02 } },
              { text: '2024', confidence: 0.98, bbox: { x: 0.66, y: 0.22, width: 0.06, height: 0.02 } },
            ],
          },
          // Jittered split row: "This is to" / "certify" / "that" / "ROHAN VERMA"
          {
            text: 'This is to',
            confidence: 0.95,
            bbox: { x: 0.1, y: 0.28, width: 0.08, height: 0.015 },
            words: [{ text: 'This is to', confidence: 0.95, bbox: { x: 0.1, y: 0.28, width: 0.08, height: 0.015 } }],
          },
          {
            text: 'ROHAN VERMA',
            confidence: 0.99,
            bbox: { x: 0.3, y: 0.284, width: 0.14, height: 0.015 },
            words: [{ text: 'ROHAN VERMA', confidence: 0.99, bbox: { x: 0.3, y: 0.284, width: 0.14, height: 0.015 } }],
          },
          {
            text: 'certify that',
            confidence: 0.94,
            bbox: { x: 0.185, y: 0.288, width: 0.09, height: 0.015 },
            words: [{ text: 'certify that', confidence: 0.94, bbox: { x: 0.185, y: 0.288, width: 0.09, height: 0.015 } }],
          },
          // Split Roll + No. + 25601122
          {
            text: 'Roll No.',
            confidence: 0.97,
            bbox: { x: 0.1, y: 0.315, width: 0.07, height: 0.015 },
            words: [
              { text: 'Roll', confidence: 0.97, bbox: { x: 0.1, y: 0.315, width: 0.03, height: 0.015 } },
              { text: 'No.', confidence: 0.97, bbox: { x: 0.135, y: 0.315, width: 0.035, height: 0.015 } },
            ],
          },
          {
            text: '25601122',
            confidence: 0.99,
            bbox: { x: 0.22, y: 0.317, width: 0.08, height: 0.015 },
            words: [{ text: '25601122', confidence: 0.99, bbox: { x: 0.22, y: 0.317, width: 0.08, height: 0.015 } }],
          },
          {
            text: "Mother's Name SUDHA VERMA",
            confidence: 0.98,
            bbox: { x: 0.1, y: 0.34, width: 0.28, height: 0.015 },
            words: [{ text: "Mother's Name SUDHA VERMA", confidence: 0.98, bbox: { x: 0.1, y: 0.34, width: 0.28, height: 0.015 } }],
          },
          {
            text: "Father's / Guardian's Name VIKRAM VERMA",
            confidence: 0.98,
            bbox: { x: 0.1, y: 0.365, width: 0.35, height: 0.015 },
            words: [{ text: "Father's / Guardian's Name VIKRAM VERMA", confidence: 0.98, bbox: { x: 0.1, y: 0.365, width: 0.35, height: 0.015 } }],
          },
          // Table Header with TOTAL column around x=0.58
          {
            text: 'SUB CODE SUBJECT THEORY IA TOTAL TOTAL(IN WORDS) GRADE',
            confidence: 0.97,
            bbox: { x: 0.1, y: 0.45, width: 0.8, height: 0.02 },
            words: [
              { text: 'THEORY', confidence: 0.97, bbox: { x: 0.42, y: 0.45, width: 0.06, height: 0.02 } },
              { text: 'TOTAL', confidence: 0.97, bbox: { x: 0.57, y: 0.45, width: 0.05, height: 0.02 } },
              { text: 'GRADE', confidence: 0.97, bbox: { x: 0.84, y: 0.45, width: 0.05, height: 0.02 } },
            ],
          },
          // 6 scored academic subjects -> 93 + 88 + 55 + 53 + 56 + 97 = 442 / 600 = 73.67%
          ...[
            ['301 ENGLISH CORE', '073', '020', '093', 'NINETY THREE', 'A1', 0.49],
            ['302 HINDI CORE', '068', '020', '088', 'EIGHTY EIGHT', 'A1', 0.515],
            ['041 MATHEMATICS', '035', '020', '055', 'FIFTY FIVE', 'C2', 0.54],
            ['042 PHYSICS', '023', '030', '053', 'FIFTY THREE', 'D1', 0.565],
            ['043 CHEMISTRY', '026', '030', '056', 'FIFTY SIX', 'D1', 0.59],
            ['048 PHYSICAL EDUCATION', '067', '030', '097', 'NINETY SEVEN', 'A1', 0.615],
          ].map(([name, th, ia, tot, wordsTxt, gr, y]) => ({
            text: `${name} ${th} ${ia} ${tot} ${wordsTxt} ${gr}`,
            confidence: 0.98,
            bbox: { x: 0.1, y: y as number, width: 0.8, height: 0.015 },
            words: [
              { text: String(name).split(' ')[0]!, confidence: 0.98, bbox: { x: 0.1, y: y as number, width: 0.04, height: 0.015 } },
              { text: String(name).split(' ').slice(1).join(' '), confidence: 0.98, bbox: { x: 0.16, y: y as number, width: 0.2, height: 0.015 } },
              { text: String(th), confidence: 0.98, bbox: { x: 0.43, y: y as number, width: 0.04, height: 0.015 } },
              { text: String(ia), confidence: 0.98, bbox: { x: 0.5, y: y as number, width: 0.04, height: 0.015 } },
              { text: String(tot), confidence: 0.98, bbox: { x: 0.58, y: y as number, width: 0.04, height: 0.015 } },
              { text: String(gr), confidence: 0.98, bbox: { x: 0.85, y: y as number, width: 0.03, height: 0.015 } },
            ],
          })),
          // 3 co-scholastic subjects that must be excluded
          {
            text: '500 WORK EXPERIENCE A1',
            confidence: 0.97,
            bbox: { x: 0.1, y: 0.64, width: 0.78, height: 0.015 },
            words: [{ text: '500 WORK EXPERIENCE A1', confidence: 0.97, bbox: { x: 0.1, y: 0.64, width: 0.78, height: 0.015 } }],
          },
          {
            text: 'Result PASS',
            confidence: 0.99,
            bbox: { x: 0.42, y: 0.72, width: 0.15, height: 0.018 },
            words: [{ text: 'PASS', confidence: 0.99, bbox: { x: 0.51, y: 0.72, width: 0.05, height: 0.018 } }],
          },
        ],
      },
    ];

    const outcome = fieldExtractorService.extract({
      fullText: 'This is to certify that ROHAN VERMA Roll No. 25601122',
      category: DocumentCategory.ACADEMIC_MARKSHEET,
      pages,
    });

    expect(outcome.missingRequiredCount).toBe(0);
    const getVal = (k: string) => outcome.fields.find((f) => f.fieldName === k);

    expect(getVal('candidate_name')?.value).toBe('ROHAN VERMA');
    expect(getVal('candidate_name')?.bbox?.y).toBeCloseTo(0.284, 2);
    expect(getVal('roll_number')?.value).toBe('25601122');
    expect(getVal('examination_year')?.value).toBe(2024);
    expect(getVal('total_marks_obtained')?.value).toBe(442);
    expect(getVal('maximum_marks')?.value).toBe(600);
    expect(getVal('percentage')?.value).toBe(73.67);
    // Must highlight subject table region (y >= 0.49), NOT the TOTAL header at y=0.45
    expect(getVal('total_marks_obtained')?.bbox?.y).toBeGreaterThanOrEqual(0.48);
  });

  it('should extract Gujarat digital income certificate with split delimiters, TalaticumMantri, and clean validity period', () => {
    const pages = [
      {
        page_number: 1,
        width: 800,
        height: 1120,
        text: '',
        lines: [
          {
            text: 'Certificate No.::',
            confidence: 0.96,
            bbox: { x: 0.45, y: 0.16, width: 0.13, height: 0.016 },
            words: [{ text: 'Certificate No.::', confidence: 0.96, bbox: { x: 0.45, y: 0.16, width: 0.13, height: 0.016 } }],
          },
          {
            text: '10/2025',
            confidence: 0.99,
            bbox: { x: 0.62, y: 0.162, width: 0.08, height: 0.016 },
            words: [{ text: '10/2025', confidence: 0.99, bbox: { x: 0.62, y: 0.162, width: 0.08, height: 0.016 } }],
          },
          {
            text: 'Date ::',
            confidence: 0.95,
            bbox: { x: 0.45, y: 0.22, width: 0.07, height: 0.016 },
            words: [{ text: 'Date ::', confidence: 0.95, bbox: { x: 0.45, y: 0.22, width: 0.07, height: 0.016 } }],
          },
          {
            text: '16/04/2025',
            confidence: 0.99,
            bbox: { x: 0.61, y: 0.222, width: 0.1, height: 0.016 },
            words: [{ text: '16/04/2025', confidence: 0.99, bbox: { x: 0.61, y: 0.222, width: 0.1, height: 0.016 } }],
          },
          {
            text: 'Government of Gujarat',
            confidence: 0.99,
            bbox: { x: 0.3, y: 0.26, width: 0.38, height: 0.025 },
            words: [{ text: 'Government of Gujarat', confidence: 0.99, bbox: { x: 0.3, y: 0.26, width: 0.38, height: 0.025 } }],
          },
          {
            text: 'This is certify that Mr. KARAN NARANBHAI SOLANKI',
            confidence: 0.98,
            bbox: { x: 0.18, y: 0.33, width: 0.56, height: 0.018 },
            words: [{ text: 'KARAN NARANBHAI SOLANKI', confidence: 0.98, bbox: { x: 0.42, y: 0.33, width: 0.32, height: 0.018 } }],
          },
          {
            text: 'Son of',
            confidence: 0.97,
            bbox: { x: 0.12, y: 0.355, width: 0.06, height: 0.016 },
            words: [{ text: 'Son of', confidence: 0.97, bbox: { x: 0.12, y: 0.355, width: 0.06, height: 0.016 } }],
          },
          {
            text: 'NARANBHAI SOLANKI',
            confidence: 0.98,
            bbox: { x: 0.2, y: 0.355, width: 0.22, height: 0.016 },
            words: [{ text: 'NARANBHAI SOLANKI', confidence: 0.98, bbox: { x: 0.2, y: 0.355, width: 0.22, height: 0.016 } }],
          },
          {
            text: 'and his/her family annual income from all resources for last financial year is Rs.92000/-',
            confidence: 0.97,
            bbox: { x: 0.12, y: 0.42, width: 0.75, height: 0.018 },
            words: [{ text: 'Rs.92000/-', confidence: 0.97, bbox: { x: 0.72, y: 0.42, width: 0.12, height: 0.018 } }],
          },
          {
            text: 'Rs. In words ( Ninety two Thousand Only )',
            confidence: 0.97,
            bbox: { x: 0.12, y: 0.45, width: 0.45, height: 0.018 },
            words: [{ text: 'Ninety two Thousand Only', confidence: 0.97, bbox: { x: 0.24, y: 0.45, width: 0.25, height: 0.018 } }],
          },
          {
            text: '(1) This Certificate is validforthreeyearsincludingthecurrentfinancialyear.',
            confidence: 0.96,
            bbox: { x: 0.12, y: 0.67, width: 0.66, height: 0.018 },
            words: [{ text: 'validforthreeyearsincludingthecurrentfinancialyear', confidence: 0.96, bbox: { x: 0.32, y: 0.67, width: 0.44, height: 0.018 } }],
          },
          {
            text: 'TalaticumMantri',
            confidence: 0.96,
            bbox: { x: 0.6, y: 0.79, width: 0.18, height: 0.02 },
            words: [{ text: 'TalaticumMantri', confidence: 0.96, bbox: { x: 0.6, y: 0.79, width: 0.18, height: 0.02 } }],
          },
        ],
      },
    ];

    const outcome = fieldExtractorService.extract({
      fullText: pages[0]!.lines.map((l) => l.text).join('\n'),
      category: DocumentCategory.INCOME_CERTIFICATE,
      pages,
    });

    expect(outcome.missingRequiredCount).toBe(0);
    const getVal = (k: string) => outcome.fields.find((f) => f.fieldName === k)?.value;

    expect(getVal('beneficiary_name')).toContain('KARAN NARANBHAI SOLANKI');
    expect(getVal('father_or_guardian_name')).toBe('NARANBHAI SOLANKI');
    expect(getVal('annual_income')).toBe(92000);
    expect(getVal('certificate_number')).toBe('10/2025');
    expect(getVal('issue_date')).toBe('2025-04-16');
    expect(getVal('issuing_authority')).toBe('Talati cum Mantri');
    expect(getVal('validity_period')).toBe('Valid for three years');
  });

  it('should extract multi-page University semester transcripts and bilingual Aadhaar Identity docs accurately', () => {
    const uniText = `
      NATIONAL INSTITUTE OF TECHNOLOGY
      BACHELOR OF TECHNOLOGY - SEMESTER VI TRANSCRIPT
      Student Name: KABIR DESHMUKH
      Registration No: 12219044
      Examination: MAY 2025
      CGPA: 8.74
      Equivalent Percentage: 87.40%
      Result: PASSED WITH DISTINCTION
    `;
    const uniOutcome = fieldExtractorService.extract({
      fullText: uniText,
      category: DocumentCategory.ACADEMIC_MARKSHEET,
    });
    expect(uniOutcome.missingRequiredCount).toBe(0);
    expect(uniOutcome.fields.find((f) => f.fieldName === 'candidate_name')?.value).toBe('KABIR DESHMUKH');
    expect(uniOutcome.fields.find((f) => f.fieldName === 'roll_number')?.value).toBe('12219044');
    expect(uniOutcome.fields.find((f) => f.fieldName === 'percentage')?.value).toBe(87.4);
    expect(uniOutcome.fields.find((f) => f.fieldName === 'examination_year')?.value).toBe(2025);

    const aadhaarText = `
      GOVERNMENT OF INDIA
      Unique Identification Authority of India
      MEERA KULKARNI
      DOB: 14/09/2003
      Gender: FEMALE
      VID: 9123 4567 8901 2345
      4821 9034 7712
    `;
    const idOutcome = fieldExtractorService.extract({
      fullText: aadhaarText,
      category: DocumentCategory.IDENTITY_DOCUMENT,
    });
    expect(idOutcome.missingRequiredCount).toBe(0);
    expect(idOutcome.fields.find((f) => f.fieldName === 'full_name')?.value).toBe('MEERA KULKARNI');
    expect(idOutcome.fields.find((f) => f.fieldName === 'date_of_birth')?.value).toBe('2003-09-14');
    expect(idOutcome.fields.find((f) => f.fieldName === 'identity_number')?.value).toBe('4821 9034 7712');
    expect(idOutcome.fields.find((f) => f.fieldName === 'gender')?.value).toBe('FEMALE');
  });

  it('should handle Rail No. OCR noise ahead of Regn. No. in CBSE marksheets', () => {
    const fullText = `
      CENTRAL BOARD OF SECONDARY EDUCATION
      Regn. No. U224/99001/0012
      This is to certify that ROHAN VERMA
      Rail No. 25601122
      Examination Year: 2024
      Total Marks Obtained: 442
      Maximum Marks: 600
      Percentage: 73.67%
    `;
    const outcome = fieldExtractorService.extract({
      fullText,
      category: DocumentCategory.ACADEMIC_MARKSHEET,
    });
    expect(outcome.fields.find((f) => f.fieldName === 'roll_number')?.value).toBe('25601122');
  });

  it('should detect LPU stacked header with dropped/split boxed initials and attach enclosing bbox', () => {
    const pages = [
      {
        page_number: 1,
        width: 865,
        height: 557,
        text: '',
        lines: [
          {
            text: 'OVELY',
            confidence: 0.9962,
            bbox: { x: 0.5202, y: 0.0646, width: 0.1029, height: 0.0449 },
            words: [],
          },
          {
            text: 'P ROFESSIONAL',
            confidence: 0.9826,
            bbox: { x: 0.4902, y: 0.1257, width: 0.1977, height: 0.0395 },
            words: [],
          },
          {
            text: 'U NIVERSITY',
            confidence: 0.9626,
            bbox: { x: 0.489, y: 0.1813, width: 0.1988, height: 0.0413 },
            words: [],
          },
          {
            text: 'Provisional AcademicTranscript',
            confidence: 0.9894,
            bbox: { x: 0.311, y: 0.2442, width: 0.4092, height: 0.0449 },
            words: [],
          },
          {
            text: 'Student Name :VaibhavTyagi',
            confidence: 0.9562,
            bbox: { x: 0.0509, y: 0.3142, width: 0.2543, height: 0.0341 },
            words: [],
          },
          {
            text: 'Registration No. ：12400485',
            confidence: 0.9842,
            bbox: { x: 0.0509, y: 0.3662, width: 0.2173, height: 0.0323 },
            words: [],
          },
          {
            text: 'Date of initial registration:August,2024',
            confidence: 0.9101,
            bbox: { x: 0.5191, y: 0.4686, width: 0.2832, height: 0.0359 },
            words: [],
          },
          {
            text: 'Equivalent percentage:96.20%',
            confidence: 0.9733,
            bbox: { x: 0.6983, y: 0.5745, width: 0.2532, height: 0.0359 },
            words: [],
          },
        ],
      },
    ];

    const outcome = fieldExtractorService.extract({
      fullText: pages[0]!.lines.map((l) => l.text).join('\n'),
      category: DocumentCategory.ACADEMIC_MARKSHEET,
      pages,
    });

    const inst = outcome.fields.find((f) => f.fieldName === 'institution_name');
    const totalObt = outcome.fields.find((f) => f.fieldName === 'total_marks_obtained');
    const maxMarks = outcome.fields.find((f) => f.fieldName === 'maximum_marks');
    const pct = outcome.fields.find((f) => f.fieldName === 'percentage');
    expect(outcome.missingRequiredCount).toBe(0);
    expect(outcome.validationWarnings).toHaveLength(0);
    expect(inst?.value).toBe('LOVELY PROFESSIONAL UNIVERSITY');
    expect(inst?.validationStatus).toBe('valid');
    expect(inst?.isLowConfidence).toBe(false);
    expect(inst?.bbox).toEqual({
      x: 0.489,
      y: 0.0646,
      width: 0.1989,
      height: 0.158,
    });
    expect(totalObt?.value).toBe(96.2);
    expect(totalObt?.rawValue).toBe('96.20');
    expect(maxMarks?.value).toBe(100);
    expect(pct?.value).toBe(96.2);
  });

  it('should preserve decimal precision when normalizing GPA-only university transcripts', () => {
    const outcome = fieldExtractorService.extract({
      fullText: `
        AMITY UNIVERSITY
        Student Name: AARAV NAIR
        Registration No: A2025001
        Examination: MAY 2025
        CGPA: 8.74
      `,
      category: DocumentCategory.ACADEMIC_MARKSHEET,
    });

    expect(outcome.missingRequiredCount).toBe(0);
    expect(outcome.fields.find((f) => f.fieldName === 'total_marks_obtained')?.value).toBe(87.4);
    expect(outcome.fields.find((f) => f.fieldName === 'maximum_marks')?.value).toBe(100);
    expect(outcome.fields.find((f) => f.fieldName === 'percentage')?.value).toBe(87.4);
  });

  it('should detect generic stacked multi-line university headers with split uppercase initials', () => {
    const pages = [
      {
        page_number: 1,
        width: 800,
        height: 1000,
        text: '',
        lines: [
          {
            text: 'S UNSHINE',
            confidence: 0.97,
            bbox: { x: 0.35, y: 0.06, width: 0.25, height: 0.035 },
            words: [],
          },
          {
            text: 'I NSTITUTE OF',
            confidence: 0.96,
            bbox: { x: 0.34, y: 0.11, width: 0.28, height: 0.035 },
            words: [],
          },
          {
            text: 'T ECHNOLOGY',
            confidence: 0.98,
            bbox: { x: 0.34, y: 0.16, width: 0.28, height: 0.035 },
            words: [],
          },
          {
            text: 'Provisional Academic Transcript',
            confidence: 0.99,
            bbox: { x: 0.28, y: 0.23, width: 0.44, height: 0.035 },
            words: [],
          },
          {
            text: 'Student Name: ANANYA RAO',
            confidence: 0.98,
            bbox: { x: 0.1, y: 0.32, width: 0.4, height: 0.03 },
            words: [],
          },
          {
            text: 'Registration No: 20240019',
            confidence: 0.98,
            bbox: { x: 0.1, y: 0.37, width: 0.35, height: 0.03 },
            words: [],
          },
          {
            text: 'Examination Year: 2025',
            confidence: 0.98,
            bbox: { x: 0.1, y: 0.42, width: 0.35, height: 0.03 },
            words: [],
          },
          {
            text: 'Equivalent Percentage: 88.50%',
            confidence: 0.98,
            bbox: { x: 0.1, y: 0.47, width: 0.38, height: 0.03 },
            words: [],
          },
        ],
      },
    ];

    const outcome = fieldExtractorService.extract({
      fullText: pages[0]!.lines.map((l) => l.text).join('\n'),
      category: DocumentCategory.ACADEMIC_MARKSHEET,
      pages,
    });

    const inst = outcome.fields.find((f) => f.fieldName === 'institution_name');
    expect(outcome.missingRequiredCount).toBe(0);
    expect(inst?.value).toBe('SUNSHINE INSTITUTE OF TECHNOLOGY');
    expect(inst?.validationStatus).toBe('valid');
    expect(inst?.isLowConfidence).toBe(false);
    expect(inst?.bbox).toEqual({
      x: 0.34,
      y: 0.06,
      width: 0.28,
      height: 0.135,
    });
  });
});
