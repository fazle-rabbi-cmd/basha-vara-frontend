'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MobileNavigationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  ariaLabel: string;
  header: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

export function MobileNavigationDrawer({
  isOpen,
  onClose,
  ariaLabel,
  header,
  children,
  footer,
}: MobileNavigationDrawerProps) {
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current();
    };

    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    panelRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div
      className={cn(
        'fixed inset-0 z-[70] bg-black/35 backdrop-blur-sm transition-opacity duration-300 motion-reduce:transition-none lg:hidden',
        isOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
      )}
      aria-hidden={!isOpen}
      onClick={onClose}
    >
      <aside
        ref={panelRef}
        className={cn(
          'fixed inset-y-0 left-0 flex h-dvh w-[min(20rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-r-xl border-r border-border bg-background shadow-2xl transition-transform duration-300 ease-out motion-reduce:transition-none',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        aria-hidden={!isOpen}
        tabIndex={-1}
        inert={!isOpen}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
          {header}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {footer && <div className="shrink-0 border-t border-border bg-background pb-[env(safe-area-inset-bottom)]">{footer}</div>}
      </aside>
    </div>
  );
}