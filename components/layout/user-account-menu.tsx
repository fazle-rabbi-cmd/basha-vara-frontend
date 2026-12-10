'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  ChevronDown,
  Check,
  Languages,
  LayoutDashboard,
  LogOut,
  Moon,
  Settings,
  Sun,
  UserRound,
} from 'lucide-react';
import { useAuth } from '@/features/auth/auth-context';
import { useLocale } from '@/components/shared/language-provider';
import { useTheme } from '@/components/shared/theme-provider';
import { useTranslations } from '@/i18n';
import {
  WORKSPACE_ROLE_LABELS,
  getAvailableWorkspaceRoles,
  getDashboardRouteForRole,
  resolveActiveWorkspaceRole,
} from '@/lib/navigation-config';
import { cn } from '@/lib/utils';

interface UserAccountMenuProps {
  compact?: boolean;
  showWorkspaceLink?: boolean;
  showPreferencesInMenu?: boolean;
}

export function UserAccountMenu({
  compact = false,
  showWorkspaceLink = true,
  showPreferencesInMenu = false,
}: UserAccountMenuProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, switchRole, isSwitchingRole } = useAuth();
  const { locale, toggleLocale } = useLocale();
  const { theme, toggleTheme } = useTheme();
  const t = useTranslations();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const availableRoles = getAvailableWorkspaceRoles(user);
  const activeRole = resolveActiveWorkspaceRole(pathname, user);
  const activeRoleLabel = activeRole ? WORKSPACE_ROLE_LABELS[activeRole] : 'Account';
  const dashboardRoute = getDashboardRouteForRole(activeRole ?? user?.role ?? null);
  const initial = user?.name?.trim().charAt(0).toUpperCase();

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSwitchRole = async (role: 'tenant' | 'landlord' | 'moderator' | 'admin' | 'super_admin') => {
    if (isSwitchingRole) return;
    try {
      await switchRole(role.toUpperCase() as 'TENANT' | 'LANDLORD' | 'MODERATOR' | 'ADMIN' | 'SUPER_ADMIN');
      setIsOpen(false);
      router.push(getDashboardRouteForRole(role));
    } catch {
      // Auth context preserves the previous role; the menu remains available for retry.
    }
  };

  const handleLogout = async () => {
    setIsOpen(false);
    await logout();
    router.push('/login');
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label="Open account menu"
        className={cn(
          'flex items-center gap-2 rounded-lg border border-transparent p-1.5 text-sm font-medium transition-colors',
          'hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
          isOpen && 'border-border bg-muted/70',
          compact ? 'h-10 w-10 justify-center p-0' : 'pr-2.5',
        )}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-xs font-semibold text-primary ring-1 ring-primary/20">
          {user?.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatarUrl} alt={user.name || 'Account avatar'} className="h-full w-full object-cover" />
          ) : initial ? (
            initial
          ) : (
            <UserRound className="h-4 w-4" />
          )}
        </span>
        {!compact && (
          <>
            <span className="hidden max-w-[8.5rem] truncate text-left sm:block">
              <span className="block truncate text-xs font-semibold text-foreground leading-tight">
                {user?.name || 'Account'}
              </span>
              <span className="block truncate text-[11px] font-normal text-muted-foreground leading-tight">
                {activeRoleLabel}
              </span>
            </span>
            <ChevronDown
              className={cn(
                'hidden h-3.5 w-3.5 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none sm:block',
                isOpen && 'rotate-180',
              )}
              aria-hidden="true"
            />
          </>
        )}
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Account menu"
          className="absolute right-0 top-full z-50 mt-2 w-64 origin-top-right rounded-xl border border-border bg-card p-1.5 text-card-foreground shadow-lg"
        >
          <div className="border-b border-border/80 px-2.5 py-2">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-semibold text-foreground">{user?.name || 'Account'}</p>
              <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                {activeRoleLabel}
              </span>
            </div>
            {user?.email && (
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{user.email}</p>
            )}
          </div>

          <div className="py-1">
            {showWorkspaceLink && (
              <Link
                href={dashboardRoute}
                role="menuitem"
                onClick={() => setIsOpen(false)}
                className={cn(
                  'flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors hover:bg-muted',
                  pathname === dashboardRoute ? 'bg-primary/10 font-medium text-primary' : 'text-foreground',
                )}
              >
                <LayoutDashboard className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span>{t.common.nav.dashboard}</span>
              </Link>
            )}
            <Link
              href="/settings"
              role="menuitem"
              onClick={() => setIsOpen(false)}
              className={cn(
                'flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors hover:bg-muted',
                pathname === '/settings' ? 'bg-primary/10 font-medium text-primary' : 'text-foreground',
              )}
            >
              <Settings className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span>{t.common.nav.settings}</span>
            </Link>
          </div>

          {availableRoles.length > 1 && (
            <div className="border-t border-border/80 py-1.5">
              <p className="flex items-center gap-1.5 px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <ArrowLeftRight className="h-3 w-3" />
                {t.common.nav.switchWorkspace}
              </p>
              <div className="space-y-0.5">
                {availableRoles.map((roleOption) => {
                  const target = getDashboardRouteForRole(roleOption);
                  const isSelected = roleOption === activeRole;
                  return (
                    <button
                      key={roleOption}
                      type="button"
                      role="menuitem"
                      disabled={isSwitchingRole}
                      onClick={() => handleSwitchRole(roleOption)}
                      className={cn(
                        'flex min-h-9 w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-muted disabled:cursor-wait disabled:opacity-60',
                        isSelected ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <span>{WORKSPACE_ROLE_LABELS[roleOption]}</span>
                      {isSelected ? <Check className="h-3.5 w-3.5" /> : null}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {showPreferencesInMenu && (
            <div className="border-t border-border/80 px-1.5 py-1.5 sm:hidden">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  role="menuitem"
                  onClick={toggleLocale}
                  className="flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-border/80 px-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <Languages className="h-3.5 w-3.5" />
                  <span>{locale === 'en' ? 'বাংলা' : 'EN'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={toggleTheme}
                  className="flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-border/80 px-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                  {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                  <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
                </button>
              </div>
            </div>
          )}

          <div className="border-t border-border/80 pt-1">
            <button
              type="button"
              role="menuitem"
              onClick={handleLogout}
              className="flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>{t.common.nav.signOut}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
