import { apiClient } from '../lib/api.js';
import type {
  ClassificationResponse,
  ClassificationOverrideResponse,
  DocumentCategory,
} from '@certischolar/shared';

export const classificationService = {
  /**
   * Retrieves document classification details, confidence, signals, and alternatives
   */
  async getClassificationResult(documentId: string): Promise<ClassificationResponse> {
    const res = await apiClient.get<any>(
      `/documents/${documentId}/classification`
    );
    const data = res?.data ?? res;
    if (!data || (!data.detectedCategory && !data.category)) {
      throw new Error(res?.error?.message || 'Failed to retrieve classification data');
    }
    return data as ClassificationResponse;
  },

  /**
   * Manually overrides a document category (Verification Officers & Admins only)
   */
  async overrideClassification(
    documentId: string,
    newCategory: DocumentCategory,
    reason: string
  ): Promise<ClassificationOverrideResponse> {
    const res = await apiClient.post<any>(
      `/documents/${documentId}/classification/override`,
      { newCategory, reason }
    );
    const data = res?.data ?? res;
    if (!data) {
      throw new Error(res?.error?.message || 'Failed to override classification');
    }
    return data as ClassificationOverrideResponse;
  },
};
