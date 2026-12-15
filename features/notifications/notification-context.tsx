'use client';

import React, { createContext, useContext, ReactNode, useState, useEffect, useCallback, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { Notification } from '@/types';
import { notificationService } from './notification-service';
import { webSocketService } from '@/lib/websocket';
import { useAuth } from '@/features/auth/auth-context';
import { useWebSocket } from '@/hooks/use-websocket';
import { emitApiMutation } from '@/lib/app-mutation-events';
import { realtimeDebug } from '@/lib/realtime-debug';
import { clearCache } from '@/lib/api-client';
import { resolveActiveWorkspaceRole } from '@/lib/navigation-config';

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  isLoading: boolean;
  error: string | null;
  fetchNotifications: (unreadOnly?: boolean) => Promise<void>;
  fetchUnreadCount: () => Promise<void>;
  markAsRead: (notificationId: string, wasUnread?: boolean) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (notificationId: string) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

function getNotificationResource(notification: Notification): '/visits' | '/applications' | '/properties' | null {
  const notificationType = String(notification.type).toUpperCase();
  if (notification.data?.visitId || notificationType.startsWith('VISIT_')) return '/visits';
  if (notification.data?.applicationId || notificationType.startsWith('APPLICATION_')) return '/applications';
  if (notification.data?.propertyId || notificationType.startsWith('PROPERTY_')) return '/properties';
  return null;
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  useWebSocket();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const activeUserIdRef = useRef<string | null>(null);
  const notificationIdsRef = useRef(new Set<string>());
  const activeRole = resolveActiveWorkspaceRole(pathname, user);

  const fetchNotifications = useCallback(async (unreadOnly = false) => {
    const requestUserId = user?.id;
    if (!requestUserId) {
      realtimeDebug('Notifications', 'sync skipped; no authenticated user', undefined, 'warn');
      return;
    }

    const role = activeRole ? activeRole.toUpperCase() : undefined;
    realtimeDebug('Notifications', 'sync started', { unreadOnly, role });
    setIsLoading(true);
    setError(null);
    try {
      const data = await notificationService.getNotifications({ unreadOnly, role });
      if (activeUserIdRef.current !== requestUserId) return;
      const recoveredNotifications = data.filter((notification) => !notificationIdsRef.current.has(notification.id));
      notificationIdsRef.current = new Set(data.map((notification) => notification.id));
      setNotifications(data);
      const recoveredResources = new Set(
        recoveredNotifications.map(getNotificationResource).filter((resource): resource is '/visits' | '/applications' | '/properties' => resource !== null),
      );
      for (const resource of recoveredResources) {
        emitApiMutation(resource, 'REALTIME', false);
      }
      if (recoveredNotifications.length > 0) {
        realtimeDebug('Notifications', 'sync recovered unseen notifications', {
          count: recoveredNotifications.length,
          resources: Array.from(recoveredResources),
        });
      }
      const count = await notificationService.getUnreadCount(role);
      if (activeUserIdRef.current !== requestUserId) return;
      setUnreadCount(count);
      realtimeDebug('Notifications', 'sync completed', {
        fetched: data.length,
        unreadCount: count,
        role,
      });
    } catch (err) {
      if (activeUserIdRef.current === requestUserId) {
        setError(err instanceof Error ? err.message : 'Failed to fetch notifications');
        realtimeDebug('Notifications', 'sync failed', {
          message: err instanceof Error ? err.message : 'Unknown error',
        }, 'error');
      }
    } finally {
      if (activeUserIdRef.current === requestUserId) setIsLoading(false);
    }
  }, [user?.id, activeRole]);

  const fetchUnreadCount = useCallback(async () => {
    const requestUserId = user?.id;
    if (!requestUserId) return;
    try {
      const role = activeRole ? activeRole.toUpperCase() : undefined;
      const count = await notificationService.getUnreadCount(role);
      if (activeUserIdRef.current === requestUserId && activeUserIdRef.current !== null) setUnreadCount(count);
    } catch (err) {
      console.error('Failed to fetch unread count:', err);
    }
  }, [user?.id, activeRole]);

  const markAsRead = useCallback(async (notificationId: string, wasUnread = true) => {
    const existing = notifications.find((notification) => notification.id === notificationId);
    const shouldDecrement = existing ? !existing.isRead : wasUnread;
    if (existing?.isRead) return;

    realtimeDebug('Notifications', 'mark-as-read started', { knownLocally: Boolean(existing) });
    setNotifications((previous) => previous.map((notification) =>
      notification.id === notificationId ? { ...notification, isRead: true } : notification
    ));
    if (shouldDecrement) setUnreadCount((previous) => Math.max(0, previous - 1));

    try {
      await notificationService.markAsRead(notificationId);
      realtimeDebug('Notifications', 'mark-as-read succeeded');
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
      setNotifications((previous) => previous.map((notification) =>
        notification.id === notificationId
          ? { ...notification, isRead: existing?.isRead ?? false }
          : notification
      ));
      if (shouldDecrement) setUnreadCount((previous) => previous + 1);
      realtimeDebug('Notifications', 'mark-as-read failed', {
        message: err instanceof Error ? err.message : 'Unknown error',
      }, 'error');
      throw err;
    }
  }, [notifications]);

  const markAllAsRead = useCallback(async () => {
    const unreadIds = new Set(notifications.filter((notification) => !notification.isRead).map((notification) => notification.id));
    if (unreadCount === 0) return;
    const previousUnreadCount = unreadCount;

    setNotifications((previous) => previous.map((notification) => ({ ...notification, isRead: true })));
    setUnreadCount(0);
    try {
      await notificationService.markAllAsRead();
    } catch (err) {
      console.error('Failed to mark all notifications as read:', err);
      setNotifications((previous) => previous.map((notification) =>
        unreadIds.has(notification.id) ? { ...notification, isRead: false } : notification
      ));
      setUnreadCount((previous) => Math.max(previous, previousUnreadCount));
      throw err;
    }
  }, [notifications, unreadCount]);

  const deleteNotification = useCallback(async (notificationId: string) => {
    const deleted = notifications.find((notification) => notification.id === notificationId);

    notificationIdsRef.current.delete(notificationId);
    setNotifications((previous) => previous.filter((notification) => notification.id !== notificationId));
    if (deleted && !deleted.isRead) setUnreadCount((previous) => Math.max(0, previous - 1));
    try {
      await notificationService.deleteNotification(notificationId);
    } catch (err) {
      console.error('Failed to delete notification:', err);
      if (deleted) {
        notificationIdsRef.current.add(notificationId);
        setNotifications((previous) => [deleted, ...previous.filter((notification) => notification.id !== notificationId)]);
        if (!deleted.isRead) setUnreadCount((previous) => previous + 1);
      }
      throw err;
    }
  }, [notifications]);

  useEffect(() => {
    activeUserIdRef.current = user?.id ?? null;
    if (!user?.id) {
      notificationIdsRef.current.clear();
      setNotifications([]);
      setUnreadCount(0);
      setError(null);
      setIsLoading(false);
      return;
    }

    void fetchNotifications();
  }, [user?.id, fetchNotifications]);

  // Refetch notifications when workspace/role changes
  useEffect(() => {
    if (user?.id) {
      realtimeDebug('Notifications', 'workspace changed; refetching', { role: activeRole });
      void fetchNotifications();
    }
  }, [activeRole, user?.id, fetchNotifications]);

  // WebSocket event listeners for real-time updates
  useEffect(() => {
    if (!user?.id) return;

    const handleNewNotification = (data: { notification: Notification; unreadCount: number }) => {
      const duplicate = notificationIdsRef.current.has(data.notification.id);
      notificationIdsRef.current.add(data.notification.id);
      realtimeDebug('Notifications', 'notification:new received', {
        type: data.notification.type,
        unreadCount: data.unreadCount,
        duplicate,
      });
      setNotifications((prev) => {
        const exists = prev.some((n) => n.id === data.notification.id);
        if (exists) return prev;
        return [data.notification, ...prev];
      });
      setUnreadCount(data.unreadCount);
      emitApiMutation('/notifications', 'REALTIME', false);

      const resource = getNotificationResource(data.notification);
      if (resource !== null) emitApiMutation(resource, 'REALTIME', false);
    };

    const handleNotificationRead = (data: { notificationId: string; unreadCount: number }) => {
      realtimeDebug('Notifications', 'notification:read received', { unreadCount: data.unreadCount });
      setNotifications((prev) =>
        prev.map((n) => (n.id === data.notificationId ? { ...n, isRead: true } : n))
      );
      setUnreadCount(data.unreadCount);
      emitApiMutation('/notifications', 'REALTIME', false);
    };

    const handleNotificationReadAll = (data: { unreadCount: number }) => {
      realtimeDebug('Notifications', 'notification:read-all received', { unreadCount: data.unreadCount });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(data.unreadCount);
      emitApiMutation('/notifications', 'REALTIME', false);
    };

    const handleDataChanged = (data: { endpoint: string; method: string }) => {
      const resource = data.endpoint.split('?')[0].split('/').slice(0, 4).join('/');
      realtimeDebug('Notifications', 'data:changed received', {
        resource,
        method: data.method,
      });
      clearCache();
      emitApiMutation(data.endpoint, 'REALTIME', false);
    };

    webSocketService.onNotificationNew(handleNewNotification);
    webSocketService.onNotificationRead(handleNotificationRead);
    webSocketService.onNotificationReadAll(handleNotificationReadAll);
    webSocketService.onDataChanged(handleDataChanged);
    const handleConnect = () => {
      realtimeDebug('Notifications', 'socket connected; syncing notifications');
      void fetchNotifications();
    };
    webSocketService.onConnect(handleConnect);

    return () => {
      webSocketService.offNotificationNew(handleNewNotification);
      webSocketService.offNotificationRead(handleNotificationRead);
      webSocketService.offNotificationReadAll(handleNotificationReadAll);
      webSocketService.offDataChanged(handleDataChanged);
      webSocketService.offConnect(handleConnect);
    };
  }, [user?.id, fetchNotifications]);

  // Tab visibility/focus resync
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && user?.id) {
        realtimeDebug('Notifications', 'tab visible; resyncing');
        void fetchNotifications();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [user?.id, fetchNotifications]);

  useEffect(() => {
    if (!user?.id) return;

    const intervalId = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      realtimeDebug('Notifications', 'fallback poll; checking for missed socket events');
      void fetchNotifications();
    }, 15_000);

    return () => window.clearInterval(intervalId);
  }, [user?.id, fetchNotifications]);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        isLoading,
        error,
        fetchNotifications,
        fetchUnreadCount,
        markAsRead,
        markAllAsRead,
        deleteNotification,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
}
