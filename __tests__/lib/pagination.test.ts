import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  buildPageNumbers,
  getResultsRange,
  parsePositiveIntParam,
  normalizePaginatedResponse,
  scrollToElementTop,
} from '@/lib/pagination';

describe('pagination utilities', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('buildPageNumbers', () => {
    it('returns empty array when totalPages is 0 or negative', () => {
      expect(buildPageNumbers(1, 0)).toEqual([]);
      expect(buildPageNumbers(1, -2)).toEqual([]);
    });

    it('returns all pages without ellipsis when totalPages fits in slot budget', () => {
      expect(buildPageNumbers(1, 1)).toEqual([1]);
      expect(buildPageNumbers(3, 5)).toEqual([1, 2, 3, 4, 5]);
      expect(buildPageNumbers(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    });

    it('renders right ellipsis only when near the start', () => {
      expect(buildPageNumbers(1, 10)).toEqual([1, 2, 3, 4, 5, 'ellipsis', 10]);
      expect(buildPageNumbers(3, 10)).toEqual([1, 2, 3, 4, 5, 'ellipsis', 10]);
    });

    it('renders left ellipsis only when near the end', () => {
      expect(buildPageNumbers(10, 10)).toEqual([1, 'ellipsis', 6, 7, 8, 9, 10]);
      expect(buildPageNumbers(8, 10)).toEqual([1, 'ellipsis', 6, 7, 8, 9, 10]);
    });

    it('renders both ellipses when in the middle of a large dataset', () => {
      expect(buildPageNumbers(5, 10)).toEqual([1, 'ellipsis', 4, 5, 6, 'ellipsis', 10]);
      expect(buildPageNumbers(50, 100)).toEqual([1, 'ellipsis', 49, 50, 51, 'ellipsis', 100]);
    });

    it('clamps out-of-range currentPage values safely', () => {
      expect(buildPageNumbers(-5, 10)).toEqual([1, 2, 3, 4, 5, 'ellipsis', 10]);
      expect(buildPageNumbers(999, 10)).toEqual([1, 'ellipsis', 6, 7, 8, 9, 10]);
    });
  });

  describe('getResultsRange', () => {
    it('returns zeroes when total is 0', () => {
      expect(getResultsRange(1, 12, 0)).toEqual({ start: 0, end: 0, total: 0 });
    });

    it('calculates start, end, and total accurately for intermediate and partial final pages', () => {
      expect(getResultsRange(1, 12, 50)).toEqual({ start: 1, end: 12, total: 50 });
      expect(getResultsRange(2, 12, 50)).toEqual({ start: 13, end: 24, total: 50 });
      expect(getResultsRange(5, 12, 50)).toEqual({ start: 49, end: 50, total: 50 });
    });
  });

  describe('parsePositiveIntParam', () => {
    it('falls back for invalid, out-of-bounds, or disallowed values', () => {
      expect(parsePositiveIntParam(null, 1)).toBe(1);
      expect(parsePositiveIntParam('abc', 1)).toBe(1);
      expect(parsePositiveIntParam('0', 1, { min: 1 })).toBe(1);
      expect(parsePositiveIntParam('500', 20, { max: 100 })).toBe(20);
      expect(parsePositiveIntParam('15', 12, { allowedValues: [12, 24, 48] })).toBe(12);
    });

    it('parses valid values within bounds and allow-list', () => {
      expect(parsePositiveIntParam('3', 1, { min: 1 })).toBe(3);
      expect(parsePositiveIntParam('24', 12, { allowedValues: [12, 24, 48] })).toBe(24);
    });
  });

  describe('normalizePaginatedResponse', () => {
    it('normalizes legacy array responses cleanly', () => {
      const result = normalizePaginatedResponse([{ id: 'a' }, { id: 'b' }], 20);
      expect(result).toEqual({
        data: [{ id: 'a' }, { id: 'b' }],
        total: 2,
        page: 1,
        limit: 20,
        pageSize: 20,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      });
    });

    it('normalizes paginated object payloads and applies custom mapper', () => {
      const result = normalizePaginatedResponse(
        {
          data: [{ rawId: 'x1' }],
          total: 45,
          page: 2,
          pageSize: 10,
          totalPages: 5,
        },
        20,
        (item) => ({ id: item.rawId }),
      );

      expect(result).toEqual({
        data: [{ id: 'x1' }],
        total: 45,
        page: 2,
        limit: 10,
        pageSize: 10,
        totalPages: 5,
        hasNextPage: true,
        hasPreviousPage: true,
      });
    });
  });

  describe('scrollToElementTop', () => {
    it('uses smooth scroll by default and auto scroll when reduced motion is preferred', () => {
      const scrollSpy = vi.fn();
      Object.defineProperty(window, 'scrollTo', { value: scrollSpy, writable: true });
      Object.defineProperty(window, 'matchMedia', {
        value: vi.fn().mockReturnValue({ matches: true }),
        writable: true,
      });

      const el = { getBoundingClientRect: () => ({ top: 300 }) } as HTMLElement;
      scrollToElementTop(el, 88);
      expect(scrollSpy).toHaveBeenCalledWith({ top: 212, behavior: 'auto' });

      Object.defineProperty(window, 'matchMedia', {
        value: vi.fn().mockReturnValue({ matches: false }),
        writable: true,
      });
      scrollToElementTop(null);
      expect(scrollSpy).toHaveBeenLastCalledWith({ top: 0, behavior: 'smooth' });
    });
  });
});
