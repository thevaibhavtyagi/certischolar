import { apiClient } from '../lib/api';
import type {
  ScholarshipApplicationItem,
  SubmitApplicationInput,
  ApplicationDecisionInput,
  QueryApplicationsInput,
  EvaluationResultItem,
} from '@certischolar/shared';

export interface ApplicationListResponse {
  applications: ScholarshipApplicationItem[];
  total: number;
  page: number;
  limit: number;
}

export const applicationService = {
  /**
   * Submit formal scholarship application (Students only).
   */
  async submitApplication(input: SubmitApplicationInput): Promise<ScholarshipApplicationItem> {
    const res = await apiClient.post<any>('/applications', input);
    const data = res?.data ?? res;
    return data as ScholarshipApplicationItem;
  },

  /**
   * Pre-check student eligibility without submitting application.
   */
  async preCheckEligibility(scholarshipId: string, studentId?: string): Promise<EvaluationResultItem> {
    const res = await apiClient.post<any>('/applications/precheck', {
      scholarshipId,
      studentId,
    });
    const data = res?.data ?? res;
    return data as EvaluationResultItem;
  },

  /**
   * List applications (Student sees own; Officer/Admin sees queue).
   */
  async listApplications(params?: QueryApplicationsInput): Promise<ApplicationListResponse> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.status && params.status !== 'all') query.set('status', params.status);
    if (params?.scholarshipId) query.set('scholarshipId', params.scholarshipId);
    if (params?.search) query.set('search', params.search);

    const qs = query.toString();
    const endpoint = qs ? `/applications?${qs}` : '/applications';
    const res = await apiClient.get<any>(endpoint);
    const data = res?.data ?? res;
    return data as ApplicationListResponse;
  },

  /**
   * Get application details with criteria breakdown.
   */
  async getApplicationById(id: string): Promise<ScholarshipApplicationItem> {
    const res = await apiClient.get<any>(`/applications/${id}`);
    const data = res?.data ?? res;
    return data as ScholarshipApplicationItem;
  },

  /**
   * Re-evaluate application against updated document reviews or verifications.
   */
  async reEvaluateApplication(id: string): Promise<ScholarshipApplicationItem> {
    const res = await apiClient.post<any>(`/applications/${id}/re-evaluate`, {});
    const data = res?.data ?? res;
    return data as ScholarshipApplicationItem;
  },

  /**
   * Submit Scholarship Officer award/rejection decision.
   */
  async decideApplication(
    id: string,
    input: ApplicationDecisionInput
  ): Promise<ScholarshipApplicationItem> {
    const res = await apiClient.patch<any>(`/applications/${id}/decision`, input);
    const data = res?.data ?? res;
    return data as ScholarshipApplicationItem;
  },
};
