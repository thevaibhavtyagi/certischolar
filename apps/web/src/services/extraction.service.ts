import { apiClient } from '../lib/api.js';
import type { ExtractedFieldsResponse } from '@certischolar/shared';

export const extractionService = {
  /**
   * Retrieves extracted fields, confidence scores, bounding box coordinates, and validation warnings
   */
  async getExtractedFields(documentId: string): Promise<ExtractedFieldsResponse> {
    const res = await apiClient.get<any>(
      `/documents/${documentId}/fields`
    );
    const data = res?.data ?? res;
    if (!data || typeof data !== 'object') {
      throw new Error(res?.error?.message || 'Failed to retrieve extracted fields');
    }
    return data as ExtractedFieldsResponse;
  },
};
