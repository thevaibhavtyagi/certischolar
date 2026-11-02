import {
  DocumentCategory,
  ExtractionReviewReason,
  type ExtractedField,
  type ExtractionValidationWarning,
  type OcrPage,
} from '@certischolar/shared';
import {
  getProfileForCategory,
  type PredefinedProfile,
} from '../classification/extraction-profiles.registry.js';
import {
  normalizeDate,
  normalizeNumber,
  normalizeCurrency,
  normalizePercentage,
  normalizeText,
} from './normalizers/index.js';
import { findSpatialMatch } from './spatial-matcher.js';
import {
  MarksheetExtractor,
  IncomeExtractor,
  IdentityExtractor,
  CasteExtractor,
  DomicileExtractor,
  AdmissionExtractor,
  GenericExtractor,
  type ICategoryExtractor,
  type RawFieldCandidate,
} from './extractors/index.js';

export interface FieldExtractorInput {
  fullText: string;
  pages?: OcrPage[];
  category: DocumentCategory;
  extractionProfileId?: string;
}

export interface FieldExtractorOutcome {
  extractionProfileId: string;
  detectedCategory: DocumentCategory;
  fields: ExtractedField[];
  overallConfidence: number;
  lowConfidenceCount: number;
  missingRequiredCount: number;
  validationWarnings: ExtractionValidationWarning[];
  requiresReview: boolean;
  reviewReason?: ExtractionReviewReason;
  extractorVersion: string;
  disclaimer: string;
}

export class FieldExtractorService {
  private readonly version = '1.0.0';
  private readonly defaultDisclaimer =
    'OCR and internal consistency checks do not prove document authenticity. Authenticity can only come from an authorised issuing authority or trusted credential source.';

  private readonly extractors: Record<DocumentCategory, ICategoryExtractor> = {
    [DocumentCategory.ACADEMIC_MARKSHEET]: new MarksheetExtractor(),
    [DocumentCategory.INCOME_CERTIFICATE]: new IncomeExtractor(),
    [DocumentCategory.IDENTITY_DOCUMENT]: new IdentityExtractor(),
    [DocumentCategory.CASTE_CATEGORY_CERTIFICATE]: new CasteExtractor(),
    [DocumentCategory.DOMICILE_RESIDENCE_CERTIFICATE]: new DomicileExtractor(),
    [DocumentCategory.ADMISSION_ENROLLMENT_PROOF]: new AdmissionExtractor(),
    [DocumentCategory.OTHER_SUPPORTING]: new GenericExtractor(),
    [DocumentCategory.UNKNOWN_UNSUPPORTED]: new GenericExtractor(),
  };

