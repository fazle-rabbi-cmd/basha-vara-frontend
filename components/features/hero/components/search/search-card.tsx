'use client';

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { MapPin, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import type { Locale } from '@/components/shared/language-provider';
import type { hero as HeroTranslations } from '@/i18n/en/hero';
import { formatNum } from '../../utils';

interface PopularArea {
  name: string;
  bn?: string;
  count?: number;
  views?: number;
  favourites?: number;
}

interface SearchCardProps {
  value: string;
  onChange: (v: string) => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  onAreaSelect: (name: string) => void;
  areas: PopularArea[];
  isLive: boolean;
  isLoading: boolean;
  rentalType?: string;
  onRentalTypeChange?: (v: string) => void;
  lang: Locale;
  t: typeof HeroTranslations;
}

const RENTAL_TYPE_KEYS = ['any', 'family', 'bachelor', 'sublet'];

export function SearchCard({
  value,
  onChange,
  onSubmit,
  onAreaSelect,
  areas,
  isLive,
  isLoading,
  rentalType,
  onRentalTypeChange,
  lang,
  t,
}: SearchCardProps) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const labelOf = (a: PopularArea) => (lang === 'bn' && a.bn ? a.bn : a.name);

  const suggestions = useMemo(() => {
    const q = value.trim();
    const ql = q.toLowerCase();
    const pool = q
      ? areas.filter((a) => a.name.toLowerCase().includes(ql) || (a.bn ? a.bn.includes(q) : false))
      : areas;
    return pool.slice(0, 6);
  }, [areas, value]);

  const showList = open && suggestions.length > 0;

  /* "/" focuses the search from anywhere on the page */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
      if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const select = useCallback((name: string) => {
    setOpen(false);
    setActive(-1);
    onAreaSelect(name);
  }, [onAreaSelect]);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    const n = suggestions.length;
    if (e.key === 'ArrowDown' && n) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % n);
    } else if (e.key === 'ArrowUp' && n) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i <= 0 ? n - 1 : i - 1));
    } else if (e.key === 'Enter' && showList && active >= 0) {
      e.preventDefault();
      select(suggestions[active].name);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActive(-1);
    }
  };

  return (
    <div className="relative">
      {/* Rotating light border */}
      <div
        aria-hidden
        className="absolute inset-0 overflow-hidden rounded-[22px] shadow-2xl shadow-teal-950/70"
      >
        <div
          className="absolute left-1/2 top-1/2 h-[900px] w-[900px] -translate-x-1/2 -translate-y-1/2 animate-spin"
          style={{
            animationDuration: '5s',
            background:
              'conic-gradient(from 0deg, transparent 0 68%, rgba(94,234,212,.95) 84%, transparent 100%)',
          }}
        />
      </div>

      <div className="relative m-[1.5px] rounded-[20px] bg-slate-950/95 p-2.5 text-white backdrop-blur-xl">
        {onRentalTypeChange && (
          <div role="group" aria-label={t.rentalType} className="mb-2 flex flex-wrap gap-1.5 px-1 pt-0.5">
            {RENTAL_TYPE_KEYS.map((key) => {
              const on = (rentalType ?? 'any') === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onRentalTypeChange(key)}
                  className={`h-8 rounded-full px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 ${
                    on
                      ? 'bg-teal-500/25 text-teal-100 ring-1 ring-teal-400/50'
                      : 'text-white/60 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {t.types[key]}
                </button>
              );
            })}
          </div>
        )}

        <form role="search" onSubmit={onSubmit} className="flex flex-col gap-2 sm:flex-row">
          <div
            className="relative flex-1"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
            }}
          >
            <label htmlFor={`${listId}-input`} className="sr-only">
              {t.searchLabel}
            </label>
            <MapPin
              aria-hidden
              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-teal-400"
            />
            <Input
              ref={inputRef}
              id={`${listId}-input`}
              type="search"
              role="combobox"
              aria-expanded={showList}
              aria-controls={`${listId}-list`}
              aria-autocomplete="list"
              aria-activedescendant={showList && active >= 0 ? `${listId}-opt-${active}` : undefined}
              value={value}
              onChange={(e) => {
                onChange(e.target.value);
                setActive(-1);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={onKeyDown}
              placeholder={t.placeholder}
              enterKeyHint="search"
              autoComplete="off"
              className="h-12 rounded-xl border-0 bg-white/10 pl-11 pr-11 text-base text-white placeholder:text-white/50 focus-visible:ring-2 focus-visible:ring-teal-400 [&::-webkit-search-cancel-button]:hidden"
            />
            {value ? (
              <button
                type="button"
                aria-label={t.clear}
                onClick={() => {
                  onChange('');
                  inputRef.current?.focus();
                }}
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
              >
                <X aria-hidden className="h-4 w-4" />
              </button>
            ) : (
              <kbd
                aria-hidden
                className="pointer-events-none absolute right-3 top-1/2 hidden h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md border border-white/20 text-xs text-white/50 sm:inline-flex"
              >
                /
              </kbd>
            )}

            {showList && (
              <ul
                id={`${listId}-list`}
                role="listbox"
                aria-label={t.suggestions}
                className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-xl border border-white/15 bg-slate-900/95 py-1 shadow-2xl shadow-black/50 backdrop-blur-xl"
              >
                {suggestions.map((a, i) => (
                  <li
                    key={a.name}
                    id={`${listId}-opt-${i}`}
                    role="option"
                    aria-selected={i === active}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => select(a.name)}
                    className={`flex cursor-pointer items-center gap-3 px-3.5 py-2.5 text-sm ${
                      i === active ? 'bg-teal-500/20 text-white' : 'text-white/85'
                    }`}
                  >
                    <MapPin aria-hidden className="h-4 w-4 shrink-0 text-teal-400" />
                    <span className="flex-1">{labelOf(a)}</span>
                    {typeof a.count === 'number' && (
                      <span className="text-xs text-white/50">{t.homesN(a.count)}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            className="h-12 w-full rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 px-7 font-bold text-white shadow-lg shadow-teal-900/30 hover:from-teal-500 hover:to-emerald-500 active:scale-[0.97] sm:w-auto"
          >
            <Search aria-hidden className="mr-2 h-4 w-4" />
            {t.find}
          </Button>
        </form>

        {/* Popular areas */}
        <div
          aria-busy={isLoading}
          className="no-scrollbar mt-3 flex items-center gap-2 overflow-x-auto border-t border-white/10 px-1 pt-3 sm:flex-wrap sm:overflow-visible"
        >
          <span className="shrink-0 text-xs font-semibold text-teal-200">{t.popular}</span>
          {isLoading ? (
            [0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-7 w-20 shrink-0 rounded-full bg-white/10" />
            ))
          ) : (
            <ul className="flex gap-2 sm:flex-wrap">
              {areas.map((area) => (
                <li key={area.name}>
                  <button
                    type="button"
                    onClick={() => select(area.name)}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 text-xs font-medium text-white/90 transition-all hover:-translate-y-0.5 hover:bg-white/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 active:scale-95"
                  >
                    {labelOf(area)}
                    {isLive && typeof area.count === 'number' && (
                      <span className="text-white/50">({formatNum(area.count, lang)})</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
