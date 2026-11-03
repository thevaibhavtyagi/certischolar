import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type {
  RecommendationBatchItem,
  ScholarshipRecommendationItem,
  ScholarshipComparisonMatrix,
  QueryRecommendationsInput,
} from '@certischolar/shared';
import { recommendationService } from '../services/recommendation.service';

export function useRecommendations(initialParams?: QueryRecommendationsInput) {
  const [batch, setBatch] = useState<RecommendationBatchItem | null>(null);
  const [recommendations, setRecommendations] = useState<ScholarshipRecommendationItem[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);

  // Comparison selection state (up to 3 IDs)
  const [selectedForComparison, setSelectedForComparison] = useState<string[]>([]);
  const [comparisonMatrix, setComparisonMatrix] = useState<ScholarshipComparisonMatrix | null>(null);
  const [isComparing, setIsComparing] = useState(false);

  // Selected item for deep explainability drawer
  const [selectedExplainItem, setSelectedExplainItem] = useState<ScholarshipRecommendationItem | null>(null);

  // Extract primitive dependency values to prevent infinite React render loops
  const paramSortBy = initialParams?.sortBy;
  const paramSortOrder = initialParams?.sortOrder;
  const paramCategory = initialParams?.category;
  const paramLimit = initialParams?.limit;

  const memoizedParams = useMemo<QueryRecommendationsInput>(() => {
    return {
      sortBy: paramSortBy,
      sortOrder: paramSortOrder,
      category: paramCategory,
      limit: paramLimit,
    };
  }, [paramSortBy, paramSortOrder, paramCategory, paramLimit]);

  const fetchRecommendations = useCallback(
    async (overrideParams?: QueryRecommendationsInput) => {
      if (!hasLoadedRef.current) {
        setIsLoading(true);
      }
      setError(null);
      try {
        const queryParams: QueryRecommendationsInput = {
          ...memoizedParams,
          ...overrideParams,
        };
        const data = await recommendationService.getRecommendations(queryParams);
        setBatch(data.batch);
        setRecommendations(data.recommendations || []);
        setTotal(data.total || 0);
        hasLoadedRef.current = true;
      } catch (err: any) {
        setError(err?.message || 'Failed to load scholarship recommendations');
      } finally {
        setIsLoading(false);
      }
    },
    [memoizedParams]
  );

  const refreshRecommendations = useCallback(async () => {
    setIsRefreshing(true);
    setError(null);
    try {
      await recommendationService.refreshRecommendations();
      await fetchRecommendations();
    } catch (err: any) {
      setError(err?.message || 'Failed to refresh recommendations');
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchRecommendations]);

  const toggleComparisonSelection = useCallback((scholarshipId: string) => {
    setSelectedForComparison((prev) => {
      if (prev.includes(scholarshipId)) {
        return prev.filter((id) => id !== scholarshipId);
      }
      if (prev.length >= 3) {
        return prev; // Maximum 3
      }
      return [...prev, scholarshipId];
    });
  }, []);

  const clearComparisonSelection = useCallback(() => {
    setSelectedForComparison([]);
    setComparisonMatrix(null);
  }, []);

  const runComparison = useCallback(async () => {
    if (selectedForComparison.length < 2) return;
    setIsComparing(true);
    try {
      const matrix = await recommendationService.compareScholarships(selectedForComparison);
      setComparisonMatrix(matrix);
    } catch (err: any) {
      setError(err?.message || 'Failed to generate comparison matrix');
    } finally {
      setIsComparing(false);
    }
  }, [selectedForComparison]);

  useEffect(() => {
    void fetchRecommendations();
  }, [fetchRecommendations]);

  return {
    batch,
    recommendations,
    total,
    isLoading,
    isRefreshing,
    error,
    fetchRecommendations,
    refreshRecommendations,
    selectedForComparison,
    toggleComparisonSelection,
    clearComparisonSelection,
    comparisonMatrix,
    setComparisonMatrix,
    runComparison,
    isComparing,
    selectedExplainItem,
    setSelectedExplainItem,
  };
}
