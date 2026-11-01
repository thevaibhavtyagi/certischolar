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
