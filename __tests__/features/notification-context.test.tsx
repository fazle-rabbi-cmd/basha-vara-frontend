import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationProvider, useNotifications } from '@/features/notifications/notification-context';
import type { Notification } from '@/types';

const { eventHandlers, mockNotificationService, mockUseWebSocket } = vi.hoisted(() => ({
  eventHandlers: {} as Record<string, unknown>,
  mockNotificationService: {
    getNotifications: vi.fn(),
    getUnreadCount: vi.fn(),
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
    deleteNotification: vi.fn(),
  },
  mockUseWebSocket: vi.fn(),
}));

vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));

vi.mock('@/features/notifications/notification-service', () => ({
  notificationService: mockNotificationService,
}));

vi.mock('@/hooks/use-websocket', () => ({
  useWebSocket: mockUseWebSocket,
}));

vi.mock('@/lib/websocket', () => ({
  webSocketService: {
    onNotificationNew: (handler: (data: unknown) => void) => { eventHandlers.new = handler; },
    offNotificationNew: vi.fn(),
    onNotificationRead: (handler: (data: unknown) => void) => { eventHandlers.read = handler; },
    offNotificationRead: vi.fn(),
    onNotificationReadAll: (handler: (data: unknown) => void) => { eventHandlers.readAll = handler; },
    offNotificationReadAll: vi.fn(),
    onDataChanged: (handler: (data: unknown) => void) => { eventHandlers.dataChanged = handler; },
    offDataChanged: vi.fn(),
    onConnect: (handler: (data: unknown) => void) => { eventHandlers.connect = handler; },
    offConnect: vi.fn(),
  },
}));

function NotificationState() {
  const { notifications, unreadCount, markAsRead } = useNotifications();
  const notification = notifications[0];

  return (
    <div>
      <output data-testid="unread-count">{unreadCount}</output>
      {notification && (
        <button type="button" onClick={() => void markAsRead(notification.id)}>
          {notification.isRead ? 'Read' : 'Unread'}
        </button>
      )}
    </div>
  );
}

describe('NotificationProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.keys(eventHandlers).forEach((key) => delete eventHandlers[key]);
    mockNotificationService.getNotifications.mockResolvedValue([]);
    mockNotificationService.getUnreadCount.mockResolvedValue(0);
    mockNotificationService.markAsRead.mockResolvedValue(undefined);
  });

  it('initializes realtime at the root and updates new/read notifications immediately', async () => {
    render(
      <NotificationProvider>
        <NotificationState />
      </NotificationProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('unread-count')).toHaveTextContent('0'));
    expect(mockUseWebSocket).toHaveBeenCalled();

    act(() => {
      (eventHandlers.new as (data: { notification: Notification; unreadCount: number }) => void)({
        notification: {
          id: 'notification-1',
          title: 'Visit requested',
          message: 'A tenant requested a visit',
          type: 'visit_requested',
          isRead: false,
          createdAt: new Date(),
          data: {},
        },
        unreadCount: 1,
      });
    });

    expect(screen.getByTestId('unread-count')).toHaveTextContent('1');
    expect(screen.getByRole('button', { name: 'Unread' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Unread' }));

    expect(screen.getByTestId('unread-count')).toHaveTextContent('0');
    expect(screen.getByRole('button', { name: 'Read' })).toBeInTheDocument();
    await waitFor(() => expect(mockNotificationService.markAsRead).toHaveBeenCalledWith('notification-1'));
  });

  it('revalidates visits when a sync recovers a notification missed by the socket', async () => {
    const visitNotification: Notification = {
      id: 'notification-visit-1',
      title: 'Visit requested',
      message: 'A tenant requested a visit',
      type: 'visit_requested',
      isRead: false,
      createdAt: new Date(),
      data: { visitId: 'visit-1', propertyId: 'property-1' },
    };
    mockNotificationService.getNotifications
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([visitNotification]);
    mockNotificationService.getUnreadCount
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(1);
    const mutationEvents: unknown[] = [];
    const handleMutation = (event: Event) => {
      mutationEvents.push((event as CustomEvent).detail);
    };
    window.addEventListener('app:api-mutation', handleMutation);

    render(
      <NotificationProvider>
        <NotificationState />
      </NotificationProvider>,
    );

    await waitFor(() => expect(mockNotificationService.getUnreadCount).toHaveBeenCalledTimes(1));
    act(() => {
      (eventHandlers.connect as (data: unknown) => void)({});
    });

    await waitFor(() => {
      expect(screen.getByTestId('unread-count')).toHaveTextContent('1');
      expect(mutationEvents).toContainEqual({ endpoint: '/visits', method: 'REALTIME' });
    });
    window.removeEventListener('app:api-mutation', handleMutation);
  });
});