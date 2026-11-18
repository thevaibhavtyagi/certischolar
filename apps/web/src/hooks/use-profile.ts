'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authService } from '../services/auth.service';
import { useAuth } from './use-auth';
import type { UpdateProfileInput, ChangePasswordInput } from '../types';

export const PROFILE_QUERY_KEY = ['auth', 'profile'] as const;

export function useProfile() {
  return useQuery({
    queryKey: PROFILE_QUERY_KEY,
    queryFn: () => authService.getProfile(),
    staleTime: 30000,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const { refreshProfile, updateUser } = useAuth();

  return useMutation({
    mutationFn: (data: UpdateProfileInput) => authService.updateProfile(data),
    onSuccess: async (data) => {
      const updatedUser = data?.user || (data as any);
      if (updatedUser && updateUser) {
        updateUser(updatedUser);
      }
      await queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEY });
      await refreshProfile();
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (data: ChangePasswordInput) => authService.changePassword(data),
  });
}
