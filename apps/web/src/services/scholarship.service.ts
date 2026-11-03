import { apiClient } from '../lib/api';
import type {
  ScholarshipItem,
  CreateScholarshipInput,
  UpdateScholarshipInput,
  QueryScholarshipsInput,
  HypotheticalEvaluationInput,
  EvaluationResultItem,
} from '@certischolar/shared';

export interface ScholarshipListResponse {
  scholarships: ScholarshipItem[];
  total: number;
  page: number;
  limit: number;
}

export const scholarshipService = {
  /**
   * Fetch paginated scholarship catalog with optional search and category filters.
   */
  async listScholarships(params?: QueryScholarshipsInput): Promise<ScholarshipListResponse> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.category) query.set('category', params.category);
    if (params?.search) query.set('search', params.search);
    if (params?.activeOnly !== undefined) query.set('activeOnly', String(params.activeOnly));

    const qs = query.toString();
    const endpoint = qs ? `/scholarships?${qs}` : '/scholarships';
    const res = await apiClient.get<any>(endpoint);
    const data = res?.data ?? res;
    return data as ScholarshipListResponse;
  },

  /**
   * Fetch single scholarship definition by ID or Code.
   */
  async getScholarshipById(idOrCode: string): Promise<ScholarshipItem> {
    const res = await apiClient.get<any>(`/scholarships/${idOrCode}`);
    const data = res?.data ?? res;
    return data as ScholarshipItem;
  },

  /**
   * Create a new scholarship definition (Admin only).
   */
  async createScholarship(input: CreateScholarshipInput): Promise<ScholarshipItem> {
    const res = await apiClient.post<any>('/scholarships', input);
    const data = res?.data ?? res;
    return data as ScholarshipItem;
  },

  /**
   * Update an existing scholarship definition (Admin only).
   */
  async updateScholarship(id: string, input: UpdateScholarshipInput): Promise<ScholarshipItem> {
    const res = await apiClient.put<any>(`/scholarships/${id}`, input);
    const data = res?.data ?? res;
    return data as ScholarshipItem;
  },

  /**
   * Toggle scholarship active status (Admin only).
   */
  async toggleActive(id: string): Promise<ScholarshipItem> {
    const res = await apiClient.patch<any>(`/scholarships/${id}/toggle-active`, {});
    const data = res?.data ?? res;
    return data as ScholarshipItem;
  },

  /**
   * Run hypothetical simulation in sandbox mode.
   */
  async evaluateHypothetical(
    scholarshipId: string,
    input: HypotheticalEvaluationInput
  ): Promise<EvaluationResultItem> {
    const res = await apiClient.post<any>(`/scholarships/${scholarshipId}/simulate`, input);
    const data = res?.data ?? res;
    return data as EvaluationResultItem;
  },
};
