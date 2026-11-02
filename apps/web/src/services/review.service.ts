import { apiClient } from '../lib/api.js';
import type {
  ReviewDossierResponse,
  ReviewQueueItem,
  ReviewDecisionInput,
  FieldCorrectionInput,
} from '@certischolar/shared';

export interface ReviewQueueParams {
  page?: number;
  limit?: number;
  status?: 'review_pending' | 'review_in_progress' | 'returned_for_correction' | 'all';
  category?: string;
  search?: string;
  priority?: string;
}

export interface ReviewQueueStatsResponse {
  pendingCount: number;
  inProgressCount: number;
  returnedCount: number;
  mathDiscrepanciesCount: number;
  typeMismatchCount: number;
  reviewedCount: number;
  totalReviewable: number;
}

export const reviewService = {
  /**
   * Retrieves pending review documents with priority tags and pagination
   */
  async getReviewQueue(params?: ReviewQueueParams): Promise<{
    items: ReviewQueueItem[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const query = new URLSearchParams();
    if (params?.page) query.append('page', params.page.toString());
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.status) query.append('status', params.status);
    if (params?.category) query.append('category', params.category);
    if (params?.search) query.append('search', params.search);
    if (params?.priority) query.append('priority', params.priority);

    const queryString = query.toString();
    const endpoint = queryString ? `/reviews/queue?${queryString}` : '/reviews/queue';

    const res = await apiClient.get<any>(endpoint);
    const data = res?.data ?? res;
    const items: ReviewQueueItem[] = Array.isArray(data)
      ? data
      : Array.isArray(data?.items)
      ? data.items
      : [];

    const pagination = res?.pagination || res?.meta || {
      page: params?.page || 1,
      limit: params?.limit || 20,
      total: items.length,
      totalPages: Math.ceil(items.length / (params?.limit || 20)) || 1,
    };

    return { items, pagination };
  },

  /**
   * Retrieves review queue telemetry counts
   */
  async getReviewQueueStats(): Promise<ReviewQueueStatsResponse> {
    const res = await apiClient.get<any>('/reviews/queue/stats');
    const data = res?.data ?? res;
    return data as ReviewQueueStatsResponse;
  },

  /**
   * Retrieves complete review dossier (Doc, OCR, Classification, Extraction, Review history)
   */
  async getReviewDossier(documentId: string): Promise<ReviewDossierResponse> {
    const res = await apiClient.get<any>(`/reviews/${documentId}`);
    const data = res?.data ?? res;
    if (!data || !data.document) {
      throw new Error(res?.error?.message || 'Failed to retrieve review dossier');
    }
    return data as ReviewDossierResponse;
  },

  /**
   * Submits an inline correction on an extracted field with mandatory justification
   */
  async correctField(
    documentId: string,
    input: FieldCorrectionInput
  ): Promise<{ success: boolean; message: string; field: any; correction: any }> {
    const res = await apiClient.post<any>(`/reviews/${documentId}/correct-field`, input);
    const data = res?.data ?? res;
    return data;
  },

  /**
   * Submits final review decision (approve, reject, return_for_correction)
   */
  async submitReviewDecision(
    documentId: string,
    input: ReviewDecisionInput
  ): Promise<{ success: boolean; decision: string; documentStatus: string; message: string }> {
    const res = await apiClient.post<any>(`/reviews/${documentId}/decision`, input);
    const data = res?.data ?? res;
    return data;
  },

  /**
   * Student uploads replacement document for returned intake
   */
  async resubmitDocument(
    documentId: string,
    file: File,
    onProgress?: (progress: number) => void
  ): Promise<{ success: boolean; documentId: string; status: string; message: string }> {
    const formData = new FormData();
    formData.append('document', file);

    const res = await apiClient.upload<any>(`/reviews/${documentId}/resubmit`, formData, onProgress);
    const data = res?.data ?? res;
    return data;
  },
};
