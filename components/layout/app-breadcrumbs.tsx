'use client';

import { Fragment, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { useAuth } from '@/features/auth/auth-context';
import { useTranslations } from '@/i18n';
import { getBreadcrumbsForPath } from '@/lib/navigation-config';
import { SearchParamsBridge } from './search-params-bridge';

interface AppBreadcrumbsProps {
  pageTitle?: string;
}

export function AppBreadcrumbs({ pageTitle }: AppBreadcrumbsProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const t = useTranslations();
  const [queryString, setQueryString] = useState('');

  const items = getBreadcrumbsForPath(pathname, user, queryString, t.common.nav as Record<string, string>);
  const resolvedItems = pageTitle && items.length > 0
    ? [...items.slice(0, -1), { ...items[items.length - 1], label: pageTitle, isCurrent: true }]
    : items;

  const currentLabel = resolvedItems[resolvedItems.length - 1]?.label || 'Dashboard';

  return (
    <>
      <SearchParamsBridge onChange={setQueryString} />
      <div className="min-w-0 flex-1">
        {/* Mobile/narrow screen: clean single page title */}
        <h1 className="truncate text-base font-semibold text-foreground sm:hidden">
          {currentLabel}
        </h1>

        {/* Tablet & desktop: structured breadcrumb trail */}
        <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center sm:flex">
          <ol className="flex min-w-0 items-center gap-1.5 text-sm">
            {resolvedItems.map((crumb, index) => {
              const isLast = crumb.isCurrent || index === resolvedItems.length - 1;
              return (
                <Fragment key={`${crumb.label}-${index}`}>
                  {index > 0 && (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70" aria-hidden="true" />
                  )}
                  <li className="min-w-0 truncate">
                    {isLast || !crumb.href ? (
                      <span
                        aria-current={isLast ? 'page' : undefined}
                        className="truncate font-semibold text-foreground"
                      >
                        {crumb.label}
                      </span>
                    ) : (
                      <Link
                        href={crumb.href}
                        className="truncate font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 rounded-sm"
                      >
                        {crumb.label}
                      </Link>
                    )}
                  </li>
                </Fragment>
              );
            })}
          </ol>
        </nav>
      </div>
    </>
  );
}
