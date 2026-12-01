import {
  DocumentStatus,
  DocumentType,
  UserRole,
  DocumentCategory,
  ClassificationReviewReason,
  ClassificationEvidenceSignal,
  AlternativePrediction,
  ManualClassificationOverride,
  ExtractedField,
  ExtractionValidationWarning,
  ExtractionReviewReason,
  VerificationStatus,
} from '../types/index.js';

// Document response
export interface DocumentResponse {
  id: string;
  publicId: string;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  fileSizeBytes?: number;
  documentType: DocumentType;
  detectedCategory?: DocumentCategory;
  extractionProfileId?: string;
  classificationReviewReason?: string;
  extractionReviewReason?: string;
  status: DocumentStatus;
  checksum: string;
  verificationStatus?: VerificationStatus;
  verificationResultId?: string;
  scanResult?: {
    result: string;
    scannedAt: string;
    provider: string;
  };
  description?: string;
  createdAt: string;
  updatedAt: string;
}

// Document list response
export interface DocumentListResponse {
  documents: DocumentResponse[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Document access response (signed URL)
export interface DocumentAccessResponse {
  url: string;
  accessUrl?: string;
  expiresAt: string;
  documentId: string;
  accessType: 'view' | 'download';
  totalPages?: number;
}

// Auth response
export interface AuthResponse {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: UserRole;
    department?: string;
    institution?: string;
    mustChangePassword?: boolean;
  };
  accessToken: string;
  refreshToken?: string;
}

export interface EmailDispatchStatus {
  attempted: boolean;
  delivered: boolean;
  provider: 'google_relay' | 'brevo' | 'disabled' | string;
  messageId?: string;
  reason?: string;
}

export type StaffRole =
  | UserRole.VERIFICATION_OFFICER
  | UserRole.SCHOLARSHIP_OFFICER
  | UserRole.ADMIN;

export interface StaffMemberSummary {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  department?: string;
  institution?: string;
  phone?: string;
  isActive: boolean;
  mustChangePassword: boolean;
  invitedBy?: string;
  lastLogin?: string;
  passwordChangedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StaffDirectorySummary {
  totalStaff: number;
  activeStaff: number;
  suspendedStaff: number;
  pendingPasswordChange: number;
  verificationOfficers: number;
  scholarshipOfficers: number;
  admins: number;
  activeInvitations: number;
}

export interface StaffListResponse {
  staff: StaffMemberSummary[];
  summary: StaffDirectorySummary;
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ProvisionStaffResponse {
  user: StaffMemberSummary;
  temporaryPassword: string;
  onboardingSetupLink?: string;
  onboardingExpiresAt?: string;
  emailDispatch: EmailDispatchStatus;
}

export interface ResetStaffCredentialsResponse {
  userId: string;
  email: string;
  temporaryPassword: string;
  onboardingSetupLink?: string;
  onboardingExpiresAt?: string;
  emailDispatch: EmailDispatchStatus;
}

// Upload response
export interface UploadResponse {
  document: DocumentResponse;
  message: string;
}

// Module M2: OCR Contracts
export interface OcrResponse {
  documentId: string;
  publicId: string;
  provider: string;
  executionTimeMs: number;
  total_pages: number;
  full_text: string;
  average_confidence?: number | null;
  pages: Array<{
    page_number: number;
    width: number;
    height: number;
    text: string;
    lines: Array<{
      text: string;
      confidence?: number | null;
      bbox: { x: number; y: number; width: number; height: number };
      words: Array<{
        text: string;
        confidence?: number | null;
        bbox: { x: number; y: number; width: number; height: number };
      }>;
    }>;
  }>;
  createdAt: string;
}

export interface OcrRetryResponse {
  documentId: string;
  status: string;
  message: string;
}

// Module M3: Classification Contracts
export interface ClassificationResponse {
  id: string;
  documentId: string;
  publicId: string;
  ocrResultId: string;
  detectedCategory: DocumentCategory;
  detectedSubcategory?: string;
  declaredCategory: DocumentType;
  confidence: number;
  mismatchDetected: boolean;
  requiresReview: boolean;
  reviewReason?: ClassificationReviewReason;
  extractionProfileId: string;
  matchedSignals: ClassificationEvidenceSignal[];
  alternativePredictions: AlternativePrediction[];
  classifierVersion: string;
  manualOverride?: ManualClassificationOverride;
  createdAt: string;
  updatedAt: string;
}

export interface ClassificationOverrideResponse {
  documentId: string;
  status: DocumentStatus;
  previousCategory: DocumentCategory;
  newCategory: DocumentCategory;
  extractionProfileId: string;
  message: string;
}

// Module M4: Field Extraction Contracts
export interface ExtractedFieldsResponse {
  documentId: string;
  publicId: string;
  extractionResultId: string;
  detectedCategory: DocumentCategory;
  extractionProfileId: string;
  overallConfidence: number;
  fields: ExtractedField[];
  requiresReview: boolean;
  reviewReason?: ExtractionReviewReason;
  lowConfidenceCount: number;
  missingRequiredCount: number;
  validationWarnings: ExtractionValidationWarning[];
  extractorVersion: string;
  extractedAt: string;
  disclaimer: string;
}

