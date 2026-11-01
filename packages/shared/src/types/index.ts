// User roles
export enum UserRole {
  STUDENT = 'student',
  VERIFICATION_OFFICER = 'verification_officer',
  SCHOLARSHIP_OFFICER = 'scholarship_officer',
  ADMIN = 'admin',
}

// Document processing status - complete state machine
export enum DocumentStatus {
  UPLOADING = 'uploading',
  UPLOADED = 'uploaded',
  QUARANTINED = 'quarantined',
  SCANNING = 'scanning',
  SCAN_CLEAN = 'scan_clean',
  SCAN_INFECTED = 'scan_infected',
  SCAN_FAILED = 'scan_failed',
  STORED = 'stored',
  READY_FOR_OCR = 'ready_for_ocr',
  OCR_PROCESSING = 'ocr_processing',
  OCR_COMPLETE = 'ocr_complete',
  OCR_FAILED = 'ocr_failed',
  CLASSIFYING = 'classifying',
  CLASSIFIED = 'classified',
  CLASSIFICATION_FAILED = 'classification_failed',
  EXTRACTING = 'extracting',
  EXTRACTED = 'extracted',
  REVIEW_PENDING = 'review_pending',
  REVIEW_IN_PROGRESS = 'review_in_progress',
  REVIEWED = 'reviewed',
  RETURNED_FOR_CORRECTION = 'returned_for_correction',
  READY_FOR_VERIFICATION = 'ready_for_verification',
  VERIFYING = 'verifying',
  VERIFIED = 'verified',
  VERIFICATION_FAILED = 'verification_failed',
  VERIFICATION_MISMATCH = 'verification_mismatch',
  PROCESSING_COMPLETE = 'processing_complete',
  REJECTED = 'rejected',
  DELETED = 'deleted',
}

// Document types (user-declared intake types)
export enum DocumentType {
  MARKSHEET = 'marksheet',
  IDENTITY = 'identity',
  INCOME_CERTIFICATE = 'income_certificate',
  OTHER = 'other',
}

// Assignment-derived scholarship document classification taxonomy
export enum DocumentCategory {
  ACADEMIC_MARKSHEET = 'academic_marksheet',
  INCOME_CERTIFICATE = 'income_certificate',
  IDENTITY_DOCUMENT = 'identity_document',
  CASTE_CATEGORY_CERTIFICATE = 'caste_category_certificate',
  DOMICILE_RESIDENCE_CERTIFICATE = 'domicile_residence_certificate',
  ADMISSION_ENROLLMENT_PROOF = 'admission_enrollment_proof',
  OTHER_SUPPORTING = 'other_supporting',
  UNKNOWN_UNSUPPORTED = 'unknown_unsupported',
}

// Reasons why classification escalates to human review
export enum ClassificationReviewReason {
  LOW_CONFIDENCE = 'low_confidence',
  TYPE_MISMATCH = 'type_mismatch',
  AMBIGUOUS_SCORES = 'ambiguous_scores',
  UNKNOWN_DOCUMENT = 'unknown_document',
}