  /**
   * Performs profile-driven field extraction, confidence scoring, normalization,
   * spatial coordinate mapping, and consistency validation rules.
   */
  public extract(input: FieldExtractorInput): FieldExtractorOutcome {
    const { fullText, pages, category } = input;
    const profile = this.resolveProfile(category, input.extractionProfileId);

    // Unsupported / unclassified documents fail-closed to human review
    if (category === DocumentCategory.UNKNOWN_UNSUPPORTED || profile.targetFields.length === 0) {
      return {
        extractionProfileId: profile.profileId,
        detectedCategory: category,
        fields: [],
        overallConfidence: 0.0,
        lowConfidenceCount: 0,
        missingRequiredCount: 0,
        validationWarnings: [],
        requiresReview: true,
        reviewReason: ExtractionReviewReason.UNSUPPORTED_PROFILE,
        extractorVersion: this.version,
        disclaimer: this.defaultDisclaimer,
      };
    }

    // 1. Run category-specific extractor
    const extractor = this.extractors[category] || this.extractors[DocumentCategory.OTHER_SUPPORTING];
    const rawCandidates = extractor.extract({ fullText, pages });
    const candidatesMap = new Map<string, RawFieldCandidate>();
    for (const c of rawCandidates) {
      if (!candidatesMap.has(c.fieldName)) {
        candidatesMap.set(c.fieldName, c);
      }
    }

    // 2. Process each target field defined in profile
    const extractedFields: ExtractedField[] = [];
    const validationWarnings: ExtractionValidationWarning[] = [];
    let missingRequiredCount = 0;
    let lowConfidenceCount = 0;
    let confidenceSum = 0;

    for (const targetField of profile.targetFields) {
      const candidate = candidatesMap.get(targetField.fieldName);

      if (!candidate || !candidate.rawValue || candidate.rawValue.trim().length === 0) {
        // Field not found in OCR text
        if (targetField.required) {
          missingRequiredCount++;
          extractedFields.push({
            fieldName: targetField.fieldName,
            label: targetField.label,
            value: null,
            rawValue: '',
            dataType: targetField.dataType,
            confidence: 0.0,
            isLowConfidence: true,
            confidenceThreshold: targetField.confidenceThreshold,
            pageNumber: 1,
            validationStatus: 'invalid',
            validationMessage: `Required field "${targetField.label}" was not detected in document OCR`,
          });
        } else {
          extractedFields.push({
            fieldName: targetField.fieldName,
            label: targetField.label,
            value: null,
            rawValue: '',
            dataType: targetField.dataType,
            confidence: 1.0,
            isLowConfidence: false,
            confidenceThreshold: targetField.confidenceThreshold,
            pageNumber: 1,
            validationStatus: 'valid',
          });
          confidenceSum += 1.0;
        }
        continue;
      }

      // Field candidate found -> Normalize value based on datatype
      const raw = candidate.rawValue.trim();
      let normalizedValue: unknown = raw;
      let isTypeValid = true;

      switch (targetField.dataType) {
        case 'date': {
          const res = normalizeDate(raw);
          normalizedValue = res.normalized;
          isTypeValid = res.isValid;
          break;
        }
        case 'number': {
          const res = normalizeNumber(raw);
          normalizedValue = res.normalized;
          isTypeValid = res.isValid;
          break;
        }
        case 'currency': {
          const res = normalizeCurrency(raw);
          normalizedValue = res.normalized;
          isTypeValid = res.isValid;
          break;
        }
        case 'percentage': {
          const res = normalizePercentage(raw);
          normalizedValue = res.normalized;
          isTypeValid = res.isValid;
          break;
        }
        case 'string':
        default: {
          const res = normalizeText(raw);
          normalizedValue = res.normalized;
          isTypeValid = res.isValid;
          break;
        }
      }

      // Spatial bounding box mapping from OCR tokens
      const spatial = findSpatialMatch(pages, raw, candidate.contextHint);

      // Calibrate confidence
      let confidence = spatial.tokenConfidence;
      if (!isTypeValid) {
        confidence = Math.max(0.1, confidence - 0.35);
      } else {
        confidence = Math.min(0.99, confidence + 0.05);
      }
      if (candidate.confidenceAdjustment) {
        confidence = Math.max(0.05, Math.min(1.0, confidence + candidate.confidenceAdjustment));
      }
      confidence = Number(confidence.toFixed(4));

      const isLowConfidence = confidence < targetField.confidenceThreshold;
      if (isLowConfidence) {
        lowConfidenceCount++;
      }

      confidenceSum += confidence;

      const fieldObj: ExtractedField = {
        fieldName: targetField.fieldName,
        label: targetField.label,
        value: normalizedValue,
        rawValue: raw,
        dataType: targetField.dataType,
        confidence,
        isLowConfidence,
        confidenceThreshold: targetField.confidenceThreshold,
        pageNumber: spatial.pageNumber,
        bbox: spatial.bbox,
        sourceEvidence: spatial.sourceEvidence,
        validationStatus: isTypeValid ? 'valid' : 'invalid',
        validationMessage: isTypeValid
          ? undefined
          : `Failed type normalization for ${targetField.dataType}`,
      };

      extractedFields.push(fieldObj);
    }

    // 3. Evaluate Profile Validation Rules
    this.evaluateValidationRules(
      category,
      extractedFields,
      validationWarnings
    );

    // 4. Calculate Overall Confidence
    const overallConfidence =
      extractedFields.length > 0
        ? Number((confidenceSum / extractedFields.length).toFixed(4))
        : 0.0;

    // 5. Determine Human Review Escalation (Fail-closed principle)
    let requiresReview = false;
    let reviewReason: ExtractionReviewReason | undefined;

    if (missingRequiredCount > 0) {
      requiresReview = true;
      reviewReason = ExtractionReviewReason.MISSING_REQUIRED_FIELD;
    } else if (lowConfidenceCount > 0) {
      requiresReview = true;
      reviewReason = ExtractionReviewReason.LOW_CONFIDENCE_FIELD;
    } else if (validationWarnings.some((w) => w.severity === 'error' || w.severity === 'warning')) {
      requiresReview = true;
      reviewReason = ExtractionReviewReason.VALIDATION_FAILED;
    }

    return {
      extractionProfileId: profile.profileId,
      detectedCategory: category,
      fields: extractedFields,
      overallConfidence,
      lowConfidenceCount,
      missingRequiredCount,
      validationWarnings,
      requiresReview,
      reviewReason,
      extractorVersion: this.version,
      disclaimer: this.defaultDisclaimer,
    };
  }

