'use client';

import React, { useState, useEffect } from 'react';
import { PublicNavbar } from './public-navbar';
import { Footer } from './footer';
import { MobileBottomNav } from './mobile-bottom-nav';
import { usePlatform } from '@/lib/platform/platform-context';
import { cn } from '@/lib/utils';

interface PageLayoutProps {
  children: React.ReactNode;
  hideHeader?: boolean;
  hideFooter?: boolean;
  hideBottomNav?: boolean;
}

export function PageLayout({
  children,
  hideHeader = false,
  hideFooter = false,
  hideBottomNav = false,
}: PageLayoutProps) {
  const { isNative, isMobile } = usePlatform();
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground antialiased selection:bg-primary/20 selection:text-primary">
      {!hideHeader && <PublicNavbar />}

      <main
        className={cn(
          'w-full max-w-full flex-1',
          isMounted && isNative && isMobile && !hideBottomNav && 'pb-20 md:pb-0',
        )}
      >
        {children}
      </main>

      {!hideFooter && (
        <div className={cn(isMounted && isNative ? 'hidden' : 'block')}>
          <Footer />
        </div>
      )}

      {isMounted && !hideBottomNav && isNative && (
        <div className="block md:hidden">
          <MobileBottomNav />
        </div>
      )}
    </div>
  );
}
