import { useState, useEffect, useCallback } from 'react';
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

  // Comparison selection state (up to 3 IDs)
  const [selectedForComparison, setSelectedForComparison] = useState<string[]>([]);
  const [comparisonMatrix, setComparisonMatrix] = useState<ScholarshipComparisonMatrix | null>(null);
  const [isComparing, setIsComparing] = useState(false);

  // Selected item for deep explainability drawer
  const [selectedExplainItem, setSelectedExplainItem] = useState<ScholarshipRecommendationItem | null>(null);

  const fetchRecommendations = useCallback(async (params?: QueryRecommendationsInput) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await recommendationService.getRecommendations(params || initialParams);
      setBatch(data.batch);
      setRecommendations(data.recommendations);
      setTotal(data.total);
    } catch (err: any) {
      setError(err?.message || 'Failed to load scholarship recommendations');
    } finally {
      setIsLoading(false);
    }
  }, [initialParams]);

  const refreshRecommendations = useCallback(async () => {
    setIsRefreshing(true);
    setError(null);
    try {
      await recommendationService.refreshRecommendations();
      await fetchRecommendations(initialParams);
    } catch (err: any) {
      setError(err?.message || 'Failed to refresh recommendations');
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchRecommendations, initialParams]);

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
