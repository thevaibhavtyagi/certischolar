import { z } from 'zod';
import {
  DocumentType,
  DocumentStatus,
  UserRole,
  DocumentCategory,
  ClassificationReviewReason,
  ExtractionReviewReason,
} from '../types/index.js';

// Document upload schema
export const documentUploadSchema = z.object({
  documentType: z.nativeEnum(DocumentType),
  description: z.string().max(500).optional(),
});

// User registration schema
export const userRegistrationSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  role: z.nativeEnum(UserRole).optional().default(UserRole.STUDENT),
  inviteCode: z.string().trim().optional(),
});

// Login schema
export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// Document query schema
export const documentQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.nativeEnum(DocumentStatus).optional(),
  type: z.nativeEnum(DocumentType).optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'originalFilename']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

// M1 to M2 payload schema
export const m1ToM2PayloadSchema = z.object({
  version: z.literal('1.0'),
  documentId: z.string(),
  storageKey: z.string(),
  requestedType: z.nativeEnum(DocumentType),
  mimeType: z.string(),
  checksum: z.string(),
  originalFilename: z.string(),
  uploadedBy: z.string(),
  uploadedAt: z.string().datetime(),
});

// Module M2: OCR Schemas
export const ocrBoundingBoxSchema = z.object({
  x: z.number().min(0.0).max(1.0),
  y: z.number().min(0.0).max(1.0),
  width: z.number().min(0.0).max(1.0),
  height: z.number().min(0.0).max(1.0),
});

export const ocrWordTokenSchema = z.object({
  text: z.string(),
  confidence: z.number().min(0.0).max(1.0).nullable().optional(),
  bbox: ocrBoundingBoxSchema,
});

export const ocrLineSchema = z.object({
  text: z.string(),
  confidence: z.number().min(0.0).max(1.0).nullable().optional(),
  bbox: ocrBoundingBoxSchema,
  words: z.array(ocrWordTokenSchema).default([]),
});

