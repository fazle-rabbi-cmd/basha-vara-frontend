'use client';

import { useEffect, useState } from 'react';
import { DashboardSidebar } from './dashboard-sidebar';
import { DashboardHeader } from './dashboard-header';
import { MobileBottomNav } from './mobile-bottom-nav';
import { ProtectedRoute } from '@/features/auth/protected-route';
import { useAuth } from '@/features/auth/auth-context';
import { useNotifications } from '@/features/notifications/notification-service';
import { usePlatform } from '@/lib/platform/platform-context';
import { cn } from '@/lib/utils';
import type { UserRole } from '@/types';

const SIDEBAR_STORAGE_KEY = 'basha_vara_sidebar_collapsed';

interface DashboardLayoutProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
  pageTitle?: string;
}

export function DashboardLayout({ children, allowedRoles, pageTitle }: DashboardLayoutProps) {
  const { user, isAuthenticated } = useAuth();
  const { unreadCount, fetchUnreadCount } = useNotifications();
  const { isNative, isMobile } = usePlatform();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === 'true') {
        setIsSidebarCollapsed(true);
      }
    } catch {
      // Ignore storage access errors in restricted browsers
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;
    fetchUnreadCount();
    const interval = setInterval(() => {
      fetchUnreadCount();
    }, 30000);
    return () => clearInterval(interval);
  }, [isAuthenticated, user?.id, fetchUnreadCount]);

  const handleToggleCollapse = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  return (
    <ProtectedRoute allowedRoles={allowedRoles}>
      <div className="flex min-h-dvh bg-background text-foreground antialiased">
        <DashboardSidebar
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={handleToggleCollapse}
          isMobileOpen={isMobileSidebarOpen}
          onMobileClose={() => setIsMobileSidebarOpen(false)}
          unreadNotificationsCount={unreadCount}
        />

        <div
          className={cn(
            'flex min-w-0 flex-1 flex-col transition-[padding] duration-200 ease-out motion-reduce:transition-none',
            isSidebarCollapsed ? 'lg:pl-[4.5rem]' : 'lg:pl-64',
          )}
        >
          <DashboardHeader
            onMobileMenuOpen={() => setIsMobileSidebarOpen(true)}
            pageTitle={pageTitle}
          />

          <main
            className={cn(
              'min-w-0 flex-1 bg-muted/25',
              isMounted && isNative && isMobile && 'pb-20 md:pb-0',
            )}
          >
            <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
              {children}
            </div>
          </main>
        </div>

        {isMounted && isNative && (
          <div className="block md:hidden">
            <MobileBottomNav />
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
