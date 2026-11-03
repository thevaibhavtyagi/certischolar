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

  const fetchTimeline = useCallback(
    async (params?: QueryTimelineInput) => {
      setIsLoading(true);
      setError(null);
      try {
        const mergedParams: QueryTimelineInput = {
          ...initialParams,
          ...params,
          category: (params?.category || activeCategory) as any,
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
    [initialParams, activeCategory]
  );

  useEffect(() => {
    fetchTimeline();
  }, [fetchTimeline]);

  const handleCategoryChange = (category: string) => {
    setActiveCategory(category);
    fetchTimeline({ category: category as any });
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
