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
      if (query.state.data && query.state.data.fields && query.state.data.fields.length > 0) return false;
      return 2000;
    },
    retry: 2,
  });
}
