import { describe, it, expect } from 'vitest';
import { DocumentCategory, ExtractionReviewReason } from '@certischolar/shared';
import { fieldExtractorService } from './field-extractor.service.js';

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
});
