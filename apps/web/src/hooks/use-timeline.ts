import { useState, useEffect, useCallback } from 'react';
import type {
  TimelineEventItem,
  TimelineFeedResponse,
  QueryTimelineInput,
} from '@certischolar/shared';
import { timelineService } from '../services/timeline.service';

export function useTimeline(initialParams?: QueryTimelineInput) {
  const [events, setEvents] = useState<TimelineEventItem[]>([]);
  const [total, setTotal] = useState(0);
  const [stagesSummary, setStagesSummary] = useState<TimelineFeedResponse['stagesSummary'] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Active filter category
  const [activeCategory, setActiveCategory] = useState<string>(initialParams?.category || 'all');

  // Stabilize primitive filter dependencies to prevent infinite re-render loops
  const paramStudentId = initialParams?.studentId;
  const paramApplicationId = initialParams?.applicationId;
  const paramDocumentId = initialParams?.documentId;
  const paramLimit = initialParams?.limit;

  const fetchTimeline = useCallback(
    async (params?: QueryTimelineInput) => {
      setIsLoading(true);
      setError(null);
      try {
        const targetCategory =
          params?.category ?? (activeCategory !== 'all' ? activeCategory : undefined);

        const mergedParams: QueryTimelineInput = {
          studentId: paramStudentId,
          applicationId: paramApplicationId,
          documentId: paramDocumentId,
          limit: paramLimit,
          ...params,
          category: targetCategory as any,
        };

        const data = await timelineService.getTimeline(mergedParams);
        setEvents(data.events || []);
        setTotal(data.total || 0);
        setStagesSummary(data.stagesSummary || null);
      } catch (err: any) {
        setError(err?.message || 'Failed to load timeline events');
      } finally {
        setIsLoading(false);
      }
    },
    [paramStudentId, paramApplicationId, paramDocumentId, paramLimit, activeCategory]
  );

  useEffect(() => {
    fetchTimeline();
  }, [fetchTimeline]);

  const handleCategoryChange = (category: string) => {
    setActiveCategory(category);
  };

  return {
    events,
    total,
    stagesSummary,
    isLoading,
    error,
    activeCategory,
    handleCategoryChange,
    refetch: fetchTimeline,
  };
}
