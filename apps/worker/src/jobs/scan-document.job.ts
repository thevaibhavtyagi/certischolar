export const SCAN_DOCUMENT_QUEUE = 'document-scan';
export const READY_FOR_OCR_QUEUE = 'document.ready-for-ocr';

export interface ScanDocumentJobData {
  documentId: string;
  quarantineKey: string;
  filename: string;
  correlationId: string;
}

export interface ScanDocumentJobResult {
  success: boolean;
  documentId: string;
  status: string;
  virusName?: string;
  storageKey?: string;
  skipped?: boolean;
}

export const SCAN_JOB_OPTIONS = {
  attempts: 3,
  backoff: {
    type: 'customExponential',
    delay: 1000, // Delays: 1000ms, 4000ms, 16000ms
  },
  removeOnComplete: 1000,
  removeOnFail: false,
};
