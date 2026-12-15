'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { X, ChevronDown, Filter } from 'lucide-react';
import { useState } from 'react';

export interface FilterPreset {
  id: string;
  label: string;
  filters: Record<string, string>;
}

export interface AdvancedFilterOption {
  value: string;
  label: string;
  count?: number;
}

export interface AdvancedFilterGroup {
  key: string;
  label: string;
  type: 'select' | 'multiselect' | 'search';
  options?: AdvancedFilterOption[];
  placeholder?: string;
}

interface AdvancedFilterBarProps {
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  filters: Record<string, string | string[]>;
  onFilterChange: (key: string, value: string | string[]) => void;
  onClearFilters: () => void;
  filterGroups: AdvancedFilterGroup[];
  presets?: FilterPreset[];
  onApplyPreset?: (preset: FilterPreset) => void;
  className?: string;
}

export function AdvancedFilterBar({
  searchQuery = '',
  onSearchChange,
  filters,
  onFilterChange,
  onClearFilters,
  filterGroups,
  presets,
  onApplyPreset,
  className,
}: AdvancedFilterBarProps) {
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [showPresets, setShowPresets] = useState(false);

  const activeFilterCount = Object.keys(filters).filter(
    (key) => {
      const value = filters[key];
      if (Array.isArray(value)) return value.length > 0;
      return value !== '' && value !== 'all';
    }
  ).length + (searchQuery ? 1 : 0);

  const toggleGroup = (key: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const handleSelectChange = (key: string, value: string) => {
    onFilterChange(key, value);
  };

  const handleMultiSelectChange = (key: string, value: string) => {
    const current = filters[key] as string[] || [];
    if (current.includes(value)) {
      onFilterChange(key, current.filter((v) => v !== value));
    } else {
      onFilterChange(key, [...current, value]);
    }
  };

  const isFilterActive = (key: string, value: string) => {
    const current = filters[key];
    if (Array.isArray(current)) {
      return current.includes(value);
    }
    return current === value;
  };

  return (
    <div className={cn('space-y-4', className)}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-2">
          {onSearchChange && (
            <div className="relative flex-1 max-w-sm">
              <Input
                type="search"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                className="pr-8"
              />
            </div>
          )}

          {filterGroups.map((group) => {
            if (group.type === 'search') return null;

            const isExpanded = expandedGroups.has(group.key);
            const current = filters[group.key];
            const currentLabel = Array.isArray(current)
              ? current.length > 0
                ? `${current.length} selected`
                : group.label
              : group.options?.find((o) => o.value === current)?.label || group.label;

            return (
              <div key={group.key} className="relative">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => toggleGroup(group.key)}
                  className="gap-2"
                >
                  <Filter className="h-4 w-4" />
                  {currentLabel}
                  <ChevronDown className={cn('h-4 w-4 transition-transform', isExpanded && 'rotate-180')} />
                </Button>

                {isExpanded && (
                  <div className="absolute left-0 top-full z-10 mt-2 w-64 rounded-lg border border-border bg-card shadow-lg p-4">
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-foreground">{group.label}</p>
                      {group.type === 'select' && group.options && (
                        <div className="space-y-1">
                          {group.options.map((option) => (
                            <button
                              key={option.value}
                              type="button"
                              onClick={() => handleSelectChange(group.key, option.value)}
                              className={cn(
                                'w-full rounded-md px-3 py-2 text-left text-sm transition-colors',
                                isFilterActive(group.key, option.value)
                                  ? 'bg-primary text-primary-foreground'
                                  : 'hover:bg-muted'
                              )}
                            >
                              {option.label}
                              {option.count !== undefined && (
                                <span className="ml-2 text-xs opacity-70">({option.count})</span>
                              )}
                            </button>
                          ))}
                        </div>
                      )}

                      {group.type === 'multiselect' && group.options && (
                        <div className="space-y-1 max-h-48 overflow-y-auto">
                          {group.options.map((option) => (
                            <label
                              key={option.value}
                              className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={isFilterActive(group.key, option.value)}
                                onChange={() => handleMultiSelectChange(group.key, option.value)}
                                className="rounded border-input"
                              />
                              {option.label}
                              {option.count !== undefined && (
                                <span className="ml-auto text-xs text-muted-foreground">({option.count})</span>
                              )}
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {presets && presets.length > 0 && (
            <div className="relative">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowPresets(!showPresets)}
                className="gap-2"
              >
                Presets
                <ChevronDown className={cn('h-4 w-4 transition-transform', showPresets && 'rotate-180')} />
              </Button>

              {showPresets && (
                <div className="absolute left-0 top-full z-10 mt-2 w-48 rounded-lg border border-border bg-card shadow-lg p-2">
                  {presets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        onApplyPreset?.(preset);
                        setShowPresets(false);
                      }}
                      className="w-full rounded-md px-3 py-2 text-left text-sm hover:bg-muted"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeFilterCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClearFilters}
              className="gap-2 text-muted-foreground"
            >
              <X className="h-4 w-4" />
              Clear ({activeFilterCount})
            </Button>
          )}
        </div>
      </div>

      {activeFilterCount > 0 && (
        <div className="flex flex-wrap gap-2">
          {searchQuery && (
            <Badge variant="secondary" className="gap-1">
              Search: {searchQuery}
              <button
                type="button"
                onClick={() => onSearchChange?.('')}
                className="ml-1 hover:text-foreground"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}

          {Object.entries(filters).map(([key, value]) => {
            if (Array.isArray(value)) {
              return value.map((v) => (
                <Badge key={`${key}-${v}`} variant="secondary" className="gap-1">
                  {v}
                  <button
                    type="button"
                    onClick={() => handleMultiSelectChange(key, v)}
                    className="ml-1 hover:text-foreground"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ));
            }

            if (value !== '' && value !== 'all') {
              const group = filterGroups.find((g) => g.key === key);
              const label = group?.options?.find((o) => o.value === value)?.label || value;

              return (
                <Badge key={key} variant="secondary" className="gap-1">
                  {label}
                  <button
                    type="button"
                    onClick={() => handleSelectChange(key, 'all')}
                    className="ml-1 hover:text-foreground"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              );
            }

            return null;
          })}
        </div>
      )}
    </div>
  );
}