export const ocrPageSchema = z.object({
  page_number: z.number().int().positive(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  text: z.string(),
  lines: z.array(ocrLineSchema).default([]),
});

export const ocrProcessResponseSchema = z.object({
  success: z.boolean(),
  document_id: z.string().nullable().optional(),
  provider: z.string(),
  execution_time_ms: z.number(),
  total_pages: z.number().int().nonnegative(),
  full_text: z.string(),
  pages: z.array(ocrPageSchema).default([]),
  average_confidence: z.number().min(0.0).max(1.0).nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
  error: z.string().nullable().optional(),
});

// M2 to M3 payload schema
export const m2ToM3PayloadSchema = z.object({
  version: z.literal('1.0'),
  documentId: z.string(),
  ocrResultId: z.string(),
  storageKey: z.string(),
  requestedType: z.nativeEnum(DocumentType),
  mimeType: z.string(),
  pageCount: z.number().int().positive(),
  fullTextSample: z.string().optional(),
  extractedAt: z.string().datetime(),
});

// Module M3: Classification Schemas
export const documentCategorySchema = z.nativeEnum(DocumentCategory);
export const classificationReviewReasonSchema = z.nativeEnum(ClassificationReviewReason);

export const classificationEvidenceSignalSchema = z.object({
  term: z.string(),
  weight: z.number(),
  page: z.number().int().positive(),
  zone: z.enum(['header', 'body', 'footer']).optional(),
  count: z.number().int().nonnegative().optional(),
});

export const alternativePredictionSchema = z.object({
  category: z.nativeEnum(DocumentCategory),
  confidence: z.number().min(0.0).max(1.0),
  reason: z.string().optional(),
});

export const classificationOverrideSchema = z.object({
  newCategory: z.nativeEnum(DocumentCategory),
  reason: z.string().min(3).max(500),
});

// M3 to M4 payload schema
export const m3ToM4PayloadSchema = z.object({
  version: z.literal('1.0'),
  documentId: z.string(),
  ocrResultId: z.string(),
  classificationResultId: z.string(),
  detectedCategory: z.nativeEnum(DocumentCategory),
  detectedSubcategory: z.string().optional(),
  extractionProfileId: z.string(),
  confidence: z.number().min(0.0).max(1.0),
  storageKey: z.string(),
  mimeType: z.string(),
  classifiedAt: z.string().datetime(),
});

// Module M4: Field Extraction Schemas
export const fieldDataTypeSchema = z.enum(['string', 'number', 'date', 'currency', 'percentage', 'array']);
export const fieldValidationStatusSchema = z.enum(['valid', 'warning', 'invalid']);
export const extractionReviewReasonSchema = z.nativeEnum(ExtractionReviewReason);

export const extractedFieldBboxSchema = z.object({
  x: z.number().min(0.0).max(1.0),
  y: z.number().min(0.0).max(1.0),
  width: z.number().min(0.0).max(1.0),
  height: z.number().min(0.0).max(1.0),
});

export const extractedFieldSchema = z.object({
  fieldName: z.string().min(1),
  label: z.string().min(1),
  value: z.unknown(),
  rawValue: z.string(),
  dataType: fieldDataTypeSchema,
  confidence: z.number().min(0.0).max(1.0),
  isLowConfidence: z.boolean(),
  confidenceThreshold: z.number().min(0.0).max(1.0),
  pageNumber: z.number().int().positive(),
  bbox: extractedFieldBboxSchema.optional(),
  sourceEvidence: z.string().optional(),
  validationStatus: fieldValidationStatusSchema,
  validationMessage: z.string().optional(),
});

export const extractionValidationWarningSchema = z.object({
  fieldName: z.string().min(1),
  ruleName: z.string().min(1),
  message: z.string(),
  severity: z.enum(['warning', 'error']),
});

export const extractionResultSchema = z.object({
  id: z.string().optional(),
  documentId: z.string(),
  publicDocumentId: z.string(),
  ocrResultId: z.string(),
  classificationResultId: z.string().optional(),
  extractionProfileId: z.string(),
  detectedCategory: z.nativeEnum(DocumentCategory),
  fields: z.array(extractedFieldSchema),
  overallConfidence: z.number().min(0.0).max(1.0),
  lowConfidenceCount: z.number().int().nonnegative(),
  missingRequiredCount: z.number().int().nonnegative(),
  validationWarnings: z.array(extractionValidationWarningSchema),
  requiresReview: z.boolean(),
  reviewReason: extractionReviewReasonSchema.optional(),
  extractorVersion: z.string(),
  disclaimer: z.string(),
  extractedAt: z.string(),
});

export const m4ToM5PayloadSchema = z.object({
  version: z.literal('1.0'),
  documentId: z.string(),
  extractionResultId: z.string(),
  detectedCategory: z.nativeEnum(DocumentCategory),
  extractionProfileId: z.string(),
  requiresReview: z.boolean(),
  reviewReason: z.string().optional(),
  extractedAt: z.string().datetime(),
});

// Pagination schema
export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

// Module M5: Human Review & Correction Schemas
export const fieldCorrectionSchema = z.object({
  fieldName: z.string().min(1).max(100),
  correctedValue: z.unknown(),
  justification: z.string().min(5, 'Justification must be at least 5 characters long').max(500),
});

export const reviewDecisionSchema = z
  .object({
    decision: z.enum(['approved', 'rejected', 'returned_for_correction']),
    remarks: z.string().max(1000).optional(),
    rejectionReason: z.string().max(255).optional(),
    returnInstructions: z.string().max(1000).optional(),
  })
  .refine(
    (data) => {
      if (data.decision === 'rejected') {
        return Boolean(data.rejectionReason && data.rejectionReason.trim().length >= 3);
      }
      if (data.decision === 'returned_for_correction') {
        return Boolean(data.returnInstructions && data.returnInstructions.trim().length >= 5);
      }
      return true;
    },
    {
      message:
        'Rejection requires a rejectionReason, and returning for correction requires returnInstructions (min 5 chars)',
    }
  );

export const reviewQueueQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum(['review_pending', 'review_in_progress', 'returned_for_correction', 'all']).default('review_pending'),
  category: z.nativeEnum(DocumentCategory).optional(),
  search: z.string().optional(),
  priority: z.enum(['all', 'low', 'medium', 'high', 'critical']).default('all'),
});

