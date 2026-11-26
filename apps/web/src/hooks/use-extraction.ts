import { useQuery } from '@tanstack/react-query';
import { extractionService } from '../services/extraction.service.js';
import type { ExtractedFieldsResponse } from '@certischolar/shared';

export function useExtractedFields(documentId: string, enabled = true) {
  return useQuery<ExtractedFieldsResponse, Error>({
    queryKey: ['document-extracted-fields', documentId],
    queryFn: () => extractionService.getExtractedFields(documentId),
    enabled: Boolean(documentId) && enabled,
    staleTime: 5000,
    refetchInterval: (query) => {
      if (query.state.data) return false;
      if (query.state.status === 'error') {
        const msg = query.state.error?.message?.toLowerCase() || '';
        const isTransient =
          msg.includes('in progress') ||
          msg.includes('not yet reached') ||
          msg.includes('extraction_in_progress') ||
          msg.includes('extraction_not_started');
        return isTransient ? 2500 : false;
      }
      return 2500;
    },
    retry: (failureCount, error) => {
      const msg = error?.message?.toLowerCase() || '';
      if (
        msg.includes('not found') ||
        msg.includes('missing from storage') ||
        msg.includes('not available') ||
        msg.includes('forbidden')
      ) {
        return false;
      }
      return failureCount < 2;
    },
  });
}
