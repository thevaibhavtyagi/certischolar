import { apiClient } from '../lib/api';
import type {
  RecommendationBatchItem,
  ScholarshipRecommendationItem,
  ScholarshipComparisonMatrix,
  QueryRecommendationsInput,
} from '@certischolar/shared';

export interface RecommendationsResponse {
  batch: RecommendationBatchItem;
  recommendations: ScholarshipRecommendationItem[];
  total: number;
}

export const recommendationService = {
  /**
   * Retrieves personalized scholarship recommendations for the authenticated student.
   */
  async getRecommendations(params?: QueryRecommendationsInput): Promise<RecommendationsResponse> {
    const query = new URLSearchParams();
    if (params?.category && params.category !== 'all') {
      query.set('category', params.category);
    }
    if (params?.sortBy) {
      query.set('sortBy', params.sortBy);
    }
    if (params?.sortOrder) {
      query.set('sortOrder', params.sortOrder);
    }
    if (params?.limit) {
      query.set('limit', String(params.limit));
    }

    const qs = query.toString();
    const endpoint = `/recommendations${qs ? `?${qs}` : ''}`;
    const res = await apiClient.get<any>(endpoint);
    return (res?.data ?? res) as RecommendationsResponse;
  },

  /**
   * Forces an on-demand re-generation of recommendations against latest upstream M1-M8 state.
   */
  async refreshRecommendations(): Promise<any> {
    const res = await apiClient.post<any>('/recommendations/refresh', {});
    return res?.data ?? res;
  },

  /**
   * Generates a side-by-side comparative feature matrix for selected scholarship IDs.
   */
  async compareScholarships(scholarshipIds: string[]): Promise<ScholarshipComparisonMatrix> {
    const idsParam = scholarshipIds.join(',');
    const res = await apiClient.get<any>(`/recommendations/compare?ids=${encodeURIComponent(idsParam)}`);
    return (res?.data ?? res) as ScholarshipComparisonMatrix;
  },

  /**
   * Fetches granular explainability details for a single scholarship recommendation.
   */
  async getScholarshipExplainability(scholarshipId: string): Promise<ScholarshipRecommendationItem> {
    const res = await apiClient.get<any>(`/recommendations/${encodeURIComponent(scholarshipId)}/explain`);
    return (res?.data ?? res) as ScholarshipRecommendationItem;
  },
};
