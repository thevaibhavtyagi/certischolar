import { DocumentCategory } from '@certischolar/shared';

export interface PredefinedProfile {
  profileId: string;
  name: string;
  documentCategory: DocumentCategory;
  version: string;
  description: string;
  targetFields: Array<{
    fieldName: string;
    label: string;
    required: boolean;
    dataType: 'string' | 'number' | 'date' | 'currency' | 'percentage';
    confidenceThreshold: number;
  }>;
  validationRules: Array<{
    ruleName: string;
    expression: string;
    description: string;
  }>;
}

export const DEFAULT_EXTRACTION_PROFILES: Record<DocumentCategory, PredefinedProfile> = {
  [DocumentCategory.ACADEMIC_MARKSHEET]: {
    profileId: 'profile_marksheet_standard_v1',
    name: 'Standard Academic Marksheet / Transcript Profile',
    documentCategory: DocumentCategory.ACADEMIC_MARKSHEET,
    version: '1.0.0',
    description: 'Extracts student examination marks, board details, subject scores, and total percentages',
    targetFields: [
      { fieldName: 'candidate_name', label: 'Candidate Name', required: true, dataType: 'string', confidenceThreshold: 0.85 },
      { fieldName: 'roll_number', label: 'Roll Number / Registration No', required: true, dataType: 'string', confidenceThreshold: 0.90 },
      { fieldName: 'institution_name', label: 'Board / University / School Name', required: true, dataType: 'string', confidenceThreshold: 0.80 },
      { fieldName: 'examination_year', label: 'Passing Year', required: true, dataType: 'number', confidenceThreshold: 0.85 },
      { fieldName: 'total_marks_obtained', label: 'Total Marks Obtained', required: true, dataType: 'number', confidenceThreshold: 0.85 },
      { fieldName: 'maximum_marks', label: 'Maximum Marks', required: true, dataType: 'number', confidenceThreshold: 0.85 },
      { fieldName: 'percentage', label: 'Calculated / Printed Percentage', required: true, dataType: 'percentage', confidenceThreshold: 0.85 },
      { fieldName: 'division_or_grade', label: 'Division / Overall Grade', required: false, dataType: 'string', confidenceThreshold: 0.75 },
    ],
    validationRules: [
      { ruleName: 'marks_ratio_consistency', expression: 'total_marks_obtained <= maximum_marks', description: 'Obtained marks cannot exceed maximum marks' },
      { ruleName: 'percentage_consistency', expression: 'abs((total_marks_obtained / maximum_marks) * 100 - percentage) < 0.5', description: 'Printed percentage must match recomputed marks' },
    ],
  },

  [DocumentCategory.INCOME_CERTIFICATE]: {
    profileId: 'profile_income_certificate_v1',
    name: 'Government Income Certificate Profile',
    documentCategory: DocumentCategory.INCOME_CERTIFICATE,
    version: '1.0.0',
    description: 'Extracts declared annual family income, issuing authority, certificate validity, and beneficiary details',
    targetFields: [
      { fieldName: 'beneficiary_name', label: 'Beneficiary / Student Name', required: true, dataType: 'string', confidenceThreshold: 0.85 },
      { fieldName: 'father_or_guardian_name', label: 'Father / Guardian Name', required: true, dataType: 'string', confidenceThreshold: 0.85 },
      { fieldName: 'annual_income', label: 'Annual Family Income (INR)', required: true, dataType: 'currency', confidenceThreshold: 0.90 },
      { fieldName: 'certificate_number', label: 'Certificate / Application Number', required: true, dataType: 'string', confidenceThreshold: 0.85 },
      { fieldName: 'issuing_authority', label: 'Issuing Officer / Tahsildar / SDM', required: true, dataType: 'string', confidenceThreshold: 0.80 },
      { fieldName: 'issue_date', label: 'Date of Issue', required: true, dataType: 'date', confidenceThreshold: 0.85 },
      { fieldName: 'validity_period', label: 'Validity / Financial Year', required: false, dataType: 'string', confidenceThreshold: 0.75 },
    ],
    validationRules: [
      { ruleName: 'positive_income', expression: 'annual_income >= 0', description: 'Annual income must be a non-negative value' },
    ],
  },

  [DocumentCategory.IDENTITY_DOCUMENT]: {
    profileId: 'profile_identity_aadhaar_v1',
    name: 'National Identity Document (Aadhaar / Passport / Voter ID) Profile',
    documentCategory: DocumentCategory.IDENTITY_DOCUMENT,
    version: '1.0.0',
    description: 'Extracts citizen identity number, full name, date of birth, gender, and residential address',
    targetFields: [
      { fieldName: 'full_name', label: 'Full Name', required: true, dataType: 'string', confidenceThreshold: 0.85 },
      { fieldName: 'identity_number', label: 'Identity / Aadhaar / Voter / Passport Number', required: true, dataType: 'string', confidenceThreshold: 0.90 },
      { fieldName: 'date_of_birth', label: 'Date of Birth (DOB)', required: true, dataType: 'date', confidenceThreshold: 0.85 },
      { fieldName: 'gender', label: 'Gender', required: true, dataType: 'string', confidenceThreshold: 0.85 },
      { fieldName: 'address', label: 'Address', required: false, dataType: 'string', confidenceThreshold: 0.75 },
    ],
    validationRules: [
      { ruleName: 'valid_dob', expression: 'date_of_birth < now()', description: 'Date of birth must be in the past' },
    ],
  },

  [DocumentCategory.CASTE_CATEGORY_CERTIFICATE]: {
    profileId: 'profile_caste_certificate_v1',
    name: 'Caste / Category Certificate Profile',
    documentCategory: DocumentCategory.CASTE_CATEGORY_CERTIFICATE,
    version: '1.0.0',
    description: 'Extracts claimed category (SC/ST/OBC/EWS), sub-caste, issuing officer, and certificate number',
    targetFields: [
      { fieldName: 'candidate_name', label: 'Candidate Name', required: true, dataType: 'string', confidenceThreshold: 0.85 },
      { fieldName: 'category', label: 'Category (SC/ST/OBC/EWS/General)', required: true, dataType: 'string', confidenceThreshold: 0.85 },
      { fieldName: 'caste_name', label: 'Sub-Caste / Tribe Name', required: false, dataType: 'string', confidenceThreshold: 0.80 },
      { fieldName: 'certificate_number', label: 'Certificate Number', required: true, dataType: 'string', confidenceThreshold: 0.85 },
      { fieldName: 'issuing_district', label: 'Issuing District / State', required: true, dataType: 'string', confidenceThreshold: 0.80 },
    ],
    validationRules: [],
  },

  [DocumentCategory.DOMICILE_RESIDENCE_CERTIFICATE]: {
    profileId: 'profile_domicile_v1',
    name: 'State Domicile / Nativity Certificate Profile',
    documentCategory: DocumentCategory.DOMICILE_RESIDENCE_CERTIFICATE,
    version: '1.0.0',
    description: 'Extracts state of residence, duration of domicile, and authority details',
    targetFields: [
      { fieldName: 'resident_name', label: 'Resident Name', required: true, dataType: 'string', confidenceThreshold: 0.85 },
      { fieldName: 'domicile_state', label: 'State of Domicile', required: true, dataType: 'string', confidenceThreshold: 0.85 },
      { fieldName: 'certificate_number', label: 'Certificate Number', required: true, dataType: 'string', confidenceThreshold: 0.85 },
      { fieldName: 'issue_date', label: 'Date of Issue', required: true, dataType: 'date', confidenceThreshold: 0.80 },
    ],
    validationRules: [],
  },

  [DocumentCategory.ADMISSION_ENROLLMENT_PROOF]: {
    profileId: 'profile_admission_receipt_v1',
    name: 'College Admission / Fee Receipt Profile',
    documentCategory: DocumentCategory.ADMISSION_ENROLLMENT_PROOF,
    version: '1.0.0',
    description: 'Extracts college enrollment number, course name, academic year, and fee amount paid',
    targetFields: [
      { fieldName: 'student_name', label: 'Student Name', required: true, dataType: 'string', confidenceThreshold: 0.85 },
      { fieldName: 'enrollment_number', label: 'Enrollment / Admission No', required: true, dataType: 'string', confidenceThreshold: 0.85 },
      { fieldName: 'college_name', label: 'College / Institute Name', required: true, dataType: 'string', confidenceThreshold: 0.80 },
      { fieldName: 'course_name', label: 'Course / Degree Name', required: true, dataType: 'string', confidenceThreshold: 0.80 },
      { fieldName: 'fee_paid_amount', label: 'Fee Paid Amount (INR)', required: false, dataType: 'currency', confidenceThreshold: 0.80 },
    ],
    validationRules: [],
  },

  [DocumentCategory.OTHER_SUPPORTING]: {
    profileId: 'profile_generic_supporting_v1',
    name: 'Generic Supporting Scholarship Document Profile',
    documentCategory: DocumentCategory.OTHER_SUPPORTING,
    version: '1.0.0',
    description: 'Generic key-value extraction for miscellaneous scholarship documents',
    targetFields: [
      { fieldName: 'document_title', label: 'Document Title', required: true, dataType: 'string', confidenceThreshold: 0.75 },
      { fieldName: 'beneficiary_name', label: 'Beneficiary Name', required: false, dataType: 'string', confidenceThreshold: 0.75 },
    ],
    validationRules: [],
  },

  [DocumentCategory.UNKNOWN_UNSUPPORTED]: {
    profileId: 'profile_unsupported_v1',
    name: 'Unsupported / Unclassified Document Profile',
    documentCategory: DocumentCategory.UNKNOWN_UNSUPPORTED,
    version: '1.0.0',
    description: 'Fallback profile for documents requiring human review and manual classification',
    targetFields: [],
    validationRules: [],
  },
};

export function getProfileForCategory(category: DocumentCategory): PredefinedProfile {
  return DEFAULT_EXTRACTION_PROFILES[category] || DEFAULT_EXTRACTION_PROFILES[DocumentCategory.UNKNOWN_UNSUPPORTED];
}
