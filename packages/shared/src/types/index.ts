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
  USER_PROFILE_UPDATED = 'user.profile.updated',
  USER_PASSWORD_CHANGED = 'user.password.changed',
  STAFF_USER_PROVISIONED = 'user.staff.provisioned',
  STAFF_USER_STATUS_CHANGED = 'user.staff.status_changed',
  STAFF_USER_ROLE_UPDATED = 'user.staff.role_updated',
  STAFF_PASSWORD_RESET_ISSUED = 'user.staff.password_reset_issued',
  INVITATION_CREATED = 'auth.invitation.created',
  INVITATION_REVOKED = 'auth.invitation.revoked',
  INVITATION_REDEEMED = 'auth.invitation.redeemed',
  SCHOLARSHIP_CREATED = 'scholarship.created',
  SCHOLARSHIP_UPDATED = 'scholarship.updated',
  SCHOLARSHIP_APPLICATION_SUBMITTED = 'scholarship.application.submitted',
  SCHOLARSHIP_EVALUATION_PERFORMED = 'scholarship.evaluation.performed',
  SCHOLARSHIP_AWARDED = 'scholarship.awarded',
  SCHOLARSHIP_REJECTED = 'scholarship.rejected',
  RECOMMENDATIONS_GENERATED = 'recommendations.generated',
  RECOMMENDATIONS_REFRESHED = 'recommendations.refreshed',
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
    totalPages?: number;
  };
  ocr?: {
    provider?: string;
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

// ==========================================
// Module 8: Scholarship Rule Engine & Eligibility Types
// ==========================================

export type RuleCategory = 'academic' | 'financial' | 'demographic' | 'document' | 'general';

export type RuleOperator =
  | 'GTE'          // Greater than or equal (>=)
  | 'LTE'          // Less than or equal (<=)
  | 'GT'           // Strictly greater than (>)
  | 'LT'           // Strictly less than (<)
  | 'EQ'           // Equals (==)
  | 'NEQ'          // Not equals (!=)
  | 'IN'           // Item exists in allowed array (member of)
  | 'NOT_IN'       // Item not in disallowed array
  | 'BOOLEAN_TRUE' // Boolean flag must be true
  | 'CONTAINS'     // String contains substring
  | 'BETWEEN';     // Value falls within range [min, max]

export type CriterionEvaluationStatus =
  | 'PASSED'
  | 'FAILED'
  | 'PENDING_REVIEW'
  | 'PENDING_VERIFICATION'
  | 'MISSING_DATA';

export type OverallEligibilityStatus =
  | 'ELIGIBLE'
  | 'NOT_ELIGIBLE'
  | 'NEEDS_REVIEW'
  | 'NEEDS_VERIFICATION'
  | 'INCOMPLETE';

export type ApplicationStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'ELIGIBLE'
  | 'INELIGIBLE'
  | 'AWARDED'
  | 'REJECTED';

export interface ScholarshipCriterion {
  criterionId: string;
  category: RuleCategory;
  name: string;
  description?: string;
  fieldPath: string;
  operator: RuleOperator;
  targetValue: unknown;
  isMandatory: boolean;
  weight?: number;
}

export interface ScholarshipItem {
  id: string;
  code: string;
  name: string;
  description: string;
  fundingOrganization: string;
  category: string;
  grantAmount: number;
  academicYear: string;
  applicationStartDate: string;
  applicationEndDate: string;
  maxRecipients: number;
  currentAwardedCount: number;
  isActive: boolean;
  rulesVersion: number;
  criteria: ScholarshipCriterion[];
  requiredDocumentCategories: DocumentCategory[];
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CriterionEvaluation {
  criterionId: string;
  category: RuleCategory;
  name: string;
  operator: RuleOperator;
  targetValue: unknown;
  actualValue: unknown;
  isSatisfied: boolean;
  status: CriterionEvaluationStatus;
  dataSource: string;
  explanation: string;
}

export interface EvaluationResultItem {
  id?: string;
  applicationId?: string;
  scholarshipId: string;
  studentId: string;
  rulesVersion: number;
  overallStatus: OverallEligibilityStatus;
  eligibilityScore: number;
  isAllMandatorySatisfied: boolean;
  criteriaEvaluations: CriterionEvaluation[];
  evaluatedAt: string;
  disclaimer: string;
}

export interface ScholarshipApplicationItem {
  id: string;
  applicationNumber: string;
  scholarshipId: string;
  studentId: string;
  studentName?: string;
  studentEmail?: string;
  scholarshipName?: string;
  grantAmount?: number;
  status: ApplicationStatus;
  submittedAt: string;
  evaluationResultId?: string;
  evaluationResult?: EvaluationResultItem;
  officerRemarks?: string;
  rejectionReason?: string;
  awardedAmount?: number;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// Module 9: Explainable Scholarship Recommendation Engine Types
// ==========================================

export type RecommendationCategory =
  | 'STRONG_MATCH'
  | 'POTENTIAL_MATCH'
  | 'REQUIRES_DOCUMENT_REVIEW'
  | 'REQUIRES_VERIFICATION'
  | 'INCOMPLETE_DOCUMENTS'
  | 'ALREADY_APPLIED'
  | 'NOT_ELIGIBLE'
  | 'DEADLINE_CLOSED';

export type RecommendationActionType =
  | 'APPLY_NOW'
  | 'UPLOAD_DOCUMENT'
  | 'AWAIT_REVIEW'
  | 'AWAIT_VERIFICATION'
  | 'VIEW_APPLICATION'
  | 'EXPLORE_OTHERS';

export interface RecommendationMatchingFactor {
  title: string;
  description: string;
  dataSource: string;
  isSatisfied: boolean;
}

export interface RecommendationPendingCheck {
  title: string;
  description: string;
  dependentAuthority: string;
}

export interface RecommendationMissingInfo {
  title: string;
  description: string;
  actionRequired: string;
}

export interface RecommendationFailedMandatory {
  title: string;
  description: string;
  currentValue: string;
  requiredValue: string;
}

export interface RecommendationNextAction {
  actionType: RecommendationActionType;
  label: string;
  navigationRoute: string;
  isActionableNow: boolean;
}

export interface ScholarshipRecommendationItem {
  scholarshipId: string;
  scholarshipCode: string;
  scholarshipName: string;
  grantAmount: number;
  category: string;
  fundingOrganization: string;
  rank: number;
  compositeScore: number;
  recommendationCategory: RecommendationCategory;
  m8EligibilityStatus: OverallEligibilityStatus;
  m8EligibilityScore: number;
  matchingFactors: RecommendationMatchingFactor[];
  pendingChecks: RecommendationPendingCheck[];
  missingInformation: RecommendationMissingInfo[];
  failedMandatoryFactors: RecommendationFailedMandatory[];
  nextRecommendedAction: RecommendationNextAction;
  existingApplicationId?: string;
  existingApplicationStatus?: ApplicationStatus;
  applicationDeadline?: string;
  daysUntilDeadline?: number;
  requiredDocumentCategories: DocumentCategory[];
}

export interface RecommendationBatchItem {
  id?: string;
  studentId: string;
  generatedAt: string;
  lastRefreshedAt: string;
  triggerEvent: string;
  profileSnapshot: {
    academicPercentage?: number;
    sgpa?: number;
    annualIncome?: number;
    uploadedCategories: string[];
    documentsCount: number;
  };
  recommendations: ScholarshipRecommendationItem[];
  totalEvaluated: number;
  totalEligible: number;
}

export interface ScholarshipComparisonAttribute {
  attributeName: string;
  category: 'overview' | 'financial' | 'academic' | 'documents' | 'status';
  values: Record<string, string | number | boolean | null>;
}

export interface ScholarshipComparisonMatrix {
  scholarships: Array<{
    id: string;
    code: string;
    name: string;
    grantAmount: number;
    category: string;
    fundingOrganization: string;
    recommendationCategory: RecommendationCategory;
    compositeScore: number;
    m8EligibilityStatus: OverallEligibilityStatus;
  }>;
  attributes: ScholarshipComparisonAttribute[];
}

// ==========================================
// Module 10: Application Timeline, Audit Trail & Reporting Types
// ==========================================

export type TimelineCategory = 'document' | 'academic' | 'verification' | 'scholarship' | 'system';

export type TimelineEventStatus = 'completed' | 'in_progress' | 'action_required' | 'rejected' | 'info';

export interface TimelineEventItem {
  id: string;
  action: AuditAction | string;
  category: TimelineCategory;
  status: TimelineEventStatus;
  title: string;
  description: string;
  timestamp: string;
  actor?: {
    id?: string;
    name?: string;
    role?: string;
    isSystem: boolean;
  };
  entityReference?: {
    entityType: 'document' | 'scholarship' | 'application' | 'verification' | 'user';
    entityId: string;
    label?: string;
  };
  metadata?: Record<string, unknown>;
}

export interface TimelineFeedResponse {
  events: TimelineEventItem[];
  total: number;
  stagesSummary: {
    documentsUploaded: number;
    documentsReviewed: number;
    documentsVerified: number;
    applicationSubmitted: boolean;
    currentApplicationStatus?: string;
  };
}

export interface AuditEntryItem {
  id: string;
  action: AuditAction;
  actor?: string | null;
  actorRole?: string;
  actorName?: string;
  resourceType: string;
  resourceId: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  correlationId?: string;
  createdAt: string;
}

export interface AuditQueryResponse {
  entries: AuditEntryItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ReportingOverviewMetrics {
  totalStudents: number;
  totalApplications: number;
  totalAwardedApplications: number;
  totalRejectedApplications: number;
  totalUnderReviewApplications: number;
  totalDocumentsUploaded: number;
  totalDocumentsReviewed: number;
  totalFundingAllocated: number;
  totalFundingAwarded: number;
  generatedAt: string;
}

export interface ApplicationFunnelMetrics {
  statusDistribution: Record<string, number>;
  categoryDistribution: Record<string, number>;
  totalApplications: number;
  awardedRatio: number;
}

export interface DocumentProcessingMetrics {
  statusDistribution: Record<string, number>;
  categoryDistribution: Record<string, number>;
  totalDocuments: number;
  reviewedPercentage: number;
  quarantinedCount: number;
}

export interface VerificationMetrics {
  totalRequests: number;
  verifiedCount: number;
  failedCount: number;
  pendingCount: number;
  successRate: number;
  adapterDistribution: Record<string, { total: number; verified: number; simulated: boolean }>;
}

export interface OfficerWorkloadMetrics {
  officers: Array<{
    officerId: string;
    officerName: string;
    role: string;
    totalReviews: number;
    approvals: number;
    rejections: number;
    correctionsCount: number;
    returnsCount: number;
  }>;
}

export interface ScholarshipCapacityMetrics {
  scholarships: Array<{
    id: string;
    code: string;
    name: string;
    maxRecipients: number;
    currentAwardedCount: number;
    grantAmount: number;
    totalBudget: number;
    committedBudget: number;
    utilizationPercentage: number;
  }>;
}

// ============================================================================
// Section 11: Notifications & Communication Types
// ============================================================================

export enum NotificationType {
  DOCUMENT_RECEIVED = 'document.received',
  PROCESSING_COMPLETE = 'document.processing_complete',
  REVIEW_REQUIRED = 'document.review_required',
  ADDITIONAL_DOCUMENT_NEEDED = 'document.additional_needed',
  DOCUMENT_RETURNED = 'document.returned',
  DOCUMENT_APPROVED = 'document.approved',
  DOCUMENT_REJECTED = 'document.rejected',
  VERIFICATION_OUTCOME = 'verification.outcome',
  RECOMMENDATION_ISSUED = 'recommendation.issued',
  AWARD_DECISION = 'scholarship.award_decision',
  SYSTEM_ALERT = 'system.alert',
}

export enum NotificationPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  URGENT = 'urgent',
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  actorId?: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  priority: NotificationPriority;
  isRead: boolean;
  metadata?: Record<string, unknown>;
  createdAt: string;
  readAt?: string;
}

export interface NotificationListResponse {
  notifications: NotificationItem[];
  unreadCount: number;
  total: number;
  page: number;
  limit: number;
}
