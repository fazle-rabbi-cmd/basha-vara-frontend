import { Notification } from '@/types';
import { apiClient } from '@/lib/api-client';

export const notificationService = {
  getNotifications: async (
    params?: boolean | { unreadOnly?: boolean; category?: string; page?: number; limit?: number; role?: string },
  ): Promise<Notification[]> => {
    const res = await apiClient.notifications.getNotifications(params);
    return Array.isArray(res) ? res : res?.data || [];
  },

  getNotificationsPaginated: async (
    params?: { unreadOnly?: boolean; category?: string; page?: number; limit?: number; role?: string },
    requestOptions?: { signal?: AbortSignal },
  ) => {
    return await apiClient.notifications.getNotifications(params, requestOptions);
  },

  getUnreadCount: async (role?: string): Promise<number> => {
    return await apiClient.notifications.getUnreadCount(role);
  },

  markAsRead: async (notificationId: string): Promise<void> => {
    await apiClient.notifications.markAsRead(notificationId);
  },

  markAllAsRead: async (): Promise<void> => {
    await apiClient.notifications.markAllAsRead();
  },

  deleteNotification: async (notificationId: string): Promise<void> => {
    await apiClient.notifications.deleteNotification(notificationId);
  },
};
