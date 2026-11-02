import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  reviewService,
  type ReviewQueueParams,
  type ReviewQueueStatsResponse,
} from '../services/review.service.js';
import type {
  ReviewDossierResponse,
  ReviewDecisionInput,
  FieldCorrectionInput,
} from '@certischolar/shared';

export const REVIEW_QUERY_KEYS = {
  all: ['reviews'] as const,
  queue: (params?: ReviewQueueParams) => [...REVIEW_QUERY_KEYS.all, 'queue', params] as const,
  stats: () => [...REVIEW_QUERY_KEYS.all, 'stats'] as const,
  dossier: (documentId: string) => [...REVIEW_QUERY_KEYS.all, 'dossier', documentId] as const,
};

export function useReviewQueue(params?: ReviewQueueParams, enabled = true) {
  return useQuery({
    queryKey: REVIEW_QUERY_KEYS.queue(params),
    queryFn: () => reviewService.getReviewQueue(params),
    enabled,
    refetchInterval: 5000,
  });
}

export function useReviewQueueStats(enabled = true) {
  return useQuery<ReviewQueueStatsResponse>({
    queryKey: REVIEW_QUERY_KEYS.stats(),
    queryFn: () => reviewService.getReviewQueueStats(),
    enabled,
    refetchInterval: 5000,
  });
}

export function useReviewDossier(documentId: string, enabled = true) {
  return useQuery<ReviewDossierResponse>({
    queryKey: REVIEW_QUERY_KEYS.dossier(documentId),
    queryFn: () => reviewService.getReviewDossier(documentId),
    enabled: Boolean(documentId) && enabled,
  });
}

export function useCorrectField() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      documentId,
      input,
    }: {
      documentId: string;
      input: FieldCorrectionInput;
    }) => reviewService.correctField(documentId, input),
    onSuccess: (data, variables) => {
      toast.success('Field Corrected', {
        description: data.message || `Field "${variables.input.fieldName}" updated successfully.`,
      });
      queryClient.invalidateQueries({
        queryKey: REVIEW_QUERY_KEYS.dossier(variables.documentId),
      });
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({
        queryKey: ['extracted-fields', variables.documentId],
      });
    },
    onError: (err: any) => {
      toast.error('Field Correction Failed', {
        description: err?.message || 'Unable to save field correction.',
      });
    },
  });
}

export function useSubmitReviewDecision() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      documentId,
      input,
    }: {
      documentId: string;
      input: ReviewDecisionInput;
    }) => reviewService.submitReviewDecision(documentId, input),
    onSuccess: (data, variables) => {
      const decisionLabels: Record<string, string> = {
        approved: 'Document Approved',
        rejected: 'Document Rejected',
        returned_for_correction: 'Document Returned for Correction',
      };
      toast.success(decisionLabels[variables.input.decision] || 'Decision Recorded', {
        description: data.message || `Status updated to ${data.documentStatus}`,
      });
      queryClient.invalidateQueries({ queryKey: REVIEW_QUERY_KEYS.all });
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({
        queryKey: REVIEW_QUERY_KEYS.dossier(variables.documentId),
      });
    },
    onError: (err: any) => {
      toast.error('Review Decision Failed', {
        description: err?.message || 'Unable to record review decision.',
      });
    },
  });
}

export function useResubmitDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      documentId,
      file,
      onProgress,
    }: {
      documentId: string;
      file: File;
      onProgress?: (progress: number) => void;
    }) => reviewService.resubmitDocument(documentId, file, onProgress),
    onSuccess: (data) => {
      toast.success('Replacement Document Uploaded', {
        description: data.message || 'Intake scan initiated.',
      });
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: REVIEW_QUERY_KEYS.all });
    },
    onError: (err: any) => {
      toast.error('Resubmission Failed', {
        description: err?.message || 'Unable to upload replacement document.',
      });
    },
  });
}
