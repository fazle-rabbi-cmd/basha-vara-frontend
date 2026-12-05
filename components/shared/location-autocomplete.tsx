'use client';

import { useId, useState, useEffect, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, MapPin, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { apiClient } from '@/lib/api-client';

interface LocationAutocompleteProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  parentValue?: string;
  districtValue?: string;
  level: 'district' | 'city' | 'area';
  disabled?: boolean;
  error?: string;
}

interface Suggestion {
  value: string;
  context: string;
}

export function LocationAutocomplete({
  label,
  value,
  onChange,
  placeholder,
  parentValue,
  districtValue,
  level,
  disabled = false,
  error,
}: LocationAutocompleteProps) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [suggestionError, setSuggestionError] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [query, setQuery] = useState(level === 'area' ? '' : value);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const requestIdRef = useRef(0);
  const areas = level === 'area'
    ? value.split(',').map((area) => area.trim()).filter(Boolean)
    : [];

  useEffect(() => {
    if (level !== 'area') setQuery(value);
  }, [level, value]);

  useEffect(() => {
    setQuery('');
    setSuggestions([]);
    setIsOpen(false);
    setActiveIndex(-1);
  }, [parentValue]);

  useEffect(() => {
    const search = query.trim();
    const parentMissing = (level === 'city' && !parentValue) || (level === 'area' && !parentValue);
    if (disabled || parentMissing || search.length < 2) {
      setSuggestions([]);
      setIsLoading(false);
      setSuggestionError(false);
      return;
    }

    const requestId = ++requestIdRef.current;
    const timer = setTimeout(async () => {
      setIsLoading(true);
      setSuggestionError(false);
      try {
        const results = await apiClient.properties.getLocationSuggestions({
          level,
          query: search,
          district: level === 'city' ? parentValue : (level === 'area' ? districtValue : undefined),
          city: level === 'area' ? parentValue : undefined,
        });
        if (requestId === requestIdRef.current) {
          setSuggestions(results);
          setActiveIndex(-1);
        }
      } catch {
        if (requestId === requestIdRef.current) {
          setSuggestions([]);
          setSuggestionError(true);
        }
      } finally {
        if (requestId === requestIdRef.current) setIsLoading(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      requestIdRef.current += 1;
    };
  }, [disabled, districtValue, level, parentValue, query]);

  const addArea = (rawArea: string) => {
    const newArea = rawArea.trim().replace(/,$/, '').trim();
    if (!newArea) return;
    if (!areas.some((area) => area.toLocaleLowerCase() === newArea.toLocaleLowerCase())) {
      onChange([...areas, newArea].join(', '));
    }
    setQuery('');
    setSuggestions([]);
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleSelect = (suggestion: Suggestion) => {
    if (level === 'area') {
      addArea(suggestion.value);
      inputRef.current?.focus();
      return;
    }

    setQuery(suggestion.value);
    onChange(suggestion.value);
    setIsOpen(false);
    setSuggestions([]);
    setActiveIndex(-1);
  };

  const removeArea = (areaToRemove: string) => {
    onChange(areas.filter((area) => area !== areaToRemove).join(', '));
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
      return;
    }

    if (event.key === 'ArrowDown' && suggestions.length > 0) {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((index) => (index + 1) % suggestions.length);
      return;
    }

    if (event.key === 'ArrowUp' && suggestions.length > 0) {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
      return;
    }

    if (event.key === 'Enter' && activeIndex >= 0 && suggestions[activeIndex]) {
      event.preventDefault();
      handleSelect(suggestions[activeIndex]);
      return;
    }

    if (level === 'area' && (event.key === ',' || event.key === 'Enter') && query.trim()) {
      event.preventDefault();
      addArea(query);
      return;
    }

    if (level === 'area' && event.key === 'Backspace' && !query && areas.length > 0) {
      removeArea(areas[areas.length - 1]);
    }
  };

  const canSearch = query.trim().length >= 2 &&
    !(level === 'city' && !parentValue) &&
    !(level === 'area' && !parentValue);
  const showListbox = isOpen && canSearch;

  // Disable city if no district selected, disable area if no city selected.
  const isDisabled = disabled || 
    (level === 'city' && !parentValue) || 
    (level === 'area' && !parentValue);

  const clearInput = () => {
    if (level === 'area') {
      setQuery('');
      onChange('');
    }
    else {
      setQuery('');
      onChange('');
    }
    setSuggestions([]);
    setIsOpen(false);
  };

  return (
    <div className="space-y-2 relative">
      <Label htmlFor={listId} className="flex items-center gap-2">
        <MapPin className="h-4 w-4" />
        {label}
      </Label>
      <div className="relative">
        <Input
          ref={inputRef}
          id={listId}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showListbox}
          aria-controls={showListbox ? `${listId}-listbox` : undefined}
          aria-activedescendant={activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined}
          aria-describedby={error ? `${listId}-error` : undefined}
          value={level === 'area' ? query : value}
          onChange={(event) => {
            const nextQuery = event.target.value;
            setQuery(nextQuery);
            setIsOpen(true);
            setSuggestions([]);
            setActiveIndex(-1);
            setSuggestionError(false);
            if (level !== 'area') onChange(nextQuery);
          }}
          onFocus={() => setIsOpen(true)}
          onBlur={() => {
            if (level === 'area' && query.trim()) addArea(query);
            setIsOpen(false);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          maxLength={80}
          disabled={isDisabled}
          className={cn(
            'pr-10',
            error && 'border-destructive focus-visible:ring-destructive'
          )}
        />
        {isLoading && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
        )}
        {!isLoading && value && (
          <button
            type="button"
            onClick={clearInput}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            aria-label={`Clear ${label}`}
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {level === 'area' && areas.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Selected preferred areas">
          {areas.map((area) => (
            <li key={area}>
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted px-2 py-1 text-xs">
                {area}
                <button
                  type="button"
                  onClick={() => removeArea(area)}
                  className="rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`Remove ${area}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* Suggestions dropdown */}
      {showListbox && (
        <div
          className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-md border border-border bg-background shadow-lg"
        >
          <ul id={`${listId}-listbox`} role="listbox" aria-label={`${label} suggestions`}>
            {isLoading ? (
              <li className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground" role="status">
                <Loader2 className="h-4 w-4 animate-spin" />
                Searching map data and listings...
              </li>
            ) : suggestions.length > 0 ? suggestions.map((suggestion, index) => (
              <li
                id={`${listId}-option-${index}`}
                key={`${suggestion.value}-${suggestion.context}`}
                role="option"
                aria-selected={index === activeIndex}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => handleSelect(suggestion)}
                onMouseEnter={() => setActiveIndex(index)}
                className={cn(
                  'flex cursor-pointer items-start gap-2 px-3 py-2 text-sm hover:bg-muted',
                  index === activeIndex && 'bg-muted',
                )}
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{suggestion.value}</span>
                  {suggestion.context && (
                    <span className="block truncate text-xs text-muted-foreground">{suggestion.context}</span>
                  )}
                </span>
              </li>
            )) : suggestionError ? (
              <li className="px-3 py-2 text-sm text-muted-foreground" role="status">
                Suggestions are unavailable. You can still enter this location.
              </li>
            ) : (
              <li className="px-3 py-2 text-sm text-muted-foreground" role="status">
                No matching places. You can still enter this location.
              </li>
            )}
          </ul>
        </div>
      )}

      {error && (
        <p id={`${listId}-error`} className="text-xs text-destructive">{error}</p>
      )}

      {level === 'city' && !parentValue && (
        <p className="text-xs text-muted-foreground">
          Please select a district first
        </p>
      )}
      {level === 'area' && !parentValue && (
        <p className="text-xs text-muted-foreground">
          Please select a city first
        </p>
      )}
      {level === 'area' && parentValue && (
        <p className="text-xs text-muted-foreground">Choose suggestions or type an area and press Enter.</p>
      )}
    </div>
  );
}
