import { apiClient } from '../lib/api';
import type {
  NotificationItem,
  NotificationListResponse,
} from '../types';

export interface GetNotificationsParams {
  unreadOnly?: boolean;
  page?: number;
  limit?: number;
}

export const notificationService = {
  async getNotifications(params?: GetNotificationsParams): Promise<NotificationListResponse> {
    const query = new URLSearchParams();
    if (params?.page) query.append('page', params.page.toString());
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.unreadOnly !== undefined) query.append('unreadOnly', String(params.unreadOnly));

    const qs = query.toString();
    const endpoint = qs ? `/notifications?${qs}` : '/notifications';
    const res = await apiClient.get<NotificationListResponse>(endpoint);
    return res;
  },

  async getUnreadCount(): Promise<number> {
    const res = await apiClient.get<{ count: number }>('/notifications/unread-count');
    return res.count ?? 0;
  },

  async markAsRead(notificationId: string): Promise<NotificationItem> {
    const res = await apiClient.patch<{ notification: NotificationItem }>(
      `/notifications/${notificationId}/read`
    );
    return res.notification;
  },

  async markAllAsRead(): Promise<number> {
    const res = await apiClient.post<{ markedCount: number }>('/notifications/read-all');
    return res.markedCount ?? 0;
  },
};
