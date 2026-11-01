'use client';

import { useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { documentService } from '../services/document.service';
import { DOCUMENT_QUERY_KEYS } from './use-documents';
import type { DocumentItem } from '../types';

export interface UseUploadReturn {
  file: File | null;
  setFile: (file: File | null) => void;
  progress: number;
  isUploading: boolean;
  error: string | null;
  result: DocumentItem | null;
  upload: (documentType: string, description?: string) => Promise<DocumentItem | null>;
  reset: () => void;
}

export function useUpload(): UseUploadReturn {
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DocumentItem | null>(null);

  const queryClient = useQueryClient();

  const reset = useCallback(() => {
    setFile(null);
    setProgress(0);
    setIsUploading(false);
    setError(null);
    setResult(null);
  }, []);

  const upload = useCallback(
    async (documentType: string, description?: string): Promise<DocumentItem | null> => {
      if (!file) {
        setError('No file selected for upload');
        return null;
      }

      setIsUploading(true);
      setProgress(0);
      setError(null);
      setResult(null);

      try {
        const item = await documentService.upload(
          file,
          documentType,
          description,
          (pct: number) => {
            setProgress(pct);
          }
        );

        setResult(item);
        setProgress(100);
        queryClient.invalidateQueries({ queryKey: DOCUMENT_QUERY_KEYS.lists() });
        return item;
      } catch (err: any) {
        const message = err?.message || 'Failed to upload document. Please try again.';
        setError(message);
        return null;
      } finally {
        setIsUploading(false);
      }
    },
    [file, queryClient]
  );

  return {
    file,
    setFile,
    progress,
    isUploading,
    error,
    result,
    upload,
    reset,
  };
}
