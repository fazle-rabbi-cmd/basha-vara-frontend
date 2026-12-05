'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { parsePositiveIntParam } from '@/lib/pagination';

/**
 * Coordinates monotonic request sequence numbers and AbortController instances
 * so rapid page/filter switches never let stale responses overwrite newer results.
 */
export function useLatestRequest() {
  const sequenceRef = React.useRef(0);
  const abortControllerRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const beginRequest = React.useCallback(() => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    sequenceRef.current += 1;
    const seq = sequenceRef.current;

    return {
      signal: controller.signal,
      isCurrent: () => seq === sequenceRef.current && !controller.signal.aborted,
    };
  }, []);

  return { beginRequest };
}

export interface UseQueryParamsSyncOptions {
  pageParam?: string;
  limitParam?: string;
  defaultPage?: number;
  defaultLimit?: number;
  allowedLimits?: readonly number[];
}

/**
 * Reads and updates URL query parameters without resetting scroll prematurely,
 * enabling bookmarking, refresh persistence, and browser back/forward navigation.
 */
export function usePaginationUrlSync(options: UseQueryParamsSyncOptions = {}) {
  const {
    pageParam = 'page',
    limitParam = 'limit',
    defaultPage = 1,
    defaultLimit = 20,
    allowedLimits,
  } = options;

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const page = parsePositiveIntParam(searchParams.get(pageParam), defaultPage, { min: 1 });
  const limit = parsePositiveIntParam(searchParams.get(limitParam), defaultLimit, {
    min: 1,
    max: 100,
    allowedValues: allowedLimits,
  });

  const updateQueryParams = React.useCallback(
    (
      updates: Record<string, string | number | undefined | null>,
      mode: 'push' | 'replace' = 'push',
    ) => {
      const next = new URLSearchParams(searchParams.toString());

      for (const [key, val] of Object.entries(updates)) {
        if (val === undefined || val === null || val === '') {
          next.delete(key);
        } else {
          next.set(key, String(val));
        }
      }

      if (next.get(pageParam) === String(defaultPage)) {
        next.delete(pageParam);
      }
      if (next.get(limitParam) === String(defaultLimit)) {
        next.delete(limitParam);
      }

      const nextQuery = next.toString();
      const currentQuery = searchParams.toString();
      if (nextQuery === currentQuery) return;

      const target = nextQuery ? `${pathname}?${nextQuery}` : pathname;
      if (mode === 'replace') {
        router.replace(target, { scroll: false });
      } else {
        router.push(target, { scroll: false });
      }
    },
    [searchParams, pathname, router, pageParam, limitParam, defaultPage, defaultLimit],
  );

  const setPage = React.useCallback(
    (nextPage: number) => {
      updateQueryParams({ [pageParam]: nextPage }, 'push');
    },
    [updateQueryParams, pageParam],
  );

  const setLimit = React.useCallback(
    (nextLimit: number) => {
      updateQueryParams({ [limitParam]: nextLimit, [pageParam]: 1 }, 'push');
    },
    [updateQueryParams, limitParam, pageParam],
  );

  return {
    searchParams,
    page,
    limit,
    setPage,
    setLimit,
    updateQueryParams,
  };
}