// Module M6: Academic Calculation Schemas
export const recalculateAcademicSchema = z.object({
  force: z.boolean().optional().default(false),
  customTolerance: z.number().min(0).max(5).optional(),
});

export const academicCalculationQuerySchema = z.object({
  includeCrossDocument: z.coerce.boolean().optional().default(true),
});

// Module M7: External Verification Schemas
export const triggerVerificationSchema = z.object({
  adapterIdentifier: z.string().optional(),
  identityPayloadOverrides: z.record(z.unknown()).optional(),
  forceResubmit: z.boolean().optional().default(false),
});

export const manualVerificationFallbackSchema = z.object({
  verifiedStatus: z.enum(['VERIFIED', 'NOT_VERIFIED', 'REQUIRES_MANUAL_REVIEW']),
  reason: z.string().min(5, 'Reason must be at least 5 characters'),
  externalReference: z.string().optional(),
});

// Module M8: Scholarship Rule Engine & Eligibility Schemas
export const scholarshipCriterionSchema = z.object({
  criterionId: z.string().min(1),
  category: z.enum(['academic', 'financial', 'demographic', 'document', 'general']),
  name: z.string().min(2, 'Criterion name must be at least 2 characters'),
  description: z.string().optional(),
  fieldPath: z.string().min(1, 'fieldPath is required'),
  operator: z.enum(['GTE', 'LTE', 'GT', 'LT', 'EQ', 'NEQ', 'IN', 'NOT_IN', 'BOOLEAN_TRUE', 'CONTAINS', 'BETWEEN']),
  targetValue: z.unknown(),
  isMandatory: z.boolean().default(true),
  weight: z.number().min(0).max(100).optional(),
});

export const createScholarshipSchema = z.object({
  code: z.string().min(3).max(30).regex(/^[A-Z0-9_-]+$/, 'Code must be uppercase alphanumeric with dashes/underscores'),
  name: z.string().min(3, 'Name must be at least 3 characters'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  fundingOrganization: z.string().min(2, 'Funding organization is required'),
  category: z.string().default('General Merit'),
  grantAmount: z.number().positive('Grant amount must be positive'),
  academicYear: z.string().default('2026-2027'),
  applicationStartDate: z.string().or(z.date()),
  applicationEndDate: z.string().or(z.date()),
  maxRecipients: z.number().int().positive().default(100),
  criteria: z.array(scholarshipCriterionSchema).min(1, 'At least one criterion is required'),
  requiredDocumentCategories: z.array(z.nativeEnum(DocumentCategory)).default([]),
  isActive: z.boolean().default(true),
});

export const updateScholarshipSchema = createScholarshipSchema.partial();

export const submitApplicationSchema = z.object({
  scholarshipId: z.string().min(1, 'scholarshipId is required'),
});

export const applicationDecisionSchema = z.object({
  status: z.enum(['AWARDED', 'REJECTED', 'UNDER_REVIEW']),
  remarks: z.string().optional(),
  rejectionReason: z.string().optional(),
  awardedAmount: z.number().optional(),
});

export const hypotheticalEvaluationSchema = z.object({
  academicPercentage: z.number().min(0).max(100).optional(),
  sgpa: z.number().min(0).max(10).optional(),
  annualIncome: z.number().min(0).optional(),
  socialCategory: z.string().optional(),
  domicileState: z.string().optional(),
  hasPassedAllSubjects: z.boolean().optional().default(true),
  hasMarksheet: z.boolean().optional().default(true),
  hasIncomeCert: z.boolean().optional().default(true),
  hasIdentityDoc: z.boolean().optional().default(true),
  isIncomeVerified: z.boolean().optional().default(true),
});

export const queryScholarshipsSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  category: z.string().optional(),
  search: z.string().optional(),
  activeOnly: z
    .preprocess((val) => {
      if (val === 'false' || val === false) return false;
      if (val === 'true' || val === true) return true;
      return undefined;
    }, z.boolean().optional().default(true)),
});

export const queryApplicationsSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z
    .enum([
      'all',
      'PENDING_TRIAGE',
      'SUBMITTED',
      'UNDER_REVIEW',
      'ELIGIBLE',
      'INELIGIBLE',
      'AWARDED',
      'REJECTED',
    ])
    .default('all'),
  scholarshipId: z.string().optional(),
  search: z.string().optional(),
});

