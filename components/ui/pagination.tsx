'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { buildPageNumbers, getResultsRange, scrollToElementTop } from '@/lib/pagination';
import { useTranslations } from '@/i18n';

export interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  onPageChange: (page: number) => void;
  onLimitChange?: (limit: number) => void;
  pageSizeOptions?: number[];
  itemLabel?: string;
  isLoading?: boolean;
  showSummary?: boolean;
  scrollTargetRef?: React.RefObject<HTMLElement | null>;
  scrollOnPageChange?: boolean;
  ariaLabel?: string;
  className?: string;
}

export function Pagination({
  page,
  totalPages,
  total,
  limit,
  onPageChange,
  onLimitChange,
  pageSizeOptions,
  itemLabel,
  isLoading = false,
  showSummary = true,
  scrollTargetRef,
  scrollOnPageChange = true,
  ariaLabel = 'Pagination',
  className,
}: PaginationProps) {
  const t = useTranslations();
  const labels = t.common.pagination;

  const safeTotalPages = Math.max(0, totalPages);
  const safePage = safeTotalPages > 0 ? Math.min(Math.max(1, page), safeTotalPages) : 1;
  const hasMultiplePages = safeTotalPages > 1;
  const minOption = pageSizeOptions?.length ? Math.min(...pageSizeOptions) : limit;
  const showPageSizeControl = Boolean(onLimitChange && pageSizeOptions?.length && (hasMultiplePages || total > minOption));

  const pageTokens = React.useMemo(
    () => buildPageNumbers(safePage, safeTotalPages, 1),
    [safePage, safeTotalPages],
  );

  const range = React.useMemo(
    () => getResultsRange(safePage, limit, total),
    [safePage, limit, total],
  );

  if (total <= 0 || (!hasMultiplePages && !showPageSizeControl)) {
    return null;
  }

  const resolvedLabel = itemLabel ?? labels.results;
  const isFirstPage = safePage <= 1;
  const isLastPage = safePage >= safeTotalPages;

  const handleSelectPage = (nextPage: number) => {
    if (isLoading || nextPage === safePage || nextPage < 1 || nextPage > safeTotalPages) {
      return;
    }
    onPageChange(nextPage);
    if (scrollOnPageChange) {
      scrollToElementTop(scrollTargetRef?.current);
    }
  };

  return (
    <div
      className={cn(
        'mt-6 flex flex-col gap-3 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      {/* Results summary + optional page size selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-start">
        {showSummary && (
          <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
            {labels.showing}{' '}
            <span className="font-semibold text-foreground">
              {range.start}–{range.end}
            </span>{' '}
            {labels.of}{' '}
            <span className="font-semibold text-foreground">{range.total}</span>{' '}
            {resolvedLabel}
          </p>
        )}

        {showPageSizeControl && pageSizeOptions && onLimitChange && (
          <div className="flex items-center gap-2">
            <Select
              value={String(limit)}
              onChange={(event) => onLimitChange(Number(event.target.value))}
              disabled={isLoading}
              aria-label={labels.itemsPerPage}
              className="h-9 w-auto min-w-[6.5rem] rounded-lg px-2.5 py-1 text-xs font-medium"
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>
                  {size} / {labels.perPage}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      {/* Page navigation */}
      {hasMultiplePages && (
        <nav role="navigation" aria-label={ariaLabel} className="w-full sm:w-auto">
          {/* Mobile layout: touch-friendly Previous / Current / Next */}
          <div className="flex items-center justify-between gap-2 sm:hidden">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleSelectPage(safePage - 1)}
              disabled={isFirstPage || isLoading}
              aria-label={labels.previousPage}
              className="h-10 min-w-[5.75rem] px-3 motion-reduce:transition-none"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.common.actions.previous}</span>
            </Button>

            <span className="px-2 text-xs font-medium text-muted-foreground tabular-nums">
              {labels.page}{' '}
              <span className="font-semibold text-foreground">{safePage}</span>{' '}
              {labels.of}{' '}
              <span className="font-semibold text-foreground">{safeTotalPages}</span>
            </span>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleSelectPage(safePage + 1)}
              disabled={isLastPage || isLoading}
              aria-label={labels.nextPage}
              className="h-10 min-w-[5.75rem] px-3 motion-reduce:transition-none"
            >
              <span>{t.common.actions.next}</span>
              <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Button>
          </div>

          {/* Tablet & Desktop layout: intelligent numbered list with ellipsis */}
          <ul className="hidden sm:flex sm:items-center sm:gap-1">
            <li>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleSelectPage(safePage - 1)}
                disabled={isFirstPage || isLoading}
                aria-label={labels.previousPage}
                className="h-9 px-3 motion-reduce:transition-none"
              >
                <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.common.actions.previous}</span>
              </Button>
            </li>

            {pageTokens.map((token, index) => {
              if (token === 'ellipsis') {
                return (
                  <li key={`ellipsis-${index}`} aria-hidden="true" className="px-1.5 text-muted-foreground select-none">
                    <MoreHorizontal className="h-4 w-4" />
                  </li>
                );
              }

              const isActive = token === safePage;
              return (
                <li key={token}>
                  <Button
                    type="button"
                    variant={isActive ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => handleSelectPage(token)}
                    disabled={isLoading}
                    aria-label={`${labels.goToPage} ${token}`}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'h-9 min-w-[2.25rem] px-2.5 tabular-nums motion-reduce:transition-none',
                      isActive
                        ? 'pointer-events-none shadow-sm font-semibold'
                        : 'border-border/70 text-foreground/80 hover:text-foreground hover:bg-muted/70',
                    )}
                  >
                    {token}
                  </Button>
                </li>
              );
            })}

            <li>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleSelectPage(safePage + 1)}
                disabled={isLastPage || isLoading}
                aria-label={labels.nextPage}
                className="h-9 px-3 motion-reduce:transition-none"
              >
                <span>{t.common.actions.next}</span>
                <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Button>
            </li>
          </ul>
        </nav>
      )}
    </div>
  );
}