// Audit action types
export enum AuditAction {
  DOCUMENT_UPLOADED = 'document.uploaded',
  DOCUMENT_VALIDATION_PASSED = 'document.validation.passed',
  DOCUMENT_VALIDATION_FAILED = 'document.validation.failed',
  DOCUMENT_SCAN_STARTED = 'document.scan.started',
  DOCUMENT_SCAN_COMPLETED = 'document.scan.completed',
  DOCUMENT_SCAN_INFECTED = 'document.scan.infected',
  DOCUMENT_SCAN_FAILED = 'document.scan.failed',
  DOCUMENT_STORED = 'document.stored',
  DOCUMENT_OCR_STARTED = 'document.ocr.started',
  DOCUMENT_OCR_COMPLETED = 'document.ocr.completed',
  DOCUMENT_OCR_FAILED = 'document.ocr.failed',
  DOCUMENT_CLASSIFICATION_STARTED = 'document.classification.started',
  DOCUMENT_CLASSIFIED = 'document.classification.completed',
  DOCUMENT_CLASSIFICATION_FAILED = 'document.classification.failed',
  DOCUMENT_CLASSIFICATION_OVERRIDDEN = 'document.classification.overridden',
  DOCUMENT_CLASSIFICATION_REVIEW_FLAGGED = 'document.classification.review_flagged',
  DOCUMENT_EXTRACTION_STARTED = 'document.extraction.started',
  DOCUMENT_EXTRACTION_COMPLETED = 'document.extraction.completed',
  DOCUMENT_EXTRACTION_FAILED = 'document.extraction.failed',
  DOCUMENT_EXTRACTION_REVIEW_FLAGGED = 'document.extraction.review_flagged',
  DOCUMENT_REVIEW_STARTED = 'document.review.started',
  DOCUMENT_REVIEW_APPROVED = 'document.review.approved',
  DOCUMENT_REVIEW_REJECTED = 'document.review.rejected',
  DOCUMENT_REVIEW_RETURNED = 'document.review.returned',
  DOCUMENT_FIELD_CORRECTED = 'document.field.corrected',
  DOCUMENT_RESUBMITTED = 'document.resubmitted',
  ACADEMIC_CALCULATION_PERFORMED = 'academic.calculation.performed',
  ACADEMIC_CALCULATION_DISCREPANCY_FLAGGED = 'academic.calculation.discrepancy_flagged',
  VERIFICATION_DISPATCHED = 'verification.dispatched',
  VERIFICATION_RECEIVED = 'verification.received',
  VERIFICATION_MANUAL_FALLBACK = 'verification.manual_fallback',
  DOCUMENT_ACCESS_REQUESTED = 'document.access.requested',
  DOCUMENT_ACCESS_GRANTED = 'document.access.granted',
  DOCUMENT_ACCESS_DENIED = 'document.access.denied',
  DOCUMENT_DOWNLOADED = 'document.downloaded',
  DOCUMENT_DELETED = 'document.deleted',
  USER_REGISTERED = 'user.registered',
  USER_LOGIN = 'user.login',
  USER_LOGOUT = 'user.logout',
  USER_LOGIN_FAILED = 'user.login.failed',
}

// Scanner result
export enum ScanResult {
  CLEAN = 'clean',
  INFECTED = 'infected',
  ERROR = 'error',
  TIMEOUT = 'timeout',
}

// Standard API response
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
}

// M1 to M2 handoff contract
export interface M1ToM2Payload {
  version: '1.0';
  documentId: string;
  storageKey: string;
  requestedType: DocumentType;
  mimeType: string;
  checksum: string;
  originalFilename: string;
  uploadedBy: string;
  uploadedAt: string;
}

// Module M2: OCR Spatial and Textual Types
export interface OcrBoundingBox {
  x: number;      // 0.0 to 1.0 (normalized)
  y: number;      // 0.0 to 1.0 (normalized)
  width: number;  // 0.0 to 1.0 (normalized)
  height: number; // 0.0 to 1.0 (normalized)
}

export interface OcrWordToken {
  text: string;
  confidence?: number | null;
  bbox: OcrBoundingBox;
}

export interface OcrLine {
  text: string;
  confidence?: number | null;
  bbox: OcrBoundingBox;
  words: OcrWordToken[];
}

export interface OcrPage {
  page_number: number;
  width: number;
  height: number;
  text: string;
  lines: OcrLine[];
}

export interface OcrProcessResult {
  success: boolean;
  document_id?: string | null;
  provider: string;
  execution_time_ms: number;
  total_pages: number;
  full_text: string;
  pages: OcrPage[];
  average_confidence?: number | null;
  metadata?: Record<string, unknown>;
  error?: string | null;
}

// M2 to M3 handoff contract
export interface M2ToM3Payload {
  version: '1.0';
  documentId: string;
  ocrResultId: string;
  storageKey: string;
  requestedType: DocumentType;
  mimeType: string;
  pageCount: number;
  fullTextSample?: string;
  extractedAt: string;
}

// Module M3: Classification types and signals
export interface ClassificationEvidenceSignal {
  term: string;
  weight: number;
  page: number;
  zone?: 'header' | 'body' | 'footer';
  count?: number;
}

export interface AlternativePrediction {
  category: DocumentCategory;
  confidence: number;
  reason?: string;
}

export interface ManualClassificationOverride {
  overriddenBy: string;
  overriddenAt: string;
  previousCategory: DocumentCategory;
  newCategory: DocumentCategory;
  reason: string;
}

// M3 to M4 handoff contract
export interface M3ToM4Payload {
  version: '1.0';
  documentId: string;
  ocrResultId: string;
  classificationResultId: string;
  detectedCategory: DocumentCategory;
  detectedSubcategory?: string;
  extractionProfileId: string;
  confidence: number;
  storageKey: string;
  mimeType: string;
  classifiedAt: string;
}

