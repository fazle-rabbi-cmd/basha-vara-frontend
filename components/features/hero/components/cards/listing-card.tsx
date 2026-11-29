'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { Building2 } from 'lucide-react';
import type { Locale } from '@/components/shared/language-provider';
import type { hero as HeroTranslations } from '@/i18n/en/hero';
import { formatBdt } from '../../utils';

export interface FeaturedListing {
  id: string | number;
  title: string;
  area?: string;
  priceBdt: number;
  beds?: number;
  imageUrl?: string;
  href?: string;
}

interface ListingCardProps {
  listings: FeaturedListing[];
  lang: Locale;
  t: typeof HeroTranslations;
}

const glass =
  'rounded-2xl border border-white/25 bg-white/15 shadow-2xl shadow-black/50 backdrop-blur-2xl';

export function ListingCard({ listings, lang, t }: ListingCardProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (listings.length < 2 || paused || reduce) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % listings.length), 5000);
    return () => clearInterval(id);
  }, [listings.length, paused, reduce]);

  const l = listings[index % listings.length];

  const body = (
    <div className={`${glass} w-56 p-3`}>
      <div className="mb-3 flex h-24 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-teal-400/40 to-emerald-500/20">
        {l.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={l.imageUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
        ) : (
          <Building2 className="h-9 w-9 text-teal-100/80" />
        )}
      </div>
      <p className="truncate text-sm font-semibold text-white">
        {l.title}
        {l.area ? ` · ${l.area}` : ''}
      </p>
      <div className="mt-1 flex items-center justify-between gap-2">
        <span className="text-sm font-bold text-teal-200">
          {formatBdt(l.priceBdt, lang)} {t.cards.perMonth}
        </span>
        {typeof l.beds === 'number' && (
          <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[11px] text-emerald-200">
            {t.cards.bed(l.beds)}
          </span>
        )}
      </div>
    </div>
  );

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={l.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.35 }}
        >
          {l.href ? (
            <Link
              href={l.href}
              className="block rounded-2xl transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
            >
              {body}
            </Link>
          ) : (
            body
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
