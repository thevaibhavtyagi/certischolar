import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ocrService } from '../services/ocr.service.js';
import type { OcrResponse, OcrRetryResponse } from '@certischolar/shared';

export function useOcrResult(documentId: string, enabled = true) {
  return useQuery<OcrResponse, Error>({
    queryKey: ['document-ocr', documentId],
    queryFn: () => ocrService.getOcrResult(documentId),
    enabled: Boolean(documentId) && enabled,
    staleTime: 5000,
    refetchInterval: (query) => {
      if (query.state.data && query.state.data.full_text) return false;
      return 2000;
    },
    retry: 2,
  });
}

export function useRetryOcr() {
  const queryClient = useQueryClient();

  return useMutation<OcrRetryResponse, Error, string>({
    mutationFn: (documentId: string) => ocrService.retryOcr(documentId),
    onSuccess: (_data, documentId) => {
      toast.success('OCR Processing Re-queued', {
        description: 'Document has been scheduled for OCR text extraction.',
      });
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: ['document-status', documentId] });
      queryClient.invalidateQueries({ queryKey: ['document-ocr', documentId] });
      queryClient.invalidateQueries({ queryKey: ['document-extracted-fields', documentId] });
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
    },
    onError: (error) => {
      toast.error('OCR Retry Failed', {
        description: error.message || 'Unable to re-queue OCR processing.',
      });
    },
  });
}