export type DocumentUploadInput = z.infer<typeof documentUploadSchema>;
export type UserRegistrationInput = z.infer<typeof userRegistrationSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type DocumentQueryInput = z.infer<typeof documentQuerySchema>;
export type M1ToM2PayloadInput = z.infer<typeof m1ToM2PayloadSchema>;
export type M2ToM3PayloadInput = z.infer<typeof m2ToM3PayloadSchema>;
export type M3ToM4PayloadInput = z.infer<typeof m3ToM4PayloadSchema>;
export type M4ToM5PayloadInput = z.infer<typeof m4ToM5PayloadSchema>;
export type ClassificationOverrideInput = z.infer<typeof classificationOverrideSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;
export type ExtractedFieldInput = z.infer<typeof extractedFieldSchema>;
export type ExtractionResultInput = z.infer<typeof extractionResultSchema>;
export type FieldCorrectionSchemaInput = z.infer<typeof fieldCorrectionSchema>;
export type ReviewDecisionSchemaInput = z.infer<typeof reviewDecisionSchema>;
export type ReviewQueueQueryInput = z.infer<typeof reviewQueueQuerySchema>;
export type RecalculateAcademicInput = z.infer<typeof recalculateAcademicSchema>;
export type AcademicCalculationQueryInput = z.infer<typeof academicCalculationQuerySchema>;
export type TriggerVerificationInput = z.infer<typeof triggerVerificationSchema>;
export type ManualVerificationFallbackInput = z.infer<typeof manualVerificationFallbackSchema>;
export type ScholarshipCriterionInput = z.infer<typeof scholarshipCriterionSchema>;
export type CreateScholarshipInput = z.input<typeof createScholarshipSchema>;
export type UpdateScholarshipInput = z.infer<typeof updateScholarshipSchema>;
export type SubmitApplicationInput = z.infer<typeof submitApplicationSchema>;
export type ApplicationDecisionInput = z.infer<typeof applicationDecisionSchema>;
export type HypotheticalEvaluationInput = z.input<typeof hypotheticalEvaluationSchema>;
export type QueryScholarshipsInput = z.input<typeof queryScholarshipsSchema>;
export type QueryApplicationsInput = z.input<typeof queryApplicationsSchema>;

