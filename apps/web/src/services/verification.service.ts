import { apiClient } from '../lib/api.js';
import type {
  VerificationAdapterResult,
  VerificationRequestItem,
  VerificationDispatchResponse,
  VerificationAdapterInfo,
  TriggerVerificationInput,
  ManualVerificationFallbackInput,
  VerificationStatus,
} from '@certischolar/shared';

export interface DocumentVerificationStatusResponse {
  documentId: string;
  publicId: string;
  verificationStatus: VerificationStatus | 'UNVERIFIED';
  result?: VerificationAdapterResult;
}

export const verificationService = {
  /**
   * Retrieves list of registered external authority verification adapters
   */
  async listAdapters(): Promise<VerificationAdapterInfo[]> {
    const res = await apiClient.get<any>('/verification/adapters');
    const data = res?.data ?? res;
    if (!data || !Array.isArray(data)) {
      throw new Error(res?.error?.message || 'Failed to list verification adapters');
    }
    return data as VerificationAdapterInfo[];
  },

  /**
   * Triggers authoritative verification with an external repository or board
   */
  async triggerVerification(
    documentId: string,
    input?: TriggerVerificationInput
  ): Promise<VerificationDispatchResponse> {
    const res = await apiClient.post<any>(
      `/verification/documents/${documentId}/verify`,
      input || {}
    );
    const data = res?.data ?? res;
    if (!data || typeof data !== 'object') {
      throw new Error(res?.error?.message || 'Failed to trigger authority verification');
    }
    return data as VerificationDispatchResponse;
  },

  /**
   * Retrieves current external verification status and authoritative claims comparison
   */
  async getVerificationStatus(
    documentId: string
  ): Promise<DocumentVerificationStatusResponse> {
    const res = await apiClient.get<any>(`/verification/documents/${documentId}/status`);
    const data = res?.data ?? res;
    if (!data || typeof data !== 'object') {
      throw new Error(res?.error?.message || 'Failed to retrieve verification status');
    }
    return data as DocumentVerificationStatusResponse;
  },

  /**
   * Retrieves verification audit history for a document
   */
  async getVerificationHistory(
    documentId: string
  ): Promise<VerificationRequestItem[]> {
    const res = await apiClient.get<any>(`/verification/documents/${documentId}/history`);
    const data = res?.data ?? res;
    if (!data || !Array.isArray(data)) {
      throw new Error(res?.error?.message || 'Failed to retrieve verification history');
    }
    return data as VerificationRequestItem[];
  },

  /**
   * Applies officer manual fallback attestation when external gateway is offline
   */
  async applyManualFallback(
    documentId: string,
    input: ManualVerificationFallbackInput
  ): Promise<VerificationAdapterResult> {
    const res = await apiClient.post<any>(
      `/verification/documents/${documentId}/manual-fallback`,
      input
    );
    const data = res?.data ?? res;
    if (!data || typeof data !== 'object') {
      throw new Error(res?.error?.message || 'Failed to apply manual verification fallback');
    }
    return data as VerificationAdapterResult;
  },
};
