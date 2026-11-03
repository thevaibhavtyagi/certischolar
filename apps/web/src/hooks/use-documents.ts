import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { documentService } from '../services/document.service';
import { DocumentStatus, type DocumentListParams } from '../types';

export const DOCUMENT_QUERY_KEYS = {
  all: ['documents'] as const,
  lists: () => [...DOCUMENT_QUERY_KEYS.all, 'list'] as const,
  list: (params?: DocumentListParams) => [...DOCUMENT_QUERY_KEYS.lists(), params] as const,
  details: () => [...DOCUMENT_QUERY_KEYS.all, 'detail'] as const,
  detail: (id: string) => [...DOCUMENT_QUERY_KEYS.details(), id] as const,
  status: (id: string) => [...DOCUMENT_QUERY_KEYS.all, 'status', id] as const,
};

export function useDocuments(params?: DocumentListParams) {
  return useQuery({
    queryKey: DOCUMENT_QUERY_KEYS.list(params),
    queryFn: () => documentService.list(params),
    refetchInterval: 2500,
  });
}

export function useDocument(id: string) {
  return useQuery({
    queryKey: DOCUMENT_QUERY_KEYS.detail(id),
    queryFn: () => documentService.getById(id),
    enabled: Boolean(id),
  });
}

export function useDocumentStatus(id: string) {
  return useQuery({
    queryKey: DOCUMENT_QUERY_KEYS.status(id),
    queryFn: () => documentService.getStatus(id),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) return 2000;

      const nonTerminalStatuses: DocumentStatus[] = [
        DocumentStatus.UPLOADING,
        DocumentStatus.UPLOADED,
        DocumentStatus.SCANNING,
        DocumentStatus.QUARANTINED,
        DocumentStatus.SCAN_CLEAN,
        DocumentStatus.STORED,
        DocumentStatus.READY_FOR_OCR,
        DocumentStatus.OCR_PROCESSING,
        DocumentStatus.OCR_COMPLETE,
        DocumentStatus.CLASSIFYING,
        DocumentStatus.CLASSIFIED,
        DocumentStatus.EXTRACTING,
      ];

      return nonTerminalStatuses.includes(data.status) ? 2000 : false;
    },
  });
}

export function useUploadDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      file,
      documentType,
      description,
      onProgress,
    }: {
      file: File;
      documentType: string;
      description?: string;
      onProgress?: (progress: number) => void;
    }) => documentService.upload(file, documentType, description, onProgress),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: DOCUMENT_QUERY_KEYS.lists() });
    },
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => documentService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: DOCUMENT_QUERY_KEYS.lists() });
    },
  });
}

export function useDocumentAccess(id?: string) {
  return useMutation({
    mutationFn: ({
      documentId,
      accessType,
    }: {
      documentId: string;
      accessType: 'view' | 'download';
    }) => documentService.requestAccess(documentId || id || '', accessType),
  });
}
