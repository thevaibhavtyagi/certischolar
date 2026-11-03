import { apiClient } from '../lib/api';
import type {
  TimelineFeedResponse,
  TimelineEventItem,
  QueryTimelineInput,
} from '@certischolar/shared';

export const timelineService = {
  /**
   * Retrieves chronological unified timeline for the current student or specified entity.
   */
  async getTimeline(params?: QueryTimelineInput): Promise<TimelineFeedResponse> {
    const query = new URLSearchParams();
    if (params?.studentId) query.set('studentId', params.studentId);
    if (params?.applicationId) query.set('applicationId', params.applicationId);
    if (params?.documentId) query.set('documentId', params.documentId);
    if (params?.category && params.category !== 'all') query.set('category', params.category);
    if (params?.limit) query.set('limit', String(params.limit));

    const qs = query.toString();
    const endpoint = `/timeline${qs ? `?${qs}` : ''}`;
    const res = await apiClient.get<any>(endpoint);
    return (res?.data ?? res) as TimelineFeedResponse;
  },

  /**
   * Retrieves timeline specifically for a scholarship application.
   */
  async getApplicationTimeline(applicationId: string): Promise<{
    applicationId: string;
    events: TimelineEventItem[];
    total: number;
  }> {
    const res = await apiClient.get<any>(`/timeline/application/${applicationId}`);
    return (res?.data ?? res) as {
      applicationId: string;
      events: TimelineEventItem[];
      total: number;
    };
  },
};
