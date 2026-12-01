import {
  DocumentCategory,
  DocumentType,
  ClassificationReviewReason,
  type ClassificationEvidenceSignal,
  type AlternativePrediction,
} from '../../types/index.js';
import { getProfileForCategory } from './extraction-profiles.registry.js';

export interface ClassifierInput {
  fullText: string;
  declaredType: DocumentType;
  pages?: Array<{
    page_number: number;
    lines: Array<{
      text: string;
      bbox: { x: number; y: number; width: number; height: number };
    }>;
  }>;
}

export interface ClassificationOutcome {
  detectedCategory: DocumentCategory;
  detectedSubcategory?: string;
  confidence: number;
  mismatchDetected: boolean;
  requiresReview: boolean;
  reviewReason?: ClassificationReviewReason;
  extractionProfileId: string;
  matchedSignals: ClassificationEvidenceSignal[];
  alternativePredictions: AlternativePrediction[];
  classifierVersion: string;
}

interface KeywordRule {
  term: string;
  weight: number;
  isPhrase?: boolean;
  subcategoryHint?: string;
}

interface CategoryDefinition {
  category: DocumentCategory;
  targetThreshold: number;
  minDistinctMatches: number;
  primaryKeywords: KeywordRule[];
  secondaryKeywords: KeywordRule[];
}

