import { apiClient } from '../lib/api';
import type {
  User,
  AuthResponse,
  UpdateProfileInput,
  UpdateProfileResponse,
  ChangePasswordInput,
} from '../types';

export interface RegisterPayload {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role?: string;
  inviteCode?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export const authService = {
  async register(data: RegisterPayload): Promise<AuthResponse> {
    const res = await apiClient.post<AuthResponse>('/auth/register', data);
    if (res?.accessToken) {
      apiClient.setAccessToken(res.accessToken);
    }
    if (res?.refreshToken) {
      apiClient.setRefreshToken(res.refreshToken);
    }
    return res;
  },

  async login(data: LoginPayload): Promise<AuthResponse> {
    const res = await apiClient.post<AuthResponse>('/auth/login', data);
    if (res?.accessToken) {
      apiClient.setAccessToken(res.accessToken);
    }
    if (res?.refreshToken) {
      apiClient.setRefreshToken(res.refreshToken);
    }
    return res;
  },

  async refreshToken(refreshToken?: string): Promise<{ accessToken: string; refreshToken?: string }> {
    const tokenToUse = refreshToken || apiClient.getRefreshToken() || undefined;
    const res = await apiClient.post<{ accessToken: string; refreshToken?: string }>('/auth/refresh', {
      refreshToken: tokenToUse,
    });
    if (res?.accessToken) {
      apiClient.setAccessToken(res.accessToken);
    }
    if (res?.refreshToken) {
      apiClient.setRefreshToken(res.refreshToken);
    }
    return res;
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout');
    } finally {
      apiClient.setAccessToken(null);
      apiClient.setRefreshToken(null);
    }
  },

  async getProfile(): Promise<User> {
    const res = await apiClient.get<any>('/auth/me');
    if (res?.user) {
      return {
        ...res.user,
        dailyUpdatesRemaining: res.dailyUpdatesRemaining,
      };
    }
    return res;
  },

  async forgotPassword(email: string): Promise<{ message: string; resetToken?: string }> {
    return apiClient.post<{ message: string; resetToken?: string }>('/auth/forgot-password', {
      email,
    });
  },

  async verifyResetToken(token: string): Promise<{ valid: boolean }> {
    return apiClient.post<{ valid: boolean }>('/auth/verify-reset-token', {
      token,
    });
  },

  async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    return apiClient.post<{ message: string }>('/auth/reset-password', {
      token,
      newPassword,
    });
  },

  async verifyInvite(code: string): Promise<{
    valid: boolean;
    role?: string;
    department?: string;
    email?: string;
    recipientName?: string;
    createdByName?: string;
    expiresAt?: string;
    message?: string;
  }> {
    return apiClient.post<{
      valid: boolean;
      role?: string;
      department?: string;
      email?: string;
      recipientName?: string;
      createdByName?: string;
      expiresAt?: string;
      message?: string;
    }>('/auth/verify-invite', { code });
  },

  async listInvitations(): Promise<any[]> {
    return apiClient.get<any[]>('/auth/invitations');
  },

  async createInvitation(payload: {
    role: string;
    department: string;
    recipientName?: string;
    email?: string;
    expiresInDays?: number;
    maxUses?: number;
  }): Promise<any> {
    return apiClient.post<any>('/auth/invitations', payload);
  },

  async revokeInvitation(id: string): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>(`/auth/invitations/${id}`);
  },

  async updateProfile(data: UpdateProfileInput): Promise<UpdateProfileResponse> {
    const res = await apiClient.patch<UpdateProfileResponse>('/auth/profile', data);
    return res;
  },

  async changePassword(data: ChangePasswordInput): Promise<{ message: string }> {
    return apiClient.post<{ message: string }>('/auth/change-password', data);
  },
};