// Module M9: Explainable Scholarship Recommendation Schemas
export const queryRecommendationsSchema = z.object({
  category: z.enum([
    'all',
    'STRONG_MATCH',
    'POTENTIAL_MATCH',
    'REQUIRES_DOCUMENT_REVIEW',
    'REQUIRES_VERIFICATION',
    'INCOMPLETE_DOCUMENTS',
    'ALREADY_APPLIED',
    'NOT_ELIGIBLE',
    'DEADLINE_CLOSED'
  ]).default('all'),
  sortBy: z.enum(['matchScore', 'grantAmount', 'deadline']).default('matchScore'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  limit: z.coerce.number().int().positive().max(50).default(20),
});

export const compareScholarshipsSchema = z.object({
  ids: z.string().min(1, 'Scholarship IDs are required (comma-separated, 2 to 4 IDs)'),
});

export const refreshRecommendationsSchema = z.object({
  force: z.boolean().optional().default(false),
});

export type QueryRecommendationsInput = z.input<typeof queryRecommendationsSchema>;
export type CompareScholarshipsInput = z.infer<typeof compareScholarshipsSchema>;
export type RefreshRecommendationsInput = z.infer<typeof refreshRecommendationsSchema>;

// Module M10: Application Timeline, Audit Trail & Reporting Schemas
export const queryTimelineSchema = z.object({
  studentId: z.string().optional(),
  applicationId: z.string().optional(),
  documentId: z.string().optional(),
  category: z.enum(['all', 'document', 'academic', 'verification', 'scholarship', 'system']).default('all'),
  limit: z.coerce.number().int().positive().max(100).default(50),
});

export const queryAuditSchema = z.object({
  action: z.string().optional(),
  actor: z.string().optional(),
  resourceType: z.enum(['all', 'document', 'user', 'system', 'scholarship', 'application', 'verification']).default('all'),
  resourceId: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(25),
});

export const exportAuditSchema = z.object({
  format: z.enum(['csv', 'json']).default('csv'),
  action: z.string().optional(),
  resourceType: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export const queryReportsSchema = z.object({
  timeframe: z.enum(['7d', '30d', '90d', 'all']).default('all'),
  scholarshipId: z.string().optional(),
});

export type QueryTimelineInput = z.input<typeof queryTimelineSchema>;
export type QueryAuditInput = z.input<typeof queryAuditSchema>;
export type ExportAuditInput = z.input<typeof exportAuditSchema>;
export type QueryReportsInput = z.input<typeof queryReportsSchema>;

// ============================================================================
// Institutional Staff Provisioning & Invitation Governance Schemas
// ============================================================================

export const staffRoleSchema = z.enum([
  UserRole.VERIFICATION_OFFICER,
  UserRole.SCHOLARSHIP_OFFICER,
  UserRole.ADMIN,
]);

export const inviteRoleSchema = z.enum([
  UserRole.VERIFICATION_OFFICER,
  UserRole.SCHOLARSHIP_OFFICER,
]);

export const createInvitationSchema = z.object({
  role: inviteRoleSchema,
  department: z.string().trim().min(2, 'Department is required').max(150),
  recipientName: z.string().trim().min(2).max(100).optional(),
  email: z
    .union([z.string().trim().email('Valid email address required').max(255), z.literal('')])
    .optional()
    .transform((v) => (v === '' ? undefined : v)),
  expiresInDays: z.coerce.number().int().min(1).max(90).optional().default(7),
  maxUses: z.coerce.number().int().min(1).max(25).optional().default(1),
  customCode: z.string().trim().min(6).max(40).optional(),
});

const optionalStrongPasswordSchema = z
  .union([z.string().min(10, 'Password must be at least 10 characters').max(128), z.literal('')])
  .optional()
  .transform((v) => (v === '' ? undefined : v));

export const adminCreateStaffSchema = z.object({
  firstName: z.string().trim().min(2, 'First name must be at least 2 characters').max(50),
  lastName: z.string().trim().min(2, 'Last name must be at least 2 characters').max(50),
  email: z.string().trim().email('Valid institutional email is required').max(255),
  role: staffRoleSchema,
  department: z.string().trim().min(2, 'Department or authority unit is required').max(150),
  institution: z.string().trim().max(200).optional(),
  password: optionalStrongPasswordSchema,
  autoGeneratePassword: z.boolean().optional().default(true),
  requirePasswordChange: z.boolean().optional().default(true),
  sendOnboardingEmail: z.boolean().optional().default(false),
});

export const queryStaffDirectorySchema = z.object({
  search: z.string().trim().max(100).optional(),
  role: z
    .enum([
      'all',
      UserRole.VERIFICATION_OFFICER,
      UserRole.SCHOLARSHIP_OFFICER,
      UserRole.ADMIN,
    ])
    .optional()
    .default('all'),
  status: z
    .enum(['all', 'active', 'suspended', 'pending_password'])
    .optional()
    .default('all'),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(25),
});

export const updateStaffStatusSchema = z.object({
  isActive: z.boolean(),
  reason: z.string().trim().max(300).optional(),
});

export const updateStaffRoleSchema = z.object({
  role: staffRoleSchema,
  department: z.string().trim().min(2).max(150).optional(),
});

export const resetStaffCredentialsSchema = z.object({
  requirePasswordChange: z.boolean().optional().default(true),
  customPassword: optionalStrongPasswordSchema,
  sendResetEmail: z.boolean().optional().default(false),
});

export type CreateInvitationInput = z.input<typeof createInvitationSchema>;
export type AdminCreateStaffInput = z.input<typeof adminCreateStaffSchema>;
export type QueryStaffDirectoryInput = z.input<typeof queryStaffDirectorySchema>;
export type UpdateStaffStatusInput = z.input<typeof updateStaffStatusSchema>;
export type UpdateStaffRoleInput = z.input<typeof updateStaffRoleSchema>;
export type ResetStaffCredentialsInput = z.input<typeof resetStaffCredentialsSchema>;
