'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Languages,
  LayoutDashboard,
  LogOut,
  Moon,
  Sun,
  UserRound,
} from 'lucide-react';
import { useLocale } from '@/components/shared/language-provider';
import { useTheme } from '@/components/shared/theme-provider';
import { useAuth } from '@/features/auth/auth-context';
import { useTranslations } from '@/i18n';
import {
  WORKSPACE_ROLE_LABELS,
  getAvailableWorkspaceRoles,
  getDashboardRouteForRole,
  getNavLabel,
  getNavSectionsForRole,
  isHrefActive,
  isNavItemActive,
  resolveActiveWorkspaceRole,
  type NavItem,
} from '@/lib/navigation-config';
import { cn } from '@/lib/utils';
import { MobileNavigationDrawer } from './mobile-navigation-drawer';
import { SearchParamsBridge } from './search-params-bridge';

interface DashboardSidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onMobileClose: () => void;
  unreadNotificationsCount?: number;
}

export function DashboardSidebar({
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onMobileClose,
  unreadNotificationsCount = 0,
}: DashboardSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { locale, toggleLocale } = useLocale();
  const { theme, toggleTheme } = useTheme();
  const t = useTranslations();
  const navLabels = t.common.nav as Record<string, string>;

  const [queryString, setQueryString] = useState('');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const availableRoles = getAvailableWorkspaceRoles(user);
  const activeRole = resolveActiveWorkspaceRole(pathname, user);
  const sections = getNavSectionsForRole(activeRole);
  const activeRoleLabel = activeRole ? WORKSPACE_ROLE_LABELS[activeRole] : 'Workspace';

  const toggleGroup = (key: string, hasActiveChild: boolean) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [key]: !(prev[key] ?? hasActiveChild),
    }));
  };

  const handleLogout = async () => {
    await logout();
    onMobileClose();
    router.push('/login');
  };

  const resolveBadge = (item: NavItem) => {
    if (item.badgeKey === 'unreadNotifications' && unreadNotificationsCount > 0) {
      return unreadNotificationsCount;
    }
    if (item.badge && item.badge > 0) {
      return item.badge;
    }
    return 0;
  };

  const renderNavSections = (compact: boolean, onNavigate?: () => void, isMobile = false) => (
    <div className="space-y-5">
      {/* Home link - shown at top for both desktop and mobile */}
      {!compact && (
        <ul className="space-y-1">
          <li>
            <Link
              href="/"
              onClick={onNavigate}
              aria-current={pathname === '/' ? 'page' : undefined}
              className={cn(
                'group relative flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors motion-reduce:transition-none',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                pathname === '/'
                  ? 'bg-primary/10 text-primary font-semibold'
                  : 'text-muted-foreground hover:bg-muted/80 hover:text-foreground',
              )}
            >
              {pathname === '/' && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-primary"
                />
              )}
              <LayoutDashboard className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              <span className="truncate">Home</span>
            </Link>
          </li>
        </ul>
      )}

      {sections.map((section, sectionIdx) => {
        const sectionLabel = getNavLabel(section, navLabels);
        const isMarketplaceSection = section.id.includes('marketplace');
        return (
          <div
            key={section.id}
            className={cn(
              compact && sectionIdx > 0 && 'border-t border-border/60 pt-3',
              !compact && sectionIdx > 0 && 'border-t border-border/60 pt-3',
              isMobile && !isMarketplaceSection && sectionIdx > 0 && 'border-t border-border/80 pt-4',
            )}
          >
            {!compact && (
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                {sectionLabel}
              </p>
            )}
            <ul className="space-y-1">
              {isMobile && isMarketplaceSection && (
                <li>
                  <Link
                    href="/"
                    onClick={onNavigate}
                    aria-current={pathname === '/' ? 'page' : undefined}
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
                const badgeCount = resolveBadge(item);
                const hasChildren = Boolean(item.children?.length);
                const hasActiveChild = Boolean(
                  item.children?.some((child) => isHrefActive(child.href, pathname, queryString, child.exact)),
                );
                const itemActive = isNavItemActive(item, pathname, queryString);
                const isGroupOpen = expandedGroups[itemKey] ?? hasActiveChild;

                if (hasChildren && !compact) {
                  return (
                    <li key={itemKey}>
                      <div className="flex items-center gap-1">
                        <Link
                          href={item.href}
                          onClick={onNavigate}
                          aria-current={isHrefActive(item.href, pathname, queryString, item.exact) ? 'page' : undefined}
                          className={cn(
                            'group relative flex min-h-10 flex-1 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors motion-reduce:transition-none',
                            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                            itemActive
                              ? 'bg-primary/10 text-primary font-semibold'
                              : 'text-muted-foreground hover:bg-muted/80 hover:text-foreground',
                          )}
                        >
                          {itemActive && (
                            <span
                              aria-hidden="true"
                              className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-primary"
                            />
                          )}
                          <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                          <span className="truncate">{label}</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => toggleGroup(itemKey, hasActiveChild)}
                          aria-expanded={isGroupOpen}
                          aria-label={`Toggle ${label} submenu`}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/80 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                        >
                          <ChevronDown
                            className={cn(
                              'h-4 w-4 transition-transform duration-200 motion-reduce:transition-none',
                              isGroupOpen && 'rotate-180',
                            )}
                          />
                        </button>
                      </div>

                      {isGroupOpen && item.children && (
                        <ul className="mt-1 ml-5 space-y-0.5 border-l border-border/80 pl-3">
                          {item.children.map((child) => {
                            const childLabel = getNavLabel(child, navLabels);
                            const childActive = isHrefActive(child.href, pathname, queryString, child.exact);
                            const ChildIcon = child.icon;
                            return (
                              <li key={child.id}>
                                <Link
                                  href={child.href}
                                  onClick={onNavigate}
                                  aria-current={childActive ? 'page' : undefined}
                                  className={cn(
                                    'flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors motion-reduce:transition-none',
                                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                                    childActive
                                      ? 'bg-primary/10 font-semibold text-primary'
                                      : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                                  )}
                                >
                                  {ChildIcon && <ChildIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                                  <span className="truncate">{childLabel}</span>
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </li>
                  );
                }

                return (
                  <li key={itemKey}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={itemActive ? 'page' : undefined}
                      title={compact ? label : undefined}
                      className={cn(
                        'group relative flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors motion-reduce:transition-none',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
                        compact && 'justify-center px-0',
                        itemActive
                          ? 'bg-primary/10 text-primary font-semibold'
                          : 'text-muted-foreground hover:bg-muted/80 hover:text-foreground',
                      )}
                    >
                      {itemActive && !compact && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-primary"
                        />
                      )}
                      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                      {!compact && (
                        <>
                          <span className="flex-1 truncate">{label}</span>
                          {badgeCount > 0 && (
                            <span className="ml-auto inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground tabular-nums">
                              {badgeCount > 99 ? '99+' : badgeCount}
                            </span>
                          )}
                        </>
                      )}
                      {compact && badgeCount > 0 && (
                        <span
                          aria-hidden="true"
                          className="absolute right-2.5 top-2 h-2 w-2 rounded-full bg-primary"
                        />
                      )}
                      {compact && (
                        <span
                          role="tooltip"
                          className="pointer-events-none absolute left-full z-50 ml-3 whitespace-nowrap rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-card-foreground opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
                        >
                          {label}
                          {badgeCount > 0 ? ` (${badgeCount})` : ''}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );

  const renderWorkspaceSwitcher = (compact: boolean, onNavigate?: () => void) => {
    if (availableRoles.length <= 1 || compact) return null;
    return (
      <div className="mb-4 rounded-xl border border-border/80 bg-muted/35 p-2.5">
        <p className="mb-1.5 flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          <ArrowLeftRight className="h-3 w-3" />
          {t.common.nav.switchWorkspace}
        </p>
        <div className="grid grid-cols-2 gap-1">
          {availableRoles.map((roleOption) => {
            const isSelected = roleOption === activeRole;
            return (
              <Link
                key={roleOption}
                href={getDashboardRouteForRole(roleOption)}
                onClick={onNavigate}
                className={cn(
                  'rounded-lg px-2 py-1.5 text-center text-xs font-medium transition-colors',
                  isSelected
                    ? 'bg-background text-primary shadow-xs ring-1 ring-border'
                    : 'text-muted-foreground hover:bg-background/60 hover:text-foreground',
                )}
              >
                {WORKSPACE_ROLE_LABELS[roleOption]}
              </Link>
            );
          })}
        </div>
      </div>
    );
  };

  const renderAccountFooter = (compact: boolean, includeMobilePrefs = false) => (
    <div className="space-y-2">
      {includeMobilePrefs && (
        <>
          <h2 className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
            {t.common.nav.preferences}
          </h2>
          <div className="grid grid-cols-2 gap-2 pb-1">
            <button
              type="button"
              onClick={toggleLocale}
              className="flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/30 px-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              <Languages className="h-4 w-4 text-muted-foreground" />
              <span>{locale === 'en' ? 'English' : 'বাংলা'}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-muted/30 px-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-muted-foreground" /> : <Moon className="h-4 w-4 text-muted-foreground" />}
              <span>{theme === 'dark' ? t.common.nav.lightTheme : t.common.nav.darkTheme}</span>
            </button>
          </div>
        </>
      )}

      <div
        className={cn(
          'flex items-center gap-3 rounded-xl border border-border/70 bg-muted/30 p-2',
          compact && 'justify-center border-transparent bg-transparent p-0',
        )}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-xs font-semibold text-primary ring-1 ring-primary/20">
          {user?.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatarUrl} alt={user.name || 'Account avatar'} className="h-full w-full object-cover" />
          ) : user?.name?.trim() ? (
            user.name.trim().charAt(0).toUpperCase()
          ) : (
            <UserRound className="h-4 w-4" />
          )}
        </span>

        {!compact && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground leading-tight">
              {user?.name || 'Account'}
            </p>
            <p className="truncate text-[11px] font-medium text-muted-foreground leading-tight mt-0.5">
              {activeRoleLabel}
            </p>
          </div>
        )}

        {!compact && (
          <button
            type="button"
            onClick={handleLogout}
            title={t.common.nav.signOut}
            aria-label={t.common.nav.signOut}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <LogOut className="h-4 w-4" />
          </button>
        )}
      </div>

      {compact && (
        <button
          type="button"
          onClick={handleLogout}
          title={t.common.nav.signOut}
          aria-label={t.common.nav.signOut}
          className="group relative flex h-10 w-full items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          <LogOut className="h-[18px] w-[18px]" />
          <span
            role="tooltip"
            className="pointer-events-none absolute left-full z-50 ml-3 whitespace-nowrap rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-card-foreground opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
          >
            {t.common.nav.signOut}
          </span>
        </button>
      )}
    </div>
  );

  return (
    <>
      <SearchParamsBridge onChange={setQueryString} />

      {/* Desktop Persistent Collapsible Sidebar */}
      <aside
        aria-label="Workspace navigation"
        className={cn(
          'fixed left-0 top-0 z-40 hidden h-dvh flex-col border-r border-border/80 bg-card/95 backdrop-blur-sm lg:flex',
          'transition-[width] duration-200 ease-out motion-reduce:transition-none',
          isCollapsed ? 'w-[4.5rem]' : 'w-64',
        )}
      >
        <div
          className={cn(
            'flex h-16 shrink-0 items-center border-b border-border/80 px-3',
            isCollapsed ? 'justify-center' : 'justify-between px-4',
          )}
        >
          {!isCollapsed && (
            <Link
              href="/"
              aria-label="Basha Vara home"
              className="flex items-center gap-2.5 rounded-lg py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary/10 ring-1 ring-primary/20">
                <Image src="/icons/icon-48.webp" alt="" width={32} height={32} className="h-full w-full object-cover" />
              </span>
              <span className="flex flex-col">
                <span className="text-sm font-bold tracking-tight text-foreground leading-none">Basha Vara</span>
                <span className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-primary leading-none">
                  {activeRoleLabel}
                </span>
              </span>
            </Link>
          )}

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? t.common.nav.expandSidebar : t.common.nav.collapseSidebar}
            title={isCollapsed ? t.common.nav.expandSidebar : t.common.nav.collapseSidebar}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border/60 bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-2.5 py-4" aria-label="Primary sidebar">
          {renderWorkspaceSwitcher(isCollapsed)}
          {renderNavSections(isCollapsed)}
        </nav>

        <div className="shrink-0 border-t border-border/80 p-2.5">
          {renderAccountFooter(isCollapsed, false)}
        </div>
      </aside>

      {/* Mobile & Tablet Off-Canvas Drawer */}
      <MobileNavigationDrawer
        isOpen={isMobileOpen}
        onClose={onMobileClose}
        ariaLabel="Workspace navigation"
        header={(
          <Link
            href="/"
            onClick={onMobileClose}
            aria-label="Basha Vara home"
            className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg bg-primary/10 ring-1 ring-primary/20">
              <Image src="/icons/icon-48.webp" alt="" width={32} height={32} className="h-full w-full object-cover" />
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-bold tracking-tight text-foreground leading-none">Basha Vara</span>
              <span className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-primary leading-none">
                {activeRoleLabel}
              </span>
            </span>
          </Link>
        )}
        footer={<div className="p-3">{renderAccountFooter(false, true)}</div>}
      >
        <nav aria-label="Workspace drawer" className="px-3 py-4">
          {renderWorkspaceSwitcher(false, onMobileClose)}
          {renderNavSections(false, onMobileClose, true)}
        </nav>
      </MobileNavigationDrawer>
    </>
  );
}
