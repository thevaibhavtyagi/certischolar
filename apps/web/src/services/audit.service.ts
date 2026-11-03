import { apiClient } from '../lib/api';
import type {
  AuditQueryResponse,
  QueryAuditInput,
  ExportAuditInput,
} from '@certischolar/shared';

export const auditService = {
  /**
   * Queries immutable audit trail entries with server-side filtering and pagination.
   */
  async queryAudit(params?: QueryAuditInput): Promise<AuditQueryResponse> {
    const query = new URLSearchParams();
    if (params?.action) query.set('action', params.action);
    if (params?.actor) query.set('actor', params.actor);
    if (params?.resourceType && params.resourceType !== 'all') {
      query.set('resourceType', params.resourceType);
    }
    if (params?.resourceId) query.set('resourceId', params.resourceId);
    if (params?.startDate) query.set('startDate', params.startDate);
    if (params?.endDate) query.set('endDate', params.endDate);
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));

    const qs = query.toString();
    const endpoint = `/audit${qs ? `?${qs}` : ''}`;
    const res = await apiClient.get<any>(endpoint);
    return (res?.data ?? res) as AuditQueryResponse;
  },

  /**
   * Initiates download for audit log compliance export (CSV or JSON).
   */
  async downloadExport(params: ExportAuditInput): Promise<void> {
    const query = new URLSearchParams();
    if (params.format) query.set('format', params.format);
    if (params.action) query.set('action', params.action);
    if (params.resourceType && params.resourceType !== 'all') {
      query.set('resourceType', params.resourceType);
    }
    if (params.startDate) query.set('startDate', params.startDate);
    if (params.endDate) query.set('endDate', params.endDate);

    const qs = query.toString();
    const endpoint = `/audit/export${qs ? `?${qs}` : ''}`;

    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1'}${endpoint}`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token') || ''}`,
      },
    });

    if (!res.ok) {
      throw new Error(`Failed to export audit log: ${res.statusText}`);
    }

    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = params.format === 'json' ? 'certischolar_audit_trail.json' : 'certischolar_audit_trail.csv';
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },
};
