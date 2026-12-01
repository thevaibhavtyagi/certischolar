import type {
  AdminCreateStaffInput,
  ProvisionStaffResponse,
  ResetStaffCredentialsInput,
  ResetStaffCredentialsResponse,
  StaffListResponse,
  StaffMemberSummary,
  UpdateStaffRoleInput,
  UpdateStaffStatusInput,
} from '@certischolar/shared';
import { apiClient } from '../lib/api';

export interface StaffDirectoryQueryParams {
  search?: string;
  role?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export const staffService = {
  async listDirectory(params: StaffDirectoryQueryParams = {}): Promise<StaffListResponse> {
    const query = new URLSearchParams();
    if (params.search?.trim()) query.set('search', params.search.trim());
    if (params.role && params.role !== 'all') query.set('role', params.role);
    if (params.status && params.status !== 'all') query.set('status', params.status);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));

    const qs = query.toString();
    return apiClient.get<StaffListResponse>(`/admin/staff${qs ? `?${qs}` : ''}`);
  },

  async provisionStaff(payload: AdminCreateStaffInput): Promise<ProvisionStaffResponse> {
    return apiClient.post<ProvisionStaffResponse>('/admin/staff', payload);
  },

  async updateStatus(
    userId: string,
    payload: UpdateStaffStatusInput
  ): Promise<StaffMemberSummary> {
    return apiClient.patch<StaffMemberSummary>(`/admin/staff/${userId}/status`, payload);
  },

  async updateRole(
    userId: string,
    payload: UpdateStaffRoleInput
  ): Promise<StaffMemberSummary> {
    return apiClient.patch<StaffMemberSummary>(`/admin/staff/${userId}/role`, payload);
  },

  async resetCredentials(
    userId: string,
    payload: ResetStaffCredentialsInput = {}
  ): Promise<ResetStaffCredentialsResponse> {
    return apiClient.post<ResetStaffCredentialsResponse>(
      `/admin/staff/${userId}/reset-credentials`,
      payload
    );
  },
};
