'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Languages, Menu, MessageSquare, Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/features/auth/auth-context';
import { useTheme } from '@/components/shared/theme-provider';
import { useLocale } from '@/components/shared/language-provider';
import { useChatWidget } from '@/components/features/messaging/chat-widget-context';
import { useTranslations } from '@/i18n';
import { getHeaderActionForRole, getNavLabel, resolveActiveWorkspaceRole } from '@/lib/navigation-config';
import { NotificationDropdown } from './notification-dropdown';
import { AppBreadcrumbs } from './app-breadcrumbs';
import { UserAccountMenu } from './user-account-menu';

interface DashboardHeaderProps {
  onMobileMenuOpen: () => void;
  pageTitle?: string;
}

export function DashboardHeader({ onMobileMenuOpen, pageTitle }: DashboardHeaderProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { locale, toggleLocale } = useLocale();
  const { openInbox, unreadCount: chatUnreadCount } = useChatWidget();
  const t = useTranslations();

  const activeRole = resolveActiveWorkspaceRole(pathname, user);
  const isLandlordPropertiesPage = pathname.replace(/\/+$/, '') === '/landlord/properties';
  const headerAction = isLandlordPropertiesPage ? null : getHeaderActionForRole(activeRole, pathname);
  const navLabels = t.common.nav as Record<string, string>;

  return (
    <header className="sticky top-0 z-30 w-full border-b border-border/80 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/75 pt-[env(safe-area-inset-top,0px)]">
      <div className="flex h-16 items-center justify-between gap-2 px-3 sm:px-4 lg:px-6">
        {/* Left: Drawer trigger + Breadcrumbs / Title */}
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onMobileMenuOpen}
            aria-label={t.common.nav.openMenu}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-background text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <AppBreadcrumbs pageTitle={pageTitle} />
        </div>

        {/* Right: Contextual CTA + Utility Controls + Account */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5" suppressHydrationWarning>
          {headerAction && (
            <Button
              variant="outline"
              size="sm"
              asChild
              className="hidden xl:inline-flex h-9 gap-1.5 rounded-lg border-border/80 px-3 text-xs font-medium"
            >
              <Link href={headerAction.href}>
                <headerAction.icon className="h-3.5 w-3.5 text-primary" />
                <span>{getNavLabel(headerAction, navLabels)}</span>
              </Link>
            </Button>
          )}

          <button
            type="button"
            onClick={openInbox}
            aria-label={t.common.nav.messages}
            title={t.common.nav.messages}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <MessageSquare className="h-[18px] w-[18px]" />
            {chatUnreadCount > 0 && (
              <Badge className="absolute -right-0.5 -top-0.5 h-4 min-w-[16px] px-1 text-[10px] leading-none bg-red-500 text-white hover:bg-red-600">
                {chatUnreadCount > 9 ? '9+' : chatUnreadCount}
              </Badge>
            )}
          </button>

          <NotificationDropdown />

          <button
            type="button"
            onClick={toggleLocale}
            aria-label="Toggle language"
            className="inline-flex h-9 items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <Languages className="h-4 w-4 shrink-0" />
            <span>{locale === 'en' ? 'EN' : 'বাং'}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="hidden h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 sm:inline-flex"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <UserAccountMenu showWorkspaceLink={false} showPreferencesInMenu />
        </div>
      </div>
    </header>
  );
}
