'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Sun,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/features/auth/auth-context';
import { useTheme } from '@/components/shared/theme-provider';
import { useLocale } from '@/components/shared/language-provider';
import { useTranslations } from '@/i18n';
import { useChatWidget } from '@/components/features/messaging/chat-widget-context';
import {
  PUBLIC_NAV_ITEMS,
  WORKSPACE_ROLE_LABELS,
  getAvailableWorkspaceRoles,
  getDashboardRouteForRole,
  getNavLabel,
  getNavSectionsForRole,
  isHrefActive,
  resolveActiveWorkspaceRole,
} from '@/lib/navigation-config';
import { cn } from '@/lib/utils';
import { NotificationDropdown } from './notification-dropdown';
import { MobileNavigationDrawer } from './mobile-navigation-drawer';
import { UserAccountMenu } from './user-account-menu';

export function PublicNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { locale, toggleLocale } = useLocale();
  const { openInbox, unreadCount: chatUnreadCount } = useChatWidget();
  const t = useTranslations();
  const navLabels = t.common.nav as Record<string, string>;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    setMobileMenuOpen(false);
    router.push('/login');
  };

  const activeRole = resolveActiveWorkspaceRole(pathname, user);
  const availableRoles = getAvailableWorkspaceRoles(user);
  const dashboardRoute = getDashboardRouteForRole(activeRole ?? user?.role ?? null);
  const workspaceSections = getNavSectionsForRole(activeRole);
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/80 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/75 pt-[env(safe-area-inset-top,0px)]">
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between gap-3">
          {/* Left: Mobile drawer trigger + Brand */}
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border/60 text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t.common.nav.openMenu}
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link
              href="/"
              className="group flex min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xl bg-primary/10 p-0.5 ring-1 ring-primary/20 transition-transform group-hover:scale-105 motion-reduce:transition-none">
                <Image src="/icons/icon-48.webp" alt="Basha Vara" width={36} height={36} className="h-full w-full rounded-[10px] object-cover" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-base font-bold tracking-tight text-foreground leading-none sm:text-lg">
                  Basha Vara
                </span>
                <span className="hidden text-[10px] font-semibold uppercase tracking-wider text-primary leading-tight sm:block">
                  Direct Rentals
                </span>
              </span>
            </Link>
          </div>

          {/* Center: Desktop Primary Navigation */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1" suppressHydrationWarning>
            {PUBLIC_NAV_ITEMS.map((link) => {
              const Icon = link.icon;
              const isActive = isHrefActive(link.href, pathname, '', link.exact);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors motion-reduce:transition-none',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                    isActive
                      ? 'bg-primary/10 text-primary font-semibold'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{getNavLabel(link, navLabels)}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right: Desktop & Tablet Utilities / Auth */}
          <div className="hidden lg:flex items-center gap-1.5" suppressHydrationWarning>
            <button
              type="button"
              onClick={toggleLocale}
              className="inline-flex h-9 items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              aria-label="Toggle language"
            >
              <Languages className="h-4 w-4" />
              <span>{locale === 'en' ? 'EN' : 'বাং'}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {isAuthenticated ? (
              <>
                <NotificationDropdown />
                <UserAccountMenu showWorkspaceLink />
              </>
            ) : (
              <div className="ml-1 flex items-center gap-2">
                <Button variant="ghost" size="sm" asChild className="h-9">
                  <Link href="/login">{t.common.nav.signIn}</Link>
                </Button>
                <Button size="sm" asChild className="h-9">
                  <Link href="/register">{t.common.nav.getStarted}</Link>
                </Button>
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1 lg:hidden">
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={openInbox}
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label={t.common.nav.messages}
                >
                  <MessageSquare className="h-[18px] w-[18px]" />
                  {chatUnreadCount > 0 && (
                    <Badge className="absolute -right-0.5 -top-0.5 h-4 min-w-[16px] px-1 text-[10px] leading-none bg-red-500 text-white hover:bg-red-600">
                      {chatUnreadCount > 9 ? '9+' : chatUnreadCount}
                    </Badge>
                  )}
                </button>
                <NotificationDropdown />
              </>
            ) : (
              <div className="flex items-center gap-1.5">
                <Button variant="ghost" size="sm" asChild className="h-9 px-2.5 text-xs">
                  <Link href="/login">{t.common.nav.signIn}</Link>
                </Button>
                <Button size="sm" asChild className="hidden h-9 px-3 text-xs sm:inline-flex">
                  <Link href="/register">{t.common.nav.getStarted}</Link>
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Mobile & Tablet Site Navigation Drawer */}
        <MobileNavigationDrawer
          isOpen={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          ariaLabel="Site navigation"
          header={(
            <Link href="/" className="flex items-center gap-2.5" onClick={() => setMobileMenuOpen(false)}>
              <Image src="/icons/icon-48.webp" alt="" width={32} height={32} className="rounded-lg" />
              <span className="text-sm font-bold tracking-tight">Basha Vara</span>
            </Link>
          )}
          footer={
            isAuthenticated ? (
              <div className="p-3 space-y-2">
                <div className="flex items-center gap-3 rounded-xl border border-border/70 bg-muted/30 p-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-xs font-semibold text-primary ring-1 ring-primary/20">
                    {user?.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={user.avatarUrl} alt={user.name || 'Account avatar'} className="h-full w-full object-cover" />
                    ) : user?.name?.trim() ? (
                      user.name.trim().charAt(0).toUpperCase()
                    ) : (
                      <LayoutDashboard className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground leading-tight">
                      {user?.name || 'Account'}
                    </p>
                    <p className="truncate text-[11px] font-medium text-muted-foreground leading-tight mt-0.5">
                      {activeRole ? WORKSPACE_ROLE_LABELS[activeRole] : 'User'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-border/80 px-3 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{t.common.nav.signOut}</span>
                </button>
              </div>
            ) : undefined
          }
        >
          <div className="px-3 py-4 space-y-5">
            {!isAuthenticated && (
              <nav aria-label="Marketplace">
                <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                  {t.common.nav.marketplace}
                </p>
                <ul className="space-y-1">
                  {PUBLIC_NAV_ITEMS.map((link) => {
                    const Icon = link.icon;
                    const isActive = isHrefActive(link.href, pathname, '', link.exact);
                    return (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          aria-current={isActive ? 'page' : undefined}
                          onClick={() => setMobileMenuOpen(false)}
                          className={cn(
                            'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                            isActive
                              ? 'bg-primary/10 font-semibold text-primary'
                              : 'text-foreground hover:bg-muted',
                          )}
                        >
                          <Icon className="h-[18px] w-[18px] shrink-0" />
                          <span>{getNavLabel(link, navLabels)}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            )}

            {isAuthenticated && workspaceSections.map((section) => {
              const sectionLabel = getNavLabel(section, navLabels);
              const isMarketplaceSection = section.id.includes('marketplace');
              return (
                <section key={section.id} className={!isMarketplaceSection ? 'border-t border-border/80 pt-4' : ''}>
                  <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                    {sectionLabel}
                  </p>
                  <ul className="space-y-1">
                    {isMarketplaceSection && (
                      <li>
                        <Link
                          href="/"
                          onClick={() => setMobileMenuOpen(false)}
                          className={cn(
                            'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                            pathname === '/'
                              ? 'bg-primary/10 font-semibold text-primary'
                              : 'text-foreground hover:bg-muted',
                          )}
                        >
                          <LayoutDashboard className="h-[18px] w-[18px] shrink-0" />
                          <span>Home</span>
                        </Link>
                      </li>
                    )}
                    {section.items.map((item) => {
                      const itemKey = item.id || item.href;
                      const label = getNavLabel(item, navLabels);
                      const Icon = item.icon;
                      const isActive = isHrefActive(item.href, pathname, '', item.exact);
                      return (
                        <li key={itemKey}>
                          <Link
                            href={item.href}
                            aria-current={isActive ? 'page' : undefined}
                            onClick={() => setMobileMenuOpen(false)}
                            className={cn(
                              'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                              isActive
                                ? 'bg-primary/10 font-semibold text-primary'
                                : 'text-foreground hover:bg-muted',
                            )}
                          >
                            <Icon className="h-[18px] w-[18px] shrink-0" />
                            <span>{label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}

            {isAuthenticated && (
              <section className="border-t border-border/80 pt-4">
                <h2 className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                  {t.common.nav.preferences}
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={toggleLocale}
                    className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border px-2 text-sm hover:bg-muted"
                  >
                    <Languages className="h-4 w-4 text-muted-foreground" />
                    <span>{locale === 'en' ? 'English' : 'বাংলা'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border px-2 text-sm hover:bg-muted"
                  >
                    {theme === 'dark' ? <Sun className="h-4 w-4 text-muted-foreground" /> : <Moon className="h-4 w-4 text-muted-foreground" />}
                    <span>{theme === 'dark' ? t.common.nav.lightTheme : t.common.nav.darkTheme}</span>
                  </button>
                </div>
              </section>
            )}

            {!isAuthenticated && (
              <div className="grid grid-cols-2 gap-2 border-t border-border/80 pt-4">
                <Button asChild variant="outline" size="sm" className="h-10">
                  <Link href="/login" onClick={() => setMobileMenuOpen(false)}>{t.common.nav.signIn}</Link>
                </Button>
                <Button asChild size="sm" className="h-10">
                  <Link href="/register" onClick={() => setMobileMenuOpen(false)}>{t.common.nav.register}</Link>
                </Button>
              </div>
            )}
          </div>
        </MobileNavigationDrawer>
      </div>
    </header>
  );
}