  /**
   * Resolves the profile definition
   */
  private resolveProfile(category: DocumentCategory, requestedProfileId?: string): PredefinedProfile {
    const profile = getProfileForCategory(category);
    if (requestedProfileId && profile.profileId === requestedProfileId) {
      return profile;
    }
    return profile;
  }

  /**
   * Evaluates domain-specific validation rules
   */
  private evaluateValidationRules(
    category: DocumentCategory,
    fields: ExtractedField[],
    warnings: ExtractionValidationWarning[]
  ): void {
    const fieldMap = new Map<string, ExtractedField>();
    for (const f of fields) {
      fieldMap.set(f.fieldName, f);
    }

    // --- Academic Marksheet Consistency Checks ---
    if (category === DocumentCategory.ACADEMIC_MARKSHEET) {
      const obtainedField = fieldMap.get('total_marks_obtained');
      const maxField = fieldMap.get('maximum_marks');
      const percentageField = fieldMap.get('percentage');

      const obtained = typeof obtainedField?.value === 'number' ? obtainedField.value : null;
      const maxMarks = typeof maxField?.value === 'number' ? maxField.value : null;
      const printedPercentage = typeof percentageField?.value === 'number' ? percentageField.value : null;

      // Rule: Obtained marks cannot exceed maximum marks
      if (obtained !== null && maxMarks !== null && maxMarks > 0) {
        if (obtained > maxMarks) {
          const msg = `Obtained marks (${obtained}) cannot exceed maximum marks (${maxMarks})`;
          warnings.push({
            fieldName: 'total_marks_obtained',
            ruleName: 'marks_ratio_consistency',
            message: msg,
            severity: 'error',
          });
          if (obtainedField) {
            obtainedField.validationStatus = 'invalid';
            obtainedField.validationMessage = msg;
          }
        } else {
          // Rule: Printed percentage must agree with recomputed marks (within 0.5% tolerance)
          if (printedPercentage !== null) {
            const recomputedPercentage = Number(((obtained / maxMarks) * 100).toFixed(2));
            const diff = Math.abs(recomputedPercentage - printedPercentage);

            if (diff > 0.5) {
              const msg = `Printed percentage (${printedPercentage}%) disagrees with recomputed marks ratio (${recomputedPercentage}%)`;
              warnings.push({
                fieldName: 'percentage',
                ruleName: 'percentage_consistency',
                message: msg,
                severity: 'warning',
              });
              if (percentageField) {
                percentageField.validationStatus = 'warning';
                percentageField.validationMessage = msg;
              }
            }
          }
        }
      }
    }

    // --- Income Certificate Validation Checks ---
    if (category === DocumentCategory.INCOME_CERTIFICATE) {
      const incomeField = fieldMap.get('annual_income');
      const income = typeof incomeField?.value === 'number' ? incomeField.value : null;

      if (income !== null && income < 0) {
        const msg = `Annual income must be non-negative (detected ${income})`;
        warnings.push({
          fieldName: 'annual_income',
          ruleName: 'positive_income',
          message: msg,
          severity: 'error',
        });
        if (incomeField) {
          incomeField.validationStatus = 'invalid';
          incomeField.validationMessage = msg;
        }
      }
    }

    // --- Identity Document Validation Checks ---
    if (category === DocumentCategory.IDENTITY_DOCUMENT) {
      const dobField = fieldMap.get('date_of_birth');
      if (dobField?.value && typeof dobField.value === 'string') {
        const dobDate = new Date(dobField.value);
        if (dobDate > new Date()) {
          const msg = `Date of birth (${dobField.value}) cannot be in the future`;
          warnings.push({
            fieldName: 'date_of_birth',
            ruleName: 'valid_dob',
            message: msg,
            severity: 'error',
          });
          dobField.validationStatus = 'invalid';
          dobField.validationMessage = msg;
        }
      }
    }
  }
}

export const fieldExtractorService = new FieldExtractorService();