// Module M4: Field Extraction Types & Contracts
export type FieldDataType = 'string' | 'number' | 'date' | 'currency' | 'percentage' | 'array';
export type FieldValidationStatus = 'valid' | 'warning' | 'invalid';

export enum ExtractionReviewReason {
  LOW_CONFIDENCE_FIELD = 'low_confidence_field',
  MISSING_REQUIRED_FIELD = 'missing_required_field',
  VALIDATION_FAILED = 'validation_failed',
  UNSUPPORTED_PROFILE = 'unsupported_profile',
}

export interface ExtractedField {
  fieldName: string;
  label: string;
  value: unknown;
  rawValue: string;
  dataType: FieldDataType;
  confidence: number;
  isLowConfidence: boolean;
  confidenceThreshold: number;
  pageNumber: number;
  bbox?: OcrBoundingBox;
  sourceEvidence?: string;
  validationStatus: FieldValidationStatus;
  validationMessage?: string;
}

export interface ExtractionValidationWarning {
  fieldName: string;
  ruleName: string;
  message: string;
  severity: 'warning' | 'error';
}

export interface ExtractionResultData {
  id?: string;
  documentId: string;
  publicDocumentId: string;
  ocrResultId: string;
  classificationResultId?: string;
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
  extractedAt: string;
}

// M4 to M5 handoff contract
export interface M4ToM5Payload {
  version: '1.0';
  documentId: string;
  extractionResultId: string;
  detectedCategory: DocumentCategory;
  extractionProfileId: string;
  requiresReview: boolean;
  reviewReason?: string;
  extractedAt: string;
}

// Module M5: Human Review & Correction Types & Contracts
export type ReviewDecisionType = 'approved' | 'rejected' | 'returned_for_correction';

export interface FieldCorrectionRecord {
  fieldName: string;
  previousValue: unknown;
  correctedValue: unknown;
  justification: string;
  correctedBy: string;
  correctedAt: string;
}

export interface ReviewDecisionInput {
  decision: ReviewDecisionType;
  remarks?: string;
  rejectionReason?: string;
  returnInstructions?: string;
}

export interface FieldCorrectionInput {
  fieldName: string;
  correctedValue: unknown;
  justification: string;
}