const CATEGORY_DEFINITIONS: CategoryDefinition[] = [
  {
    category: DocumentCategory.ACADEMIC_MARKSHEET,
    targetThreshold: 85,
    minDistinctMatches: 3,
    primaryKeywords: [
      { term: 'statement of marks', weight: 30, isPhrase: true },
      { term: 'marks statement', weight: 30, isPhrase: true },
      { term: 'mark sheet', weight: 28, isPhrase: true },
      { term: 'marksheet', weight: 28 },
      { term: 'report card', weight: 26, isPhrase: true, subcategoryHint: 'School Report Card' },
      { term: 'final exam', weight: 24, isPhrase: true, subcategoryHint: 'School Final Examination' },
      { term: 'result of', weight: 20, isPhrase: true },
      { term: 'roll number', weight: 22, isPhrase: true },
      { term: 'roll no', weight: 22, isPhrase: true },
      { term: 'central board of secondary education', weight: 28, isPhrase: true, subcategoryHint: 'CBSE Marksheet' },
      { term: 'senior school certificate', weight: 26, isPhrase: true, subcategoryHint: 'Higher Secondary (Class XII)' },
      { term: 'board of secondary education', weight: 25, isPhrase: true, subcategoryHint: 'Secondary School (Class X)' },
      { term: 'higher secondary', weight: 25, isPhrase: true, subcategoryHint: 'Higher Secondary (Class XII)' },
      { term: 'secondary school examination', weight: 24, isPhrase: true, subcategoryHint: 'Secondary School (Class X)' },
      { term: 'academic transcript', weight: 28, isPhrase: true, subcategoryHint: 'University Degree / Transcript' },
      { term: 'consolidated marks', weight: 26, isPhrase: true, subcategoryHint: 'University Degree / Transcript' },
      { term: 'grade card', weight: 26, isPhrase: true, subcategoryHint: 'College Semester Transcript' },
      { term: 'cbse', weight: 20 },
      { term: 'icse', weight: 20 },
      { term: 'university', weight: 18, subcategoryHint: 'University Degree / Transcript' },
      { term: 'examination 20', weight: 18, isPhrase: true },
      { term: 'promoted to class', weight: 20, isPhrase: true },
      { term: 'semester', weight: 18, subcategoryHint: 'College Semester Transcript' },
      { term: 'sgpa', weight: 22, subcategoryHint: 'College Semester Transcript' },
      { term: 'cgpa', weight: 22, subcategoryHint: 'College Semester Transcript' },
      { term: 'tgpa', weight: 22, subcategoryHint: 'College Semester Transcript' },
      { term: 'ygpa', weight: 22, subcategoryHint: 'College Semester Transcript' },
      { term: 'controller of examinations', weight: 20, isPhrase: true },
    ],
    secondaryKeywords: [
      { term: 'maximum marks', weight: 12, isPhrase: true },
      { term: 'marks obtained', weight: 14, isPhrase: true },
      { term: 'total marks', weight: 12, isPhrase: true },
      { term: 'overall grade', weight: 12, isPhrase: true },
      { term: 'positional grade', weight: 12, isPhrase: true },
      { term: 'scholastic achievements', weight: 14, isPhrase: true },
      { term: 'class teacher', weight: 10, isPhrase: true },
      { term: 'theory', weight: 8 },
      { term: 'practical', weight: 8 },
      { term: 'percentage', weight: 10 },
      { term: 'division', weight: 8 },
      { term: 'passed', weight: 8 },
      { term: 'subject code', weight: 10, isPhrase: true },
      { term: 'grade', weight: 8 },
      { term: 'registration no', weight: 12, isPhrase: true },
      { term: 'regn.no', weight: 12 },
    ],
  },

  {
    category: DocumentCategory.INCOME_CERTIFICATE,
    targetThreshold: 80,
    minDistinctMatches: 2,
    primaryKeywords: [
      { term: 'income certificate', weight: 35, isPhrase: true },
      { term: 'annual income', weight: 30, isPhrase: true },
      { term: 'total annual income', weight: 30, isPhrase: true },
      { term: 'family income', weight: 25, isPhrase: true },
      { term: 'certificate of income', weight: 32, isPhrase: true },
      { term: 'tahsildar', weight: 25, subcategoryHint: 'Revenue Authority Certificate' },
      { term: 'tehsildar', weight: 25, subcategoryHint: 'Revenue Authority Certificate' },
      { term: 'talati cum mantri', weight: 26, isPhrase: true, subcategoryHint: 'Revenue Authority Certificate' },
      { term: 'gram panchayat', weight: 18, isPhrase: true, subcategoryHint: 'Panchayat / Rural Certificate' },
      { term: 'digital gujarat', weight: 18, isPhrase: true },
      { term: 'e-district', weight: 16, isPhrase: true },
      { term: 'revenue department', weight: 24, isPhrase: true },
      { term: 'sub-divisional magistrate', weight: 22, isPhrase: true },
      { term: 'district magistrate', weight: 20, isPhrase: true },
      { term: 'form 16', weight: 25, isPhrase: true, subcategoryHint: 'Salary / Form 16 Slip' },
      { term: 'salary slip', weight: 25, isPhrase: true, subcategoryHint: 'Salary Slip' },
    ],
    secondaryKeywords: [
      { term: 'rupees', weight: 12 },
      { term: 'inr', weight: 10 },
      { term: 'per annum', weight: 12, isPhrase: true },
      { term: 'certified that', weight: 10, isPhrase: true },
      { term: 'competent authority', weight: 12, isPhrase: true },
      { term: 'financial year', weight: 12, isPhrase: true },
      { term: 'revenue inspector', weight: 14, isPhrase: true },
      { term: 'income of the applicant', weight: 16, isPhrase: true },
      { term: 'validity', weight: 8 },
      { term: 'taluka', weight: 10 },
      { term: 'taluk', weight: 10 },
    ],
  },

  {
    category: DocumentCategory.IDENTITY_DOCUMENT,
    targetThreshold: 80,
    minDistinctMatches: 2,
    primaryKeywords: [
      { term: 'government of india', weight: 28, isPhrase: true },
      { term: 'unique identification authority', weight: 32, isPhrase: true, subcategoryHint: 'Aadhaar Card' },
      { term: 'aadhaar', weight: 32, subcategoryHint: 'Aadhaar Card' },
      { term: 'uidai', weight: 30, subcategoryHint: 'Aadhaar Card' },
      { term: 'election commission of india', weight: 32, isPhrase: true, subcategoryHint: 'Voter ID Card' },
      { term: 'voter identity card', weight: 32, isPhrase: true, subcategoryHint: 'Voter ID Card' },
      { term: 'elector photo identity', weight: 30, isPhrase: true, subcategoryHint: 'Voter ID Card' },
      { term: 'republic of india', weight: 24, isPhrase: true, subcategoryHint: 'Indian Passport' },
      { term: 'passport', weight: 30, subcategoryHint: 'Indian Passport' },
      { term: 'permanent account number', weight: 30, isPhrase: true, subcategoryHint: 'PAN Card' },
      { term: 'income tax department', weight: 25, isPhrase: true, subcategoryHint: 'PAN Card' },
    ],
    secondaryKeywords: [
      { term: 'date of birth', weight: 14, isPhrase: true },
      { term: 'dob', weight: 12 },
      { term: 'year of birth', weight: 14, isPhrase: true },
      { term: 'father name', weight: 12, isPhrase: true },
      { term: "father's name", weight: 12, isPhrase: true },
      { term: 'gender', weight: 10 },
      { term: 'male', weight: 8 },
      { term: 'female', weight: 8 },
      { term: 'enrollment no', weight: 14, isPhrase: true },
      { term: 'my aadhaar', weight: 15, isPhrase: true },
    ],
  },

  {
    category: DocumentCategory.CASTE_CATEGORY_CERTIFICATE,
    targetThreshold: 75,
    minDistinctMatches: 2,
    primaryKeywords: [
      { term: 'caste certificate', weight: 35, isPhrase: true },
      { term: 'community certificate', weight: 32, isPhrase: true },
      { term: 'scheduled caste', weight: 28, isPhrase: true, subcategoryHint: 'SC Certificate' },
      { term: 'scheduled tribe', weight: 28, isPhrase: true, subcategoryHint: 'ST Certificate' },
      { term: 'other backward class', weight: 28, isPhrase: true, subcategoryHint: 'OBC Certificate' },
      { term: 'non-creamy layer', weight: 30, isPhrase: true, subcategoryHint: 'OBC Non-Creamy Layer' },
      { term: 'economically weaker', weight: 28, isPhrase: true, subcategoryHint: 'EWS Certificate' },
    ],
    secondaryKeywords: [
      { term: 'constitution order', weight: 14, isPhrase: true },
      { term: 'belongs to', weight: 10, isPhrase: true },
      { term: 'recognized as', weight: 10, isPhrase: true },
      { term: 'sub-caste', weight: 12, isPhrase: true },
    ],
  },

  {
    category: DocumentCategory.DOMICILE_RESIDENCE_CERTIFICATE,
    targetThreshold: 75,
    minDistinctMatches: 2,
    primaryKeywords: [
      { term: 'domicile certificate', weight: 35, isPhrase: true },
      { term: 'residence certificate', weight: 32, isPhrase: true },
      { term: 'permanent resident', weight: 28, isPhrase: true },
      { term: 'nativity certificate', weight: 32, isPhrase: true },
    ],
    secondaryKeywords: [
      { term: 'citizen of india', weight: 12, isPhrase: true },
      { term: 'residing in', weight: 10, isPhrase: true },
      { term: 'bona fide resident', weight: 16, isPhrase: true },
      { term: 'state of', weight: 8, isPhrase: true },
    ],
  },

  {
    category: DocumentCategory.ADMISSION_ENROLLMENT_PROOF,
    targetThreshold: 75,
    minDistinctMatches: 2,
    primaryKeywords: [
      { term: 'bonafide certificate', weight: 32, isPhrase: true },
      { term: 'fee receipt', weight: 30, isPhrase: true },
      { term: 'admission slip', weight: 30, isPhrase: true },
      { term: 'college of engineering', weight: 20, isPhrase: true },
      { term: 'institute of technology', weight: 20, isPhrase: true },
      { term: 'department of', weight: 14, isPhrase: true },
    ],
    secondaryKeywords: [
      { term: 'enrollment number', weight: 14, isPhrase: true },
      { term: 'tuition fee', weight: 14, isPhrase: true },
      { term: 'academic year', weight: 12, isPhrase: true },
      { term: 'course fee', weight: 12, isPhrase: true },
      { term: 'student id', weight: 12, isPhrase: true },
    ],
  },

  {
    category: DocumentCategory.OTHER_SUPPORTING,
    targetThreshold: 70,
    minDistinctMatches: 2,
    primaryKeywords: [
      { term: 'bank passbook', weight: 30, isPhrase: true, subcategoryHint: 'Bank Account Passbook' },
      { term: 'affidavit', weight: 28, subcategoryHint: 'Notarized Affidavit' },
      { term: 'disability certificate', weight: 30, isPhrase: true, subcategoryHint: 'Disability Certificate' },
      { term: 'ifsc code', weight: 20, isPhrase: true, subcategoryHint: 'Bank Account Passbook' },
    ],
    secondaryKeywords: [
      { term: 'account number', weight: 12, isPhrase: true },
      { term: 'bank of', weight: 10, isPhrase: true },
      { term: 'branch', weight: 8 },
      { term: 'notary public', weight: 14, isPhrase: true },
    ],
  },
];

