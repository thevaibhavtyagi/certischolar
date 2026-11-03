import { apiClient } from '../lib/api';
import type {
  ReportingOverviewMetrics,
  ApplicationFunnelMetrics,
  DocumentProcessingMetrics,
  VerificationMetrics,
  OfficerWorkloadMetrics,
  ScholarshipCapacityMetrics,
} from '@certischolar/shared';

export const reportingService = {
  /**
   * Executive high-level KPI overview metrics.
   */
  async getOverview(): Promise<ReportingOverviewMetrics> {
    const res = await apiClient.get<any>('/reports/overview');
    return (res?.data ?? res) as ReportingOverviewMetrics;
  },

  /**
   * Application funnel stages and conversion distribution.
   */
  async getFunnel(): Promise<ApplicationFunnelMetrics> {
    const res = await apiClient.get<any>('/reports/funnel');
    return (res?.data ?? res) as ApplicationFunnelMetrics;
  },

  /**
   * Document processing intake, quarantine health, and category split.
   */
  async getDocumentMetrics(): Promise<DocumentProcessingMetrics> {
    const res = await apiClient.get<any>('/reports/documents');
    return (res?.data ?? res) as DocumentProcessingMetrics;
  },

  /**
   * External verification adapter distribution and confidence breakdown.
   */
  async getVerificationMetrics(): Promise<VerificationMetrics> {
    const res = await apiClient.get<any>('/reports/verifications');
    return (res?.data ?? res) as VerificationMetrics;
  },

  /**
   * Verification officer workload, review throughput, and corrections.
   */
  async getOfficerWorkload(): Promise<OfficerWorkloadMetrics> {
    const res = await apiClient.get<any>('/reports/officers');
    return (res?.data ?? res) as OfficerWorkloadMetrics;
  },

  /**
   * Scholarship capacity, committed budget, and remaining quotas.
   */
  async getScholarshipCapacity(): Promise<ScholarshipCapacityMetrics> {
    const res = await apiClient.get<any>('/reports/scholarships');
    return (res?.data ?? res) as ScholarshipCapacityMetrics;
  },

  /**
   * Triggers download of official awarded recipient roster CSV.
   */
  async downloadAwardeeRoster(): Promise<void> {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1'}/reports/export-roster`,
      {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token') || ''}`,
        },
      }
    );

    if (!res.ok) {
      throw new Error(`Failed to download awardee roster: ${res.statusText}`);
    }

    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `certischolar_awarded_roster_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },
};
