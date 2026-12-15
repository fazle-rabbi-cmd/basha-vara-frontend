'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Search, Heart, Building2, Calendar, User, ShieldCheck, Settings, Sun, Moon, Languages, Bell, Users } from 'lucide-react';
import { useAuth } from '@/features/auth/auth-context';
import { usePlatform } from '@/lib/platform/platform-context';
import { useTheme } from '@/components/shared/theme-provider';
import { useLocale } from '@/components/shared/language-provider';
import { resolveActiveWorkspaceRole } from '@/lib/navigation-config';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export function MobileBottomNav() {
  const pathname = usePathname();
  const { user, isAuthenticated } = useAuth();
  const { triggerHaptic } = usePlatform();
  const { theme, toggleTheme } = useTheme();
  const { locale, toggleLocale } = useLocale();
  const [settingsOpen, setSettingsOpen] = React.useState(false);

  const activeRole = resolveActiveWorkspaceRole(pathname, user);

  // Define tab navigation based on the active workspace role
  const tabs = [
    {
      href: '/',
      label: 'Home',
      icon: Home,
      isActive: pathname === '/',
    },
    {
      href: '/properties',
      label: 'Explore',
      icon: Search,
      isActive: pathname === '/properties' || pathname.startsWith('/properties/') || pathname.startsWith('/property-detail'),
    },
    {
      href:
        activeRole === 'landlord'
          ? '/landlord/properties'
          : activeRole === 'moderator'
            ? '/moderator/properties'
            : activeRole === 'admin'
              ? '/admin/properties'
              : '/tenant/favourites',
      label:
        activeRole === 'landlord'
          ? 'Listings'
          : activeRole === 'moderator'
            ? 'Moderate'
            : activeRole === 'admin'
              ? 'Properties'
              : 'Saved',
      icon:
        activeRole === 'tenant'
          ? Heart
          : Building2,
      isActive:
        pathname.startsWith('/landlord/properties')
        || pathname.startsWith('/moderator/properties')
        || pathname.startsWith('/admin/properties')
        || pathname.startsWith('/tenant/favourites'),
    },
    {
      href:
        activeRole === 'landlord'
          ? '/landlord/visits'
          : activeRole === 'moderator'
            ? '/notifications'
            : activeRole === 'admin'
              ? '/admin/users'
              : '/tenant/visits',
      label:
        activeRole === 'landlord' || activeRole === 'tenant'
          ? 'Visits'
          : activeRole === 'moderator'
            ? 'Alerts'
            : 'Users',
      icon:
        activeRole === 'landlord' || activeRole === 'tenant'
          ? Calendar
          : activeRole === 'moderator'
            ? Bell
            : Users,
      isActive:
        pathname.startsWith('/landlord/visits')
        || pathname.startsWith('/tenant/visits')
        || pathname.startsWith('/notifications')
        || pathname.startsWith('/admin/users'),
    },
    {
      href: !isAuthenticated
        ? '/login'
        : activeRole === 'admin'
        ? '/admin/dashboard'
        : activeRole === 'moderator'
        ? '/moderator/dashboard'
        : activeRole === 'landlord'
        ? '/landlord/dashboard'
        : '/tenant/dashboard',
      label: 'Account',
      icon: activeRole === 'admin' || activeRole === 'moderator' ? ShieldCheck : User,
      isActive: !isAuthenticated
        ? pathname === '/login' || pathname === '/register'
        : pathname.includes('/dashboard') || pathname.includes('/profile'),
    },
  ];

  return (
    <>
      <nav
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85 pb-[max(0.35rem,env(safe-area-inset-bottom,0px))] transition-colors duration-200 ease-out motion-reduce:transition-none"
        aria-label="Mobile Bottom Navigation"
      >
        <div className="flex h-14 items-center justify-around px-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = tab.isActive;

            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                onClick={() => triggerHaptic()}
                className={`flex flex-1 flex-col items-center justify-center py-1 transition-all duration-200 ease-out active:scale-90 touch-manipulation select-none motion-reduce:transition-none ${
                  active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <div className="relative flex items-center justify-center">
                  <Icon
                    className={`h-5 w-5 transition-transform duration-200 ease-out motion-reduce:transition-none ${
                      active ? 'scale-110 stroke-[2.25px]' : 'stroke-[1.75px]'
                    }`}
                  />
                  {active && (
                    <span className="absolute -bottom-1 h-1 w-1 rounded-full bg-primary" />
                  )}
                </div>
                <span
                  className={`mt-1 text-[10px] tracking-tight transition-colors duration-200 ease-out motion-reduce:transition-none ${
                    active ? 'font-semibold text-primary' : 'font-medium'
                  }`}
                >
                  {tab.label}
                </span>
              </Link>
            );
          })}

          {/* Settings Button */}
          <button
            onClick={() => {
              triggerHaptic();
              setSettingsOpen(true);
            }}
            className="flex flex-1 flex-col items-center justify-center py-1 transition-all duration-200 ease-out active:scale-90 touch-manipulation select-none text-muted-foreground hover:text-foreground motion-reduce:transition-none"
          >
            <div className="relative flex items-center justify-center">
              <Settings className="h-5 w-5 stroke-[1.75px]" />
            </div>
            <span className="mt-1 text-[10px] tracking-tight font-medium">Settings</span>
          </button>
          <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
            <DialogContent className="pb-[max(1rem,env(safe-area-inset-bottom,0px))]">
              <DialogHeader>
                <DialogTitle>Quick Settings</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div className="flex items-center justify-between p-3 rounded-lg border">
                  <div className="flex items-center gap-3">
                    <Languages className="h-5 w-5 text-muted-foreground" />
                    <span className="text-sm font-medium">Language</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      toggleLocale();
                      triggerHaptic();
                    }}
                  >
                    {locale === 'en' ? 'বাংলা' : 'English'}
                  </Button>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg border">
                  <div className="flex items-center gap-3">
                    {theme === 'dark' ? <Sun className="h-5 w-5 text-muted-foreground" /> : <Moon className="h-5 w-5 text-muted-foreground" />}
                    <span className="text-sm font-medium">Theme</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      toggleTheme();
                      triggerHaptic();
                    }}
                  >
                    {theme === 'dark' ? 'Light' : 'Dark'}
                  </Button>
                </div>
                {isAuthenticated && (
                  <Link
                    href="/settings"
                    onClick={() => {
                      setSettingsOpen(false);
                      triggerHaptic();
                    }}
                    className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <Settings className="h-5 w-5 text-muted-foreground" />
                      <span className="text-sm font-medium">Full Settings</span>
                    </div>
                  </Link>
                )}
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </nav>
    </>
  );
}

