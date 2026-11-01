import { DocumentType } from '@certischolar/shared';

export const READY_FOR_CLASSIFICATION_QUEUE = 'document.ready-for-classification';
export const READY_FOR_EXTRACTION_QUEUE = 'document.ready-for-extraction';

export interface ClassifyDocumentJobData {
  version: string;
  documentId: string;
  ocrResultId: string;
  storageKey: string;
  requestedType: DocumentType;
  mimeType: string;
  pageCount: number;
  extractedAt: string;
  correlationId?: string;
}

export interface ClassifyDocumentJobResult {
  success: boolean;
  documentId: string;
  classificationResultId?: string;
  detectedCategory?: string;
  confidence?: number;
  status: string;
  requiresReview?: boolean;
  reviewReason?: string;
  skipped?: boolean;
  error?: string;
}

export const CLASSIFICATION_JOB_OPTIONS = {
  attempts: 3,
  backoff: {
    type: 'customExponential',
    delay: 2000, // Delays: 2000ms, 8000ms, 32000ms
  },
  removeOnComplete: true,
  removeOnFail: false,
};
