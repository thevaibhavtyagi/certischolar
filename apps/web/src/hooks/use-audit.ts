import { useState, useEffect, useCallback } from 'react';
import type {
  AuditEntryItem,
  QueryAuditInput,
  ExportAuditInput,
} from '@certischolar/shared';
import { auditService } from '../services/audit.service';

export function useAudit(initialParams?: QueryAuditInput) {
  const [entries, setEntries] = useState<AuditEntryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(initialParams?.page || 1);
  const [totalPages, setTotalPages] = useState(1);
  const [limit, setLimit] = useState(initialParams?.limit || 25);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filter state
  const [filterAction, setFilterAction] = useState<string>(initialParams?.action || '');
  const [filterResourceType, setFilterResourceType] = useState<string>(initialParams?.resourceType || 'all');
  const [filterResourceId, setFilterResourceId] = useState<string>(initialParams?.resourceId || '');
  const [selectedEntry, setSelectedEntry] = useState<AuditEntryItem | null>(null);

  const fetchAudit = useCallback(
    async (overrideParams?: Partial<QueryAuditInput>) => {
      setIsLoading(true);
      setError(null);
      try {
        const queryParams: QueryAuditInput = {
          action: filterAction || undefined,
          resourceType: (filterResourceType as any) || 'all',
          resourceId: filterResourceId || undefined,
          page: overrideParams?.page ?? page,
          limit,
          ...overrideParams,
        };

        const res = await auditService.queryAudit(queryParams);
        setEntries(res.entries || []);
        setTotal(res.total || 0);
        setTotalPages(res.totalPages || 1);
        if (overrideParams?.page) setPage(overrideParams.page);
      } catch (err: any) {
        setError(err?.message || 'Failed to query audit entries');
      } finally {
        setIsLoading(false);
      }
    },
    [filterAction, filterResourceType, filterResourceId, page, limit]
  );

  useEffect(() => {
    fetchAudit();
  }, [fetchAudit]);

  const handleExport = async (format: 'csv' | 'json'): Promise<boolean> => {
    setIsExporting(true);
    try {
      const exportParams: ExportAuditInput = {
        format,
        action: filterAction || undefined,
        resourceType: filterResourceType !== 'all' ? filterResourceType : undefined,
      };
      await auditService.downloadExport(exportParams);
      return true;
    } catch (err: any) {
      setError(err?.message || 'Failed to export audit log');
      return false;
    } finally {
      setIsExporting(false);
    }
  };

  const applyFilters = (action?: string, resourceType?: string, resourceId?: string) => {
    if (action !== undefined) setFilterAction(action);
    if (resourceType !== undefined) setFilterResourceType(resourceType);
    if (resourceId !== undefined) setFilterResourceId(resourceId);
    setPage(1);
  };

  const resetFilters = () => {
    setFilterAction('');
    setFilterResourceType('all');
    setFilterResourceId('');
    setPage(1);
  };

  return {
    entries,
    total,
    page,
    totalPages,
    limit,
    isLoading,
    isExporting,
    error,
    filterAction,
    filterResourceType,
    filterResourceId,
    selectedEntry,
    setSelectedEntry,
    setPage,
    setLimit,
    applyFilters,
    resetFilters,
    handleExport,
    refetch: fetchAudit,
  };
}