export class DocumentClassifierService {
  public static readonly CLASSIFIER_VERSION = '1.1.0';
  public static readonly CONFIDENCE_THRESHOLD_ACCEPT = 0.75;
  public static readonly CONFIDENCE_THRESHOLD_MIN = 0.30;

  /**
   * Evaluates document text, spaceless OCR tokens, layout zones, and declared type.
   */
  public classify(input: ClassifierInput): ClassificationOutcome {
    const textLower = (input.fullText || '').toLowerCase();
    const textNoSpaces = textLower.replace(/[\s\-_:]+/g, '');

    const lineLocations: Array<{
      text: string;
      spaceless: string;
      page: number;
      zone: 'header' | 'body' | 'footer';
    }> = [];
    if (input.pages && input.pages.length > 0) {
      for (const p of input.pages) {
        for (const line of p.lines || []) {
          const y = line.bbox.y;
          let zone: 'header' | 'body' | 'footer' = 'body';
          if (y <= 0.22) zone = 'header';
          else if (y >= 0.78) zone = 'footer';

          const low = line.text.toLowerCase();
          lineLocations.push({
            text: low,
            spaceless: low.replace(/[\s\-_:]+/g, ''),
            page: p.page_number,
            zone,
          });
        }
      }
    }

    const categoryScores: Array<{
      category: DocumentCategory;
      score: number;
      confidence: number;
      subcategory?: string;
      signals: ClassificationEvidenceSignal[];
      distinctMatches: number;
    }> = [];

    for (const def of CATEGORY_DEFINITIONS) {
      const { score, subcategory, signals, distinctMatches } = this.evaluateCategory(
        def,
        textLower,
        textNoSpaces,
        lineLocations
      );

      let confidence = 0.0;
      if (distinctMatches >= def.minDistinctMatches) {
        confidence = Math.min(1.0, score / def.targetThreshold);
        confidence = Math.round(confidence * 10000) / 10000;
      } else if (distinctMatches === 1 && score >= 25) {
        confidence = Math.min(0.35, (score / def.targetThreshold) * 0.4);
        confidence = Math.round(confidence * 10000) / 10000;
      }

      categoryScores.push({
        category: def.category,
        score,
        confidence,
        subcategory,
        signals,
        distinctMatches,
      });
    }

    categoryScores.sort((a, b) => b.confidence - a.confidence);

    const topMatch = categoryScores[0];
    const runnerUp = categoryScores[1];

    const alternativePredictions: AlternativePrediction[] = categoryScores
      .slice(1, 3)
      .filter((c) => c.confidence > 0.15)
      .map((c) => ({
        category: c.category,
        confidence: c.confidence,
        reason: `${c.distinctMatches} matched signals (score: ${c.score})`,
      }));

    if (!topMatch || topMatch.confidence < DocumentClassifierService.CONFIDENCE_THRESHOLD_MIN) {
      const unknownProfile = getProfileForCategory(DocumentCategory.UNKNOWN_UNSUPPORTED);
      return {
        detectedCategory: DocumentCategory.UNKNOWN_UNSUPPORTED,
        confidence: topMatch ? Math.max(0.1, topMatch.confidence) : 0.0,
        mismatchDetected: false,
        requiresReview: true,
        reviewReason: ClassificationReviewReason.UNKNOWN_DOCUMENT,
        extractionProfileId: unknownProfile.profileId,
        matchedSignals: topMatch ? topMatch.signals : [],
        alternativePredictions,
        classifierVersion: DocumentClassifierService.CLASSIFIER_VERSION,
      };
    }

    let isAmbiguous = false;
    if (
      runnerUp &&
      topMatch.confidence < 0.85 &&
      topMatch.confidence - runnerUp.confidence <= 0.10 &&
      runnerUp.confidence >= 0.40
    ) {
      isAmbiguous = true;
    }

    const mismatch = this.detectTypeMismatch(input.declaredType, topMatch.category, topMatch.confidence);

    let requiresReview = false;
    let reviewReason: ClassificationReviewReason | undefined;

    if (mismatch) {
      requiresReview = true;
      reviewReason = ClassificationReviewReason.TYPE_MISMATCH;
    } else if (isAmbiguous) {
      requiresReview = true;
      reviewReason = ClassificationReviewReason.AMBIGUOUS_SCORES;
    } else if (topMatch.confidence < DocumentClassifierService.CONFIDENCE_THRESHOLD_ACCEPT) {
      requiresReview = true;
      reviewReason = ClassificationReviewReason.LOW_CONFIDENCE;
    }

    const assignedProfile = getProfileForCategory(topMatch.category);

    return {
      detectedCategory: topMatch.category,
      detectedSubcategory: topMatch.subcategory,
      confidence: topMatch.confidence,
      mismatchDetected: mismatch,
      requiresReview,
      reviewReason,
      extractionProfileId: assignedProfile.profileId,
      matchedSignals: topMatch.signals,
      alternativePredictions,
      classifierVersion: DocumentClassifierService.CLASSIFIER_VERSION,
    };
  }

