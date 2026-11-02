import { DocumentCategory } from '@certischolar/shared';

export const READY_FOR_EXTRACTION_QUEUE = 'document.ready-for-extraction';
export const READY_FOR_REVIEW_QUEUE = 'document.ready-for-review';

export interface ExtractDocumentJobData {
  version: string;
  documentId: string;
  ocrResultId: string;
  classificationResultId?: string;
  detectedCategory: DocumentCategory;
  detectedSubcategory?: string;
  extractionProfileId: string;
  confidence: number;
  storageKey: string;
  mimeType: string;
  classifiedAt: string;
  correlationId?: string;
}

export interface ExtractDocumentJobResult {
  success: boolean;
  documentId: string;
  extractionResultId?: string;
  detectedCategory: DocumentCategory;
  overallConfidence?: number;
  requiresReview?: boolean;
  reviewReason?: string;
  fieldsCount?: number;
  status: string;
  skipped?: boolean;
  error?: string;
}

export const EXTRACTION_JOB_OPTIONS = {
  attempts: 3,
  backoff: {
    type: 'customExponential',
    delay: 2000, // Delays: 2000ms, 8000ms, 32000ms
  },
  removeOnComplete: true,
  removeOnFail: false,
};
