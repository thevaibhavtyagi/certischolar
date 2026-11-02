import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  verificationService,
  type DocumentVerificationStatusResponse,
} from '../services/verification.service.js';
import type {
  VerificationRequestItem,
  VerificationAdapterInfo,
  TriggerVerificationInput,
  ManualVerificationFallbackInput,
} from '@certischolar/shared';

export const VERIFICATION_QUERY_KEYS = {
  all: ['verification'] as const,
  status: (documentId: string) => [...VERIFICATION_QUERY_KEYS.all, 'status', documentId] as const,
  history: (documentId: string) => [...VERIFICATION_QUERY_KEYS.all, 'history', documentId] as const,
  adapters: () => [...VERIFICATION_QUERY_KEYS.all, 'adapters'] as const,
};

export function useVerificationStatus(documentId: string, enabled = true) {
  return useQuery<DocumentVerificationStatusResponse>({
    queryKey: VERIFICATION_QUERY_KEYS.status(documentId),
    queryFn: () => verificationService.getVerificationStatus(documentId),
    enabled: Boolean(documentId) && enabled,
    staleTime: 15000,
  });
}

export function useVerificationHistory(documentId: string, enabled = true) {
  return useQuery<VerificationRequestItem[]>({
    queryKey: VERIFICATION_QUERY_KEYS.history(documentId),
    queryFn: () => verificationService.getVerificationHistory(documentId),
    enabled: Boolean(documentId) && enabled,
    staleTime: 30000,
  });
}

export function useVerificationAdapters(enabled = true) {
  return useQuery<VerificationAdapterInfo[]>({
    queryKey: VERIFICATION_QUERY_KEYS.adapters(),
    queryFn: () => verificationService.listAdapters(),
    enabled,
    staleTime: 60000,
  });
}

export function useTriggerVerification() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      documentId,
      input,
    }: {
      documentId: string;
      input?: TriggerVerificationInput;
    }) => verificationService.triggerVerification(documentId, input),
    onSuccess: (data, variables) => {
      if (data.result?.authenticityConfirmed) {
        toast.success('Authority Verification Completed', {
          description: data.isSimulatedProvider
            ? 'Verified with Simulated Authority (Dev/Test mode active).'
            : 'Authorised Issuing Authority confirmed authenticity.',
        });
      } else {
        toast.warning('Authority Verification Discrepancy', {
          description: data.result?.failureReason || 'Discrepancy detected with authority records.',
        });
      }
      queryClient.invalidateQueries({
        queryKey: VERIFICATION_QUERY_KEYS.status(variables.documentId),
      });
      queryClient.invalidateQueries({
        queryKey: VERIFICATION_QUERY_KEYS.history(variables.documentId),
      });
      queryClient.invalidateQueries({
        queryKey: ['documents'],
      });
    },
    onError: (err: any) => {
      toast.error('Verification Dispatch Failed', {
        description: err?.message || 'Unable to communicate with verification adapter.',
      });
    },
  });
}

export function useManualFallback() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      documentId,
      input,
    }: {
      documentId: string;
      input: ManualVerificationFallbackInput;
    }) => verificationService.applyManualFallback(documentId, input),
    onSuccess: (_data, variables) => {
      toast.success('Officer Manual Attestation Applied', {
        description: 'Document status updated via manual verification fallback.',
      });
      queryClient.invalidateQueries({
        queryKey: VERIFICATION_QUERY_KEYS.status(variables.documentId),
      });
      queryClient.invalidateQueries({
        queryKey: VERIFICATION_QUERY_KEYS.history(variables.documentId),
      });
      queryClient.invalidateQueries({
        queryKey: ['documents'],
      });
    },
    onError: (err: any) => {
      toast.error('Manual Fallback Failed', {
        description: err?.message || 'Unable to apply manual verification fallback.',
      });
    },
  });
}
