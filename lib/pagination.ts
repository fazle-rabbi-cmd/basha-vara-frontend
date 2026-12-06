import type { PaginatedResponse } from '@/types';

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 12;
export const MAX_PAGE_SIZE = 100;

export type PaginationToken = number | 'ellipsis';

export interface ResultsRange {
  start: number;
  end: number;
  total: number;
}

/**
 * Generates an intelligent sequence of page numbers and ellipsis tokens.
 * Avoids showing '...' when only a single page would be omitted (e.g. renders 2 instead of '...').
 */
export function buildPageNumbers(
  currentPage: number,
  totalPages: number,
  siblingCount: number = 1,
): PaginationToken[] {
  if (totalPages <= 0) return [];

  const safeCurrent = Math.min(Math.max(1, Math.floor(currentPage)), totalPages);
  const totalSlots = siblingCount * 2 + 5;

  if (totalPages <= totalSlots) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const leftSibling = Math.max(safeCurrent - siblingCount, 1);
  const rightSibling = Math.min(safeCurrent + siblingCount, totalPages);

  const showLeftEllipsis = leftSibling > 3;
  const showRightEllipsis = rightSibling < totalPages - 2;

  const tokens: PaginationToken[] = [];

  if (!showLeftEllipsis && showRightEllipsis) {
    const leftCount = 3 + siblingCount * 2;
    for (let p = 1; p <= leftCount; p++) tokens.push(p);
    tokens.push('ellipsis');
    tokens.push(totalPages);
    return tokens;
  }

  if (showLeftEllipsis && !showRightEllipsis) {
    const rightStart = totalPages - (2 + siblingCount * 2);
    tokens.push(1);
    tokens.push('ellipsis');
    for (let p = rightStart; p <= totalPages; p++) tokens.push(p);
    return tokens;
  }

  if (showLeftEllipsis && showRightEllipsis) {
    tokens.push(1);
    tokens.push('ellipsis');
    for (let p = leftSibling; p <= rightSibling; p++) tokens.push(p);
    tokens.push('ellipsis');
    tokens.push(totalPages);
    return tokens;
  }

  return Array.from({ length: totalPages }, (_, index) => index + 1);
}

export function getResultsRange(page: number, limit: number, total: number): ResultsRange {
  const safeTotal = Math.max(0, total);
  if (safeTotal === 0) {
    return { start: 0, end: 0, total: 0 };
  }
  const safeLimit = Math.max(1, limit);
  const safePage = Math.max(1, page);
  const start = Math.min((safePage - 1) * safeLimit + 1, safeTotal);
  const end = Math.min(safePage * safeLimit, safeTotal);
  return { start, end, total: safeTotal };
}

export function parsePositiveIntParam(
  value: string | null | undefined,
  fallback: number,
  options: { min?: number; max?: number; allowedValues?: readonly number[] } = {},
): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  const min = options.min ?? 1;
  const max = options.max ?? Number.MAX_SAFE_INTEGER;
  if (parsed < min || parsed > max) return fallback;
  if (options.allowedValues && !options.allowedValues.includes(parsed)) {
    return fallback;
  }
  return parsed;
}

export function normalizePaginatedResponse<T, R = T>(
  raw: any,
  fallbackLimit: number,
  mapper: (item: any) => R = (item) => item as R,
  fallbackPage: number = 1,
): PaginatedResponse<R> {
  if (Array.isArray(raw)) {
    const mapped = raw.map(mapper);
    const total = mapped.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / fallbackLimit);
    return {
      data: mapped,
      total,
      page: fallbackPage,
      limit: fallbackLimit,
      pageSize: fallbackLimit,
      totalPages,
      hasNextPage: false,
      hasPreviousPage: false,
    };
  }

  const rawItems = Array.isArray(raw?.data) ? raw.data : [];
  const data = rawItems.map(mapper);
  const limit = Number(raw?.limit ?? raw?.pageSize ?? fallbackLimit) || fallbackLimit;
  const page = Number(raw?.page ?? fallbackPage) || 1;
  const total = typeof raw?.total === 'number' ? raw.total : data.length;
  const totalPages =
    typeof raw?.totalPages === 'number'
      ? raw.totalPages
      : total === 0
      ? 0
      : Math.ceil(total / limit);

  return {
    data,
    total,
    page,
    limit,
    pageSize: limit,
    totalPages,
    hasNextPage: typeof raw?.hasNextPage === 'boolean' ? raw.hasNextPage : page < totalPages,
    hasPreviousPage:
      typeof raw?.hasPreviousPage === 'boolean'
        ? raw.hasPreviousPage
        : page > 1 && totalPages > 0,
  };
}

export function scrollToElementTop(
  element: HTMLElement | null | undefined,
  offset: number = 88,
): void {
  if (typeof window === 'undefined') return;
  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    Boolean(window.matchMedia('(prefers-reduced-motion: reduce)')?.matches);
  const behavior: ScrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';

  if (element) {
    const top = Math.max(0, element.getBoundingClientRect().top + window.scrollY - offset);
    window.scrollTo({ top, behavior });
  } else {
    window.scrollTo({ top: 0, behavior });
  }
}
