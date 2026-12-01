import { describe, it, expect } from 'vitest';
import {
  DocumentCategory,
  DocumentType,
  ClassificationReviewReason,
} from '@certischolar/shared';
import { documentClassifierService } from '@certischolar/shared/pipeline';

describe('DocumentClassifierService', () => {
  it('should classify standard CBSE Class X marksheet with high confidence', () => {
    const text = `
      CENTRAL BOARD OF SECONDARY EDUCATION
      STATEMENT OF MARKS
      SECONDARY SCHOOL EXAMINATION 2024
      ROLL NO: 1245890
      CANDIDATE NAME: PRIYA SHARMA
      SUBJECT CODE: 041 MATHEMATICS MARKS OBTAINED: 095 MAXIMUM MARKS: 100
      SUBJECT CODE: 086 SCIENCE MARKS OBTAINED: 092 MAXIMUM MARKS: 100
      TOTAL MARKS: 470/500
      PERCENTAGE: 94.0%
      CONTROLLER OF EXAMINATIONS
    `;

    const outcome = documentClassifierService.classify({
      fullText: text,
      declaredType: DocumentType.MARKSHEET,
      pages: [
        {
          page_number: 1,
          lines: [
            { text: 'CENTRAL BOARD OF SECONDARY EDUCATION', bbox: { x: 0.1, y: 0.05, width: 0.8, height: 0.05 } },
            { text: 'STATEMENT OF MARKS', bbox: { x: 0.1, y: 0.12, width: 0.8, height: 0.04 } },
            { text: 'ROLL NO: 1245890', bbox: { x: 0.1, y: 0.25, width: 0.4, height: 0.03 } },
            { text: 'CONTROLLER OF EXAMINATIONS', bbox: { x: 0.5, y: 0.88, width: 0.4, height: 0.03 } },
          ],
        },
      ],
    });

    expect(outcome.detectedCategory).toBe(DocumentCategory.ACADEMIC_MARKSHEET);
    expect(outcome.confidence).toBeGreaterThanOrEqual(0.85);
    expect(outcome.mismatchDetected).toBe(false);
    expect(outcome.requiresReview).toBe(false);
    expect(outcome.extractionProfileId).toBe('profile_marksheet_standard_v1');
    expect(outcome.matchedSignals.length).toBeGreaterThan(3);
  });

  it('should classify government income certificate with high confidence', () => {
    const text = `
      GOVERNMENT OF UTTAR PRADESH
      OFFICE OF THE TAHSILDAR, LUCKNOW
      INCOME CERTIFICATE
      CERTIFICATE NO: INC/2024/98712
      THIS IS TO CERTIFY THAT THE ANNUAL INCOME OF SRI RAMESH KUMAR,
      RESIDENT OF ALIGANJ, LUCKNOW FROM ALL SOURCES IS RS 1,20,000
      (RUPEES ONE LAKH TWENTY THOUSAND ONLY) PER ANNUM.
      REVENUE DEPARTMENT
      TAHSILDAR
    `;

    const outcome = documentClassifierService.classify({
      fullText: text,
      declaredType: DocumentType.INCOME_CERTIFICATE,
    });

    expect(outcome.detectedCategory).toBe(DocumentCategory.INCOME_CERTIFICATE);
    expect(outcome.confidence).toBeGreaterThanOrEqual(0.80);
    expect(outcome.mismatchDetected).toBe(false);
    expect(outcome.requiresReview).toBe(false);
    expect(outcome.extractionProfileId).toBe('profile_income_certificate_v1');
  });

  it('should classify Aadhaar card identity document with high confidence', () => {
    const text = `
      GOVERNMENT OF INDIA
      UNIQUE IDENTIFICATION AUTHORITY OF INDIA
      AADHAAR
      ENROLLMENT NO: 1024/98712/01298
      NAME: AMIT VERMA
      DOB: 15/08/2004
      GENDER: MALE
      MY AADHAAR, MY IDENTITY
      HELP LINE: 1947
    `;

    const outcome = documentClassifierService.classify({
      fullText: text,
      declaredType: DocumentType.IDENTITY,
    });

    expect(outcome.detectedCategory).toBe(DocumentCategory.IDENTITY_DOCUMENT);
    expect(outcome.confidence).toBeGreaterThanOrEqual(0.85);
    expect(outcome.mismatchDetected).toBe(false);
    expect(outcome.requiresReview).toBe(false);
    expect(outcome.extractionProfileId).toBe('profile_identity_aadhaar_v1');
  });

  it('should flag TYPE_MISMATCH when student declared Marksheet but uploaded Income Certificate', () => {
    const text = `
      OFFICE OF THE TAHSILDAR
      INCOME CERTIFICATE
      ANNUAL INCOME: RS 95,000 PER ANNUM
      REVENUE DEPARTMENT
    `;

    const outcome = documentClassifierService.classify({
      fullText: text,
      declaredType: DocumentType.MARKSHEET, // Deliberate mismatch
    });

    expect(outcome.detectedCategory).toBe(DocumentCategory.INCOME_CERTIFICATE);
    expect(outcome.mismatchDetected).toBe(true);
    expect(outcome.requiresReview).toBe(true);
    expect(outcome.reviewReason).toBe(ClassificationReviewReason.TYPE_MISMATCH);
  });

  it('should route unreadable or gibberish text to UNKNOWN_UNSUPPORTED and require review', () => {
    const gibberishText = 'xyz abc 123 foo bar lorem ipsum dolor sit amet placeholder test';

    const outcome = documentClassifierService.classify({
      fullText: gibberishText,
      declaredType: DocumentType.OTHER,
    });

    expect(outcome.detectedCategory).toBe(DocumentCategory.UNKNOWN_UNSUPPORTED);
    expect(outcome.requiresReview).toBe(true);
    expect(outcome.reviewReason).toBe(ClassificationReviewReason.UNKNOWN_DOCUMENT);
    expect(outcome.extractionProfileId).toBe('profile_unsupported_v1');
  });

  it('should flag LOW_CONFIDENCE review when keywords are weak or sparse', () => {
    // Only has one generic keyword without enough distinct corroborating tokens
    const sparseText = 'General letter mentioning subject and registration no for reference.';

    const outcome = documentClassifierService.classify({
      fullText: sparseText,
      declaredType: DocumentType.MARKSHEET,
    });

    // Should either be UNKNOWN or require review due to low confidence (< 0.75)
    expect(outcome.requiresReview).toBe(true);
    expect(
      outcome.reviewReason === ClassificationReviewReason.LOW_CONFIDENCE ||
      outcome.reviewReason === ClassificationReviewReason.UNKNOWN_DOCUMENT
    ).toBe(true);
  });

  it('should classify spaceless CBSE Class XII PDF text and Gujarat Income Certificates accurately', () => {
    const cbseSpaceless = `
      CENTRALBOARDOFSECONDARYEDUCATION
      MARKSOFSTATEMENTCUMCERTIFICATE
      SENIORSCHOOLEXAMINATION 2024
      Roll No. 25601122
      Regn. No. U224/99001/0012
      This is to certify that ROHAN VERMA
      301 ENGLISH CORE 073 020 093 NINETY THREE A1
    `;
    const cbseRes = documentClassifierService.classify({
      fullText: cbseSpaceless,
      declaredType: DocumentType.MARKSHEET,
    });
    expect(cbseRes.detectedCategory).toBe(DocumentCategory.ACADEMIC_MARKSHEET);
    expect(cbseRes.mismatchDetected).toBe(false);

    const gujaratIncome = `
      Certificate No.:: 10/2025
      Gram Panchayat Devliya
      Date :: 16/04/2025
      Government of Gujarat
      Income Certificate
      This is certify that Mr. KARAN NARANBHAI SOLANKI
      Total annual Income Rs. 92000
      TalaticumMantri
      Digital Gujarat
    `;
    const incomeRes = documentClassifierService.classify({
      fullText: gujaratIncome,
      declaredType: DocumentType.INCOME_CERTIFICATE,
    });
    expect(incomeRes.detectedCategory).toBe(DocumentCategory.INCOME_CERTIFICATE);
    expect(incomeRes.mismatchDetected).toBe(false);
  });

  it('should classify University semester transcripts and State Board grade cards as ACADEMIC_MARKSHEET', () => {
    const uniTranscript = `
      LOVELY PROFESSIONAL UNIVERSITY
      PROVISIONAL ACADEMIC TRANSCRIPT
      PROGRAMME: BACHELOR OF TECHNOLOGY (COMPUTER SCIENCE & ENGINEERING)
      Registration No: 12219044 Student Name: KABIR DESHMUKH
      Course Code Course Title Credits Grade
      INT219 Front End Web 3 A+
      CSE322 Formal Languages 4 O
      TGPA: 8.65 CGPA: 8.52 Semester: IV
    `;
    const res = documentClassifierService.classify({
      fullText: uniTranscript,
      declaredType: DocumentType.MARKSHEET,
    });
    expect(res.detectedCategory).toBe(DocumentCategory.ACADEMIC_MARKSHEET);
    expect(res.requiresReview).toBe(false);
  });
});
