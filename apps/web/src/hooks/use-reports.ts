import { useState, useEffect, useCallback } from 'react';
import type {
  ReportingOverviewMetrics,
  ApplicationFunnelMetrics,
  DocumentProcessingMetrics,
  VerificationMetrics,
  OfficerWorkloadMetrics,
  ScholarshipCapacityMetrics,
} from '@certischolar/shared';
import { reportingService } from '../services/reporting.service';

export function useReports() {
  const [overview, setOverview] = useState<ReportingOverviewMetrics | null>(null);
  const [funnel, setFunnel] = useState<ApplicationFunnelMetrics | null>(null);
  const [documents, setDocuments] = useState<DocumentProcessingMetrics | null>(null);
  const [verifications, setVerifications] = useState<VerificationMetrics | null>(null);
  const [workload, setWorkload] = useState<OfficerWorkloadMetrics | null>(null);
  const [capacity, setCapacity] = useState<ScholarshipCapacityMetrics | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isExportingRoster, setIsExportingRoster] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAllReports = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [
        overviewData,
        funnelData,
        documentsData,
        verificationsData,
        workloadData,
        capacityData,
      ] = await Promise.all([
        reportingService.getOverview(),
        reportingService.getFunnel(),
        reportingService.getDocumentMetrics(),
        reportingService.getVerificationMetrics(),
        reportingService.getOfficerWorkload(),
        reportingService.getScholarshipCapacity(),
      ]);

      setOverview(overviewData);
      setFunnel(funnelData);
      setDocuments(documentsData);
      setVerifications(verificationsData);
      setWorkload(workloadData);
      setCapacity(capacityData);
    } catch (err: any) {
      setError(err?.message || 'Failed to load operational reporting metrics');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllReports();
  }, [fetchAllReports]);

  const handleExportAwardeeRoster = async () => {
    setIsExportingRoster(true);
    try {
      await reportingService.downloadAwardeeRoster();
    } catch (err: any) {
      setError(err?.message || 'Failed to export awardee roster');
      throw err;
    } finally {
      setIsExportingRoster(false);
    }
  };

  return {
    overview,
    funnel,
    documents,
    verifications,
    workload,
    capacity,
    isLoading,
    isExportingRoster,
    error,
    handleExportAwardeeRoster,
    refetch: fetchAllReports,
  };
}
