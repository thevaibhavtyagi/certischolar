import { apiClient } from '../lib/api.js';
import type { OcrResponse, OcrRetryResponse } from '@certischolar/shared';

export const ocrService = {
  /**
   * Retrieves extracted OCR text, pages, and spatial tokens
   */
  async getOcrResult(documentId: string): Promise<OcrResponse> {
    try {
      const res = await apiClient.get<any>(`/documents/${documentId}/ocr`);
      const data = res?.data ?? res;
      if (!data || typeof data !== 'object') {
        throw new Error(res?.error?.message || 'OCR data is not yet available for this document');
      }
      return data as OcrResponse;
    } catch (err: any) {
      throw new Error(err?.message || 'Failed to retrieve OCR data');
    }
  },

  /**
   * Re-triggers OCR extraction for a failed or pending document
   */
  async retryOcr(documentId: string): Promise<OcrRetryResponse> {
    const res = await apiClient.post<any>(`/documents/${documentId}/ocr/retry`);
    const data = res?.data ?? res;
    if (!data) {
      throw new Error(res?.error?.message || 'Failed to trigger OCR retry');
    }
    return data as OcrRetryResponse;
  },
};
