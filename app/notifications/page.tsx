'use client';

import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { usePathname } from 'next/navigation';
import { Calendar, FileText, User, Bell, CheckCircle, Clock, Trash2, AlertCircle } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Pagination } from '@/components/ui/pagination';
import { notificationService } from '@/features/notifications/notification-service';
import { useAuth } from '@/features/auth/auth-context';
import { useNotifications } from '@/features/notifications/notification-context';
import { useRouter, useSearchParams } from 'next/navigation';
import { Notification } from '@/types';
import { useLatestRequest, usePaginationUrlSync } from '@/hooks/use-pagination';
import { mutationMatchesResource, subscribeToApiMutations } from '@/lib/app-mutation-events';
import { resolveActiveWorkspaceRole } from '@/lib/navigation-config';

type NotificationFilter = 'all' | 'unread' | 'visits' | 'applications' | 'properties';
const NOTIFICATION_PAGE_SIZES = [10, 20, 50] as const;

function NotificationsContent() {
  const { user } = useAuth();
  const pathname = usePathname();
  const { unreadCount: globalUnreadCount, markAsRead: contextMarkAsRead, markAllAsRead: contextMarkAllAsRead } = useNotifications();
  const router = useRouter();
  const searchParams = useSearchParams();
  const resultsTopRef = useRef<HTMLDivElement>(null);
  const { beginRequest } = useLatestRequest();
  const { page, limit, updateQueryParams } = usePaginationUrlSync({
    defaultPage: 1,
    defaultLimit: 20,
    allowedLimits: NOTIFICATION_PAGE_SIZES,
  });
  const activeRole = resolveActiveWorkspaceRole(pathname, user);

  const rawFilter = searchParams.get('filter');
  const filter: NotificationFilter =
    rawFilter === 'unread' || rawFilter === 'visits' || rawFilter === 'applications' || rawFilter === 'properties'
      ? rawFilter
      : 'all';

  const [localNotifications, setLocalNotifications] = useState<Notification[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    const req = beginRequest();
    setIsLoading(true);
    setFetchError(null);
    const role = activeRole ? activeRole.toUpperCase() : undefined;
    try {
      const [res, unread] = await Promise.all([
        notificationService.getNotificationsPaginated(
          {
            page,
            limit,
            unreadOnly: filter === 'unread' ? true : undefined,
            category: filter !== 'all' && filter !== 'unread' ? filter : undefined,
            role,
          },
          { signal: req.signal },
        ),
        notificationService.getUnreadCount(role).catch(() => null),
      ]);
      if (!req.isCurrent()) return;

      if (res.data.length === 0 && page > 1 && res.total > 0) {
        updateQueryParams({ page: Math.max(1, res.totalPages || page - 1) }, 'replace');
        return;
      }

      setLocalNotifications(res.data);
      setPagination({
        page: res.page,
        limit: res.limit,
        total: res.total,
        totalPages: res.totalPages,
      });
    } catch (err: any) {
      if (err?.name === 'AbortError' || !req.isCurrent()) return;
      setFetchError(err instanceof Error ? err.message : 'Failed to load notifications');
    } finally {
      if (req.isCurrent()) {
        setIsLoading(false);
      }
    }
  }, [beginRequest, page, limit, filter, updateQueryParams, activeRole]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => subscribeToApiMutations(({ endpoint }) => {
    if (mutationMatchesResource(endpoint, 'notifications')) void loadNotifications();
  }), [loadNotifications]);

  // Refetch notifications when workspace/role changes
  useEffect(() => {
    if (user?.id) {
      void loadNotifications();
    }
  }, [activeRole, user?.id, loadNotifications]);

  const filteredNotifications = localNotifications;

  const handleNotificationClick = (notification: Notification) => {
    if (!notification.isRead) {
      setLocalNotifications((prev) =>
        prev.map((n) => (n.id === notification.id ? { ...n, isRead: true } : n))
      );
      void contextMarkAsRead(notification.id).catch((error) => {
        console.error('Failed to mark notification as read:', error);
        setLocalNotifications((prev) =>
          prev.map((n) => (n.id === notification.id ? { ...n, isRead: false } : n))
        );
      });
    }

    const activeRole = resolveActiveWorkspaceRole('/notifications', user);

    // Navigate based on notification type - check applicationId first
    if (notification.data?.applicationId) {
      const path = activeRole === 'landlord'
        ? '/landlord/applications'
        : activeRole === 'tenant'
          ? '/tenant/applications'
          : '/notifications';
      router.push(path);
    } else if (notification.data?.visitId) {
      const path = activeRole === 'landlord'
        ? '/landlord/visits'
        : activeRole === 'tenant'
          ? '/tenant/visits'
          : '/notifications';
      router.push(path);
    } else if (notification.data?.propertyId) {
      router.push(`/property-detail?id=${notification.data.propertyId}`);
    }
  };

  const handleMarkAsRead = async (notificationId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    const previousNotifications = localNotifications;
    setLocalNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n))
    );
    try {
      await contextMarkAsRead(notificationId);
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
      setLocalNotifications(previousNotifications);
      return;
    }
    if (filter === 'unread') {
      await loadNotifications();
    }
  };

  const handleDelete = async (notificationId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    await notificationService.deleteNotification(notificationId);
    await loadNotifications();
  };

  const handleMarkAllAsRead = async () => {
    const previousNotifications = localNotifications;
    setLocalNotifications((prev) => prev.map((notification) => ({ ...notification, isRead: true })));
    try {
      await contextMarkAllAsRead();
      await loadNotifications();
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
      setLocalNotifications(previousNotifications);
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'visit_requested':
      case 'visit_accepted':
      case 'visit_declined':
      case 'visit_cancelled':
      case 'visit_completed':
        return <Calendar className="h-5 w-5 text-blue-500" />;
      case 'application_submitted':
      case 'application_under_review':
      case 'application_shortlisted':
      case 'application_rejected':
      case 'application_selected':
      case 'application_withdrawn':
        return <FileText className="h-5 w-5 text-green-500" />;
      case 'property_published':
      case 'property_rented':
      case 'property_paused':
        return <User className="h-5 w-5 text-purple-500" />;
      default:
        return <Bell className="h-5 w-5 text-gray-500" />;
    }
  };

  const getNotificationColor = (type: string) => {
    switch (type) {
      case 'visit_requested':
      case 'application_submitted':
        return 'bg-blue-50 border-blue-200';
      case 'visit_accepted':
      case 'application_shortlisted':
      case 'application_selected':
        return 'bg-green-50 border-green-200';
      case 'visit_declined':
      case 'application_rejected':
        return 'bg-red-50 border-red-200';
      case 'visit_cancelled':
      case 'application_withdrawn':
        return 'bg-yellow-50 border-yellow-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  const formatTime = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="mx-auto w-full max-w-4xl">
        <div className="mb-6 md:mb-8">
          <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-2">Notifications</h1>
          <p className="text-sm md:text-base text-muted-foreground">
            {globalUnreadCount > 0 ? `You have ${globalUnreadCount} unread notification${globalUnreadCount > 1 ? 's' : ''}` : 'All caught up!'}
          </p>
        </div>

        <div ref={resultsTopRef} className="mb-6">
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide md:flex-wrap md:overflow-visible md:pb-0">
            <Button
              variant={filter === 'all' ? 'default' : 'outline'}
              size="sm"
              onClick={() => updateQueryParams({ filter: undefined, page: 1 })}
              className="flex-shrink-0"
            >
              All
            </Button>
            <Button
              variant={filter === 'unread' ? 'default' : 'outline'}
              size="sm"
              onClick={() => updateQueryParams({ filter: 'unread', page: 1 })}
              className="flex-shrink-0"
            >
              Unread {globalUnreadCount > 0 && <Badge variant="error" className="ml-2">{globalUnreadCount}</Badge>}
            </Button>
            <Button
              variant={filter === 'visits' ? 'default' : 'outline'}
              size="sm"
              onClick={() => updateQueryParams({ filter: 'visits', page: 1 })}
              className="flex-shrink-0"
            >
              <Calendar className="h-4 w-4 mr-2" />
              Visits
            </Button>
            <Button
              variant={filter === 'applications' ? 'default' : 'outline'}
              size="sm"
              onClick={() => updateQueryParams({ filter: 'applications', page: 1 })}
              className="flex-shrink-0"
            >
              <FileText className="h-4 w-4 mr-2" />
              Applications
            </Button>
            <Button
              variant={filter === 'properties' ? 'default' : 'outline'}
              size="sm"
              onClick={() => updateQueryParams({ filter: 'properties', page: 1 })}
              className="flex-shrink-0"
            >
              <User className="h-4 w-4 mr-2" />
              Properties
            </Button>

            {globalUnreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleMarkAllAsRead}
                className="flex-shrink-0 md:ml-auto"
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                <span className="hidden md:inline">Mark all as read</span>
                <span className="md:hidden">All read</span>
              </Button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Clock className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : fetchError ? (
          <Card className="p-8 text-center border-destructive/30">
            <AlertCircle className="h-10 w-10 mx-auto mb-3 text-destructive" />
            <p className="font-medium text-foreground mb-3">{fetchError}</p>
            <Button variant="outline" size="sm" onClick={loadNotifications}>
              Try Again
            </Button>
          </Card>
        ) : filteredNotifications.length === 0 ? (
          <Card className="p-12 text-center">
            <Bell className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
            <h3 className="text-lg font-semibold mb-2">No notifications</h3>
            <p className="text-muted-foreground">
              {filter === 'unread' ? 'You have no unread notifications' : 'No notifications found'}
            </p>
          </Card>
        ) : (
          <>
          <div className="space-y-3">
            {filteredNotifications.map((notification) => (
              <Card
                key={notification.id}
                className={`p-4 cursor-pointer hover:shadow-md transition-shadow ${
                  !notification.isRead ? 'bg-blue-50/50 border-blue-200' : ''
                }`}
                onClick={() => handleNotificationClick(notification)}
              >
                <div className="flex items-start gap-3 md:gap-4">
                  <div className={`p-2 md:p-3 rounded-full ${getNotificationColor(notification.type)} flex-shrink-0`}>
                    {getNotificationIcon(notification.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 md:gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold text-foreground text-base md:text-sm">
                            {notification.title}
                          </h3>
                          {!notification.isRead && (
                            <Badge variant="error" className="text-xs flex-shrink-0">
                              New
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mb-2 line-clamp-2 md:line-clamp-none">
                          {notification.message}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Clock className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate">{formatTime(new Date(notification.createdAt))}</span>
                          <span className="hidden md:inline">•</span>
                          <span className="hidden md:inline truncate">{formatDate(new Date(notification.createdAt))}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => handleMarkAsRead(notification.id, e)}
                          title="Mark as read"
                          className="h-8 w-8 p-0 md:h-auto md:w-auto md:px-2"
                        >
                          <CheckCircle className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => handleDelete(notification.id, e)}
                          title="Delete"
                          className="h-8 w-8 p-0 md:h-auto md:w-auto md:px-2"
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
          <Pagination
            page={pagination.page || page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            limit={limit}
            onPageChange={(nextPage) => updateQueryParams({ page: nextPage })}
            onLimitChange={(nextLimit) => updateQueryParams({ limit: nextLimit, page: 1 })}
            pageSizeOptions={[...NOTIFICATION_PAGE_SIZES]}
            itemLabel="notifications"
            isLoading={isLoading}
            scrollTargetRef={resultsTopRef}
            ariaLabel="Notifications pagination"
          />
          </>
        )}
    </div>
  );
}

export default function NotificationsPage() {
  return (
    <DashboardLayout pageTitle="Notifications">
      <Suspense fallback={
        <div className="flex min-h-64 items-center justify-center">
          <Clock className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      }>
        <NotificationsContent />
      </Suspense>
    </DashboardLayout>
  );
}
