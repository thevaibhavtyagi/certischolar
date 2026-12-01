import type { z } from 'zod';
import { ocrProcessResponseSchema } from '../../schemas/index.js';

export type RemoteOcrResponse = z.infer<typeof ocrProcessResponseSchema>;

export interface RemoteOcrRequestOptions {
  ocrServiceUrl: string;
  fileBuffer: Buffer;
  mimeType: string;
  filename: string;
  documentId: string;
  preferredProvider?: string;
  timeoutMs?: number;
  wakeTimeoutMs?: number;
}

/**
 * Dispatches a document buffer to the Python OCR microservice with:
 * - explicit `preferredProvider` (defaulting to `'rapidocr'`) so legacy host defaults do not silently downgrade PDFs
 * - automatic `/health` wake-up and 1 retry on transient cold-start 502/503/network errors
 */
export async function requestRemoteOcrWithRetry(
  options: RemoteOcrRequestOptions
): Promise<RemoteOcrResponse> {
  const baseUrl = options.ocrServiceUrl.replace(/\/+$/, '');
  const ocrUrl = `${baseUrl}/api/v1/ocr/process`;
  const healthUrl = `${baseUrl}/health`;
  const timeoutMs = options.timeoutMs ?? 120_000;
  const wakeTimeoutMs = options.wakeTimeoutMs ?? 35_000;
  const preferredProvider = options.preferredProvider ?? 'rapidocr';

  const buildFormData = () => {
    const fd = new FormData();
    const blob = new Blob([options.fileBuffer], {
      type: options.mimeType || 'application/octet-stream',
    });
    fd.append('file', blob, options.filename || 'document.pdf');
    fd.append('document_id', options.documentId);
    if (preferredProvider) {
      fd.append('provider', preferredProvider);
    }
    return fd;
  };

  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= 2; attempt++) {
    let response: Response;
    try {
      response = await fetch(ocrUrl, {
        method: 'POST',
        body: buildFormData(),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (networkErr) {
      lastError = networkErr instanceof Error ? networkErr : new Error(String(networkErr));
      if (attempt === 1) {
        await fetch(healthUrl, { signal: AbortSignal.timeout(wakeTimeoutMs) }).catch(() => {});
        continue;
      }
      throw lastError;
    }

    if (response.ok) {
      const rawJson = await response.json();
      return ocrProcessResponseSchema.parse(rawJson);
    }

    const bodyText = await response.text().catch(() => '');
    const httpErr = new Error(`Python OCR service returned HTTP ${response.status}: ${bodyText}`);
    lastError = httpErr;

    // Transient gateway/cold-start states on cloud hosts (502, 503, 504): wake & retry once
    if (attempt === 1 && (response.status === 502 || response.status === 503 || response.status === 504)) {
      await fetch(healthUrl, { signal: AbortSignal.timeout(wakeTimeoutMs) }).catch(() => {});
      continue;
    }

    throw httpErr;
  }

  throw lastError || new Error('Python OCR request failed');
}