export interface ReviewQueueItem {
  id: string;
  publicId: string;
  originalFilename: string;
  ownerName: string;
  ownerEmail: string;
  documentType: DocumentType;
  detectedCategory?: DocumentCategory;
  status: DocumentStatus;
  fileSizeBytes: number;
  priority: 'low' | 'medium' | 'high' | 'critical';
  reviewReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewDossierResponse {
  document: {
    id: string;
    publicId: string;
    originalFilename: string;
    ownerId: string;
    ownerEmail: string;
    documentType: DocumentType;
    status: DocumentStatus;
    detectedCategory?: DocumentCategory;
    fileSizeBytes: number;
    createdAt: string;
    reviewRemarks?: string;
    returnInstructions?: string;
    isResubmissionAllowed?: boolean;
    storageUrl?: string;
  };
  ocr?: {
    full_text: string;
    average_confidence?: number | null;
    total_pages: number;
    pages: OcrPage[];
  };
  classification?: {
    detectedCategory: DocumentCategory;
    confidence: number;
    matchedSignals: ClassificationEvidenceSignal[];
    mismatchDetected: boolean;
    reviewReason?: string;
    manualOverride?: ManualClassificationOverride;
  };
  extraction?: {
    extractionProfileId: string;
    fields: ExtractedField[];
    overallConfidence: number;
    validationWarnings: ExtractionValidationWarning[];
    requiresReview: boolean;
    reviewReason?: string;
    corrections: FieldCorrectionRecord[];
  };
  reviewHistory: Array<{
    id: string;
    reviewerId: string;
    reviewerName?: string;
    decision: ReviewDecisionType;
    remarks?: string;
    rejectionReason?: string;
    returnInstructions?: string;
    fieldCorrections: FieldCorrectionRecord[];
    reviewedAt: string;
  }>;
}

// Module M6: Academic Calculation & Consistency Types & Contracts
export type AcademicConsistencyStatus = 'PASS' | 'WARNING' | 'FAIL';
export type AcademicOverallStatus = 'passed' | 'warning' | 'discrepancy_detected' | 'incomplete';
export type AcademicValueSource = 'm5_correction' | 'm4_extraction' | 'ocr_raw';

export interface AcademicAuthoritativeInput {
  fieldName: string;
  value: unknown;
  source: AcademicValueSource;
  confidence: number;
  correctedBy?: string;
  justification?: string;
}

export interface AcademicSubjectItem {
  subjectName: string;
  subjectCode?: string;
  marksObtained?: number;
  maximumMarks?: number;
  grade?: string;
  gradePoint?: number;
  credits?: number;
  isPass: boolean;
  statusNote?: string;
}

export interface AcademicConsistencyCheck {
  ruleId: string;
  ruleName: string;
  status: AcademicConsistencyStatus;
  severity: 'info' | 'warning' | 'critical';
  expectedValue?: string;
  observedValue?: string;
  explanation: string;
  sourceField?: string;
  requiresReview: boolean;
}

export interface AcademicCalculatedValues {
  totalMarksObtained?: number;
  maximumMarks?: number;
  calculatedPercentage?: number;
  declaredPercentage?: number;
  percentageDiscrepancy?: number;
  sgpa?: number;
  cgpa?: number;
  divisionOrGrade?: string;
  isPassed?: boolean;
}

export interface AcademicCalculationResult {
  id?: string;
  documentId: string;
  publicDocumentId: string;
  studentId: string;
  studentName?: string;
  institutionName?: string;
  examinationYear?: number;
  authoritativeInputs: AcademicAuthoritativeInput[];
  calculatedValues: AcademicCalculatedValues;
  subjects: AcademicSubjectItem[];
  consistencyChecks: AcademicConsistencyCheck[];
  overallStatus: AcademicOverallStatus;
  requiresReview: boolean;
  disclaimer: string;
  calculatedAt: string;
  recalculatedAt?: string;
}

export interface CrossDocumentAcademicSummary {
  studentId: string;
  studentName: string;
  totalAcademicDocuments: number;
  documents: Array<{
    documentId: string;
    publicId: string;
    originalFilename: string;
    category: DocumentCategory;
    institutionName?: string;
    examinationYear?: number;
    percentage?: number;
    sgpa?: number;
    cgpa?: number;
    overallStatus: AcademicOverallStatus;
  }>;
  progressionChecks: AcademicConsistencyCheck[];
  overallAcademicStatus: AcademicOverallStatus;
}

// ==========================================
// Module 7: External Verification Adapter Types
// ==========================================

export enum VerificationStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  VERIFIED = 'VERIFIED',
  NOT_VERIFIED = 'NOT_VERIFIED',
  PARTIALLY_MATCHED = 'PARTIALLY_MATCHED',
  UNAVAILABLE = 'UNAVAILABLE',
  ERROR = 'ERROR',
  REQUIRES_MANUAL_REVIEW = 'REQUIRES_MANUAL_REVIEW',
}

export interface AuthorityVerificationClaim {
  claimName: string;            // e.g. "candidate_name", "total_marks", "annual_income"
  documentExtractedValue: unknown;
  authorityReturnedValue: unknown;
  isMatched: boolean;
  varianceNote?: string;
}

export interface VerificationAdapterResult {
  adapterIdentifier: string;
  authorityName: string;
  isSimulatedData: boolean;    // MUST be false in production
  status: VerificationStatus;
  authenticityConfirmed: boolean;
  authorityReferenceId?: string;
  claims: AuthorityVerificationClaim[];
  rawResponsePayload: Record<string, unknown>;
  responseSignatureHash?: string;
  failureReason?: string;
  verifiedAt: string;
}

export interface VerificationRequestItem {
  id: string;
  documentId: string;
  studentId: string;
  adapterIdentifier: string;
  isSimulatedProvider: boolean;
  requestPayload: Record<string, unknown>;
  status: 'PENDING' | 'IN_PROGRESS' | 'SUCCESS' | 'FAILED' | 'REJECTED';
  initiatedByUserId: string;
  dispatchedAt: string;
  respondedAt?: string;
  errorMessage?: string;
  result?: VerificationAdapterResult;
}

export interface VerificationDispatchResponse {
  requestId: string;
  documentId: string;
  adapterIdentifier: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'SUCCESS' | 'FAILED';
  isSimulatedProvider: boolean;
  message: string;
  result?: VerificationAdapterResult;
}

export interface VerificationAdapterInfo {
  identifier: string;
  name: string;
  targetAuthority: string;
  supportedCategories: DocumentCategory[];
  isSimulated: boolean;
  isAvailable: boolean;
  activeEnvironment: string;
}



