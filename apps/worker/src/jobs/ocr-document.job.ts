export const READY_FOR_OCR_QUEUE = 'document.ready-for-ocr';
export const READY_FOR_CLASSIFICATION_QUEUE = 'document.ready-for-classification';

export interface OcrDocumentJobData {
  documentId: string;
  storageKey: string;
  requestedType: string;
  mimeType: string;
  checksum: string;
  originalFilename: string;
  uploadedBy: string;
  uploadedAt: string;
  correlationId?: string;
}

export interface OcrDocumentJobResult {
  success: boolean;
  documentId: string;
  ocrResultId?: string;
  status: string;
  pageCount?: number;
  skipped?: boolean;
  error?: string;
}

export const OCR_JOB_OPTIONS = {
  attempts: 3,
  backoff: {
    type: 'customExponential',
    delay: 2000, // Delays: 2000ms, 8000ms, 32000ms
  },
  removeOnComplete: true,
  removeOnFail: false,
};