  private evaluateCategory(
    def: CategoryDefinition,
    textLower: string,
    textNoSpaces: string,
    lineLocations: Array<{
      text: string;
      spaceless: string;
      page: number;
      zone: 'header' | 'body' | 'footer';
    }>
  ): {
    score: number;
    subcategory?: string;
    signals: ClassificationEvidenceSignal[];
    distinctMatches: number;
  } {
    let totalScore = 0;
    const signals: ClassificationEvidenceSignal[] = [];
    const matchedTerms = new Set<string>();
    const subcategoryCounts: Record<string, number> = {};

    const allRules = [...def.primaryKeywords, ...def.secondaryKeywords];

    for (const rule of allRules) {
      const term = rule.term.toLowerCase();
      const spacelessTerm = term.replace(/[\s\-_:]+/g, '');
      const allowSpaceless = spacelessTerm.length >= 6 && rule.isPhrase;

      let foundInText = false;
      let count = 0;

      if (textLower.includes(term)) {
        foundInText = true;
        const matches = textLower.split(term).length - 1;
        count = Math.min(5, matches);
      } else if (allowSpaceless && textNoSpaces.includes(spacelessTerm)) {
        foundInText = true;
        const matches = textNoSpaces.split(spacelessTerm).length - 1;
        count = Math.min(5, matches);
      }

      if (foundInText) {
        matchedTerms.add(term);
        let weight = rule.weight;

        let bestZone: 'header' | 'body' | 'footer' = 'body';
        let foundPage = 1;

        for (const loc of lineLocations) {
          if (loc.text.includes(term) || (allowSpaceless && loc.spaceless.includes(spacelessTerm))) {
            bestZone = loc.zone;
            foundPage = loc.page;
            break;
          }
        }

        if (bestZone === 'header') {
          weight = Math.round(weight * 1.25);
        } else if (
          bestZone === 'footer' &&
          (term.includes('signature') || term.includes('controller') || term.includes('officer') || term.includes('mantri'))
        ) {
          weight = Math.round(weight * 1.15);
        }

        totalScore += weight;

        signals.push({
          term: rule.term,
          weight,
          page: foundPage,
          zone: bestZone,
          count,
        });

        if (rule.subcategoryHint) {
          subcategoryCounts[rule.subcategoryHint] = (subcategoryCounts[rule.subcategoryHint] || 0) + weight;
        }
      }
    }

    let bestSubcategory: string | undefined;
    let highestSubWeight = 0;
    for (const [sub, w] of Object.entries(subcategoryCounts)) {
      if (w > highestSubWeight) {
        highestSubWeight = w;
        bestSubcategory = sub;
      }
    }

    return {
      score: totalScore,
      subcategory: bestSubcategory,
      signals,
      distinctMatches: matchedTerms.size,
    };
  }

  private detectTypeMismatch(
    declaredType: DocumentType,
    detectedCategory: DocumentCategory,
    confidence: number
  ): boolean {
    if (confidence < 0.50) return false;

    if (declaredType === DocumentType.MARKSHEET && detectedCategory !== DocumentCategory.ACADEMIC_MARKSHEET) {
      return true;
    }
    if (declaredType === DocumentType.INCOME_CERTIFICATE && detectedCategory !== DocumentCategory.INCOME_CERTIFICATE) {
      return true;
    }
    if (declaredType === DocumentType.IDENTITY && detectedCategory !== DocumentCategory.IDENTITY_DOCUMENT) {
      return true;
    }

    if (declaredType === DocumentType.OTHER) {
      if (
        (detectedCategory === DocumentCategory.ACADEMIC_MARKSHEET ||
          detectedCategory === DocumentCategory.INCOME_CERTIFICATE ||
          detectedCategory === DocumentCategory.IDENTITY_DOCUMENT) &&
        confidence >= 0.80
      ) {
        return true;
      }
    }

    return false;
  }
}

export const documentClassifierService = new DocumentClassifierService();
