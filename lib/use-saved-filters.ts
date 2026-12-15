'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

export interface SavedFilterState {
  search?: string;
  [key: string]: string | string[] | undefined;
}

export function useSavedFilters(
  defaultFilters: SavedFilterState = {}
) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [filters, setFilters] = useState<SavedFilterState>(() => {
    const params: SavedFilterState = {};

    if (searchParams.has('search')) {
      params.search = searchParams.get('search') || '';
    }

    searchParams.forEach((value, key) => {
      if (key !== 'search') {
        if (value.includes(',')) {
          params[key] = value.split(',');
        } else {
          params[key] = value;
        }
      }
    });

    return { ...defaultFilters, ...params };
  });

  useEffect(() => {
    const params: SavedFilterState = {};

    if (searchParams.has('search')) {
      params.search = searchParams.get('search') || '';
    }

    searchParams.forEach((value, key) => {
      if (key !== 'search') {
        if (value.includes(',')) {
          params[key] = value.split(',');
        } else {
          params[key] = value;
        }
      }
    });

    setFilters(prev => ({ ...defaultFilters, ...params }));
  }, [searchParams, defaultFilters]);

  const updateFilters = useCallback(
    (newFilters: SavedFilterState) => {
      const updated = { ...filters, ...newFilters };
      setFilters(updated);

      const params = new URLSearchParams();

      Object.entries(updated).forEach(([key, value]) => {
        if (value !== undefined && value !== '' && value !== 'all') {
          if (Array.isArray(value)) {
            if (value.length > 0) {
              params.set(key, value.join(','));
            }
          } else {
            params.set(key, value);
          }
        }
      });

      const queryString = params.toString();
      router.push(`${window.location.pathname}${queryString ? `?${queryString}` : ''}`, { scroll: false });
    },
    [filters, router]
  );

  const setFilter = useCallback(
    (key: string, value: string | string[]) => {
      updateFilters({ [key]: value });
    },
    [updateFilters]
  );

  const clearFilters = useCallback(() => {
    setFilters(defaultFilters);
    router.push(window.location.pathname, { scroll: false });
  }, [defaultFilters, router]);

  const applyPreset = useCallback(
    (presetFilters: Record<string, string>) => {
      setFilters({ ...defaultFilters, ...presetFilters });

      const params = new URLSearchParams();

      Object.entries(presetFilters).forEach(([key, value]) => {
        if (value !== '' && value !== 'all') {
          params.set(key, value);
        }
      });

      const queryString = params.toString();
      router.push(`${window.location.pathname}${queryString ? `?${queryString}` : ''}`, { scroll: false });
    },
    [defaultFilters, router]
  );

  return {
    filters,
    setFilter,
    updateFilters,
    clearFilters,
    applyPreset,
  };
}
