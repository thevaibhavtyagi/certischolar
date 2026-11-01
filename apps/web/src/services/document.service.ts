import { apiClient } from '../lib/api';
import type {
  DocumentItem,
  DocumentListParams,
  DocumentListResponse,
  DocumentStatusResponse,
  DocumentAccessResponse,
} from '../types';

export const documentService = {
  async upload(
    file: File,
    documentType: string,
    description?: string,
    onProgress?: (progress: number) => void
  ): Promise<DocumentItem> {
    const formData = new FormData();
    formData.append('document', file);
    formData.append('documentType', documentType);
    if (description) {
      formData.append('description', description);
    }

    const res = await apiClient.upload<any>('/documents/upload', formData, onProgress);
    // Unwrap backend response structure { document: DocumentItem, message: string }
    return (res?.document ?? res) as DocumentItem;
  },

  async list(params?: DocumentListParams): Promise<DocumentListResponse> {
    const query = new URLSearchParams();
    if (params?.page) query.append('page', params.page.toString());
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.status) query.append('status', params.status);
    if (params?.type) query.append('type', params.type);
    if (params?.sortBy) query.append('sortBy', params.sortBy);
    if (params?.sortOrder) query.append('sortOrder', params.sortOrder);
    if (params?.search) query.append('search', params.search);

    const queryString = query.toString();
    const endpoint = queryString ? `/documents?${queryString}` : '/documents';

    const res = await apiClient.get<any>(endpoint);

    // Standardize returned list structure across all possible response envelopes
    let rawDocs: any[] = [];
    if (Array.isArray(res)) {
      rawDocs = res;
    } else if (Array.isArray(res?.documents)) {
      rawDocs = res.documents;
    } else if (Array.isArray(res?.items)) {
      rawDocs = res.items;
    } else if (Array.isArray(res?.data)) {
      rawDocs = res.data;
    } else if (res && typeof res === 'object') {
      const keys = Object.keys(res).filter((k) => /^\d+$/.test(k));
      if (keys.length > 0) {
        rawDocs = keys.sort((a, b) => Number(a) - Number(b)).map((k) => res[k]);
      }
    }

    const documents: DocumentItem[] = rawDocs.map((doc: any) => ({
      ...doc,
      id: doc.id || doc._id || doc.publicId,
      publicId: doc.publicId || doc.id,
      originalFilename: doc.originalFilename || doc.filename || 'Document',
      documentType: doc.documentType || 'marksheet',
      fileSizeBytes: doc.fileSizeBytes || doc.fileSize || 0,
      status: doc.status || 'quarantined',
      createdAt: doc.createdAt || new Date().toISOString(),
      updatedAt: doc.updatedAt || new Date().toISOString(),
    }));

    const pagination = res?.pagination || res?.meta || {
      page: params?.page || 1,
      limit: params?.limit || 20,
      total: documents.length,
      totalPages: Math.ceil(documents.length / (params?.limit || 20)) || 1,
    };

    return {
      documents,
      pagination,
    };
  },

  async getById(id: string): Promise<DocumentItem> {
    const res = await apiClient.get<any>(`/documents/${id}`);
    return (res?.data ?? res) as DocumentItem;
  },

  async getStatus(id: string): Promise<DocumentStatusResponse> {
    const res = await apiClient.get<any>(`/documents/${id}/status`);
    return (res?.data ?? res) as DocumentStatusResponse;
  },

  async requestAccess(
    id: string,
    accessType: 'view' | 'download'
  ): Promise<DocumentAccessResponse> {
    const res = await apiClient.post<any>(`/documents/${id}/access`, {
      accessType,
    });
    return (res?.data ?? res) as DocumentAccessResponse;
  },

  async delete(id: string): Promise<{ success: boolean }> {
    const res = await apiClient.delete<any>(`/documents/${id}`);
    return (res?.data ?? res) as { success: boolean };
  },
};
