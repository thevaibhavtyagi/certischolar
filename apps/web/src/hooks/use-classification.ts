import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { classificationService } from '../services/classification.service.js';
import type {
  ClassificationResponse,
  ClassificationOverrideResponse,
  DocumentCategory,
} from '@certischolar/shared';

export function useClassification(documentId: string, enabled = true) {
  return useQuery<ClassificationResponse, Error>({
    queryKey: ['document-classification', documentId],
    queryFn: () => classificationService.getClassificationResult(documentId),
    enabled: Boolean(documentId) && enabled,
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function useOverrideClassification() {
  const queryClient = useQueryClient();

  return useMutation<
    ClassificationOverrideResponse,
    Error,
    { documentId: string; newCategory: DocumentCategory; reason: string }
  >({
    mutationFn: ({ documentId, newCategory, reason }) =>
      classificationService.overrideClassification(documentId, newCategory, reason),
    onSuccess: (data, variables) => {
      toast.success('Document Classification Overridden', {
        description: data.message || `Category updated to ${variables.newCategory}.`,
      });
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: ['document-status', variables.documentId] });
      queryClient.invalidateQueries({ queryKey: ['document-classification', variables.documentId] });
    },
    onError: (error) => {
      toast.error('Override Failed', {
        description: error.message || 'Unable to update document category.',
      });
    },
  });
}
