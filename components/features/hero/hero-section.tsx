'use client';

/**
 * Hero Section - The Future of Home Discovery
 *
 * A cinematic, immersive experience combining:
 * - 3D WebGL cityscape (Three.js) with CSS fallback
 * - Dynamic popular areas from backend
 * - Premium glassmorphism UI cards
 * - Advanced motion design with Framer Motion
 * - Responsive mobile-first design
 * - Full i18n support (English/Bangla)
 *
 * Requires: npm i three && npm i -D @types/three
 */

import {
  animate,
  AnimatePresence,
  motion,
  MotionConfig,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Building2 } from 'lucide-react';
import { useLocale } from '@/components/shared/language-provider';
import { usePlatform } from '@/lib/platform/platform-context';
import { apiClient } from '@/lib/api-client';
import { useTranslations } from '@/i18n';
import type { Locale } from '@/components/shared/language-provider';
import { SearchCard } from './components/search/search-card';
import { CountUp, Magnetic } from './components/effects/effects';
import { CssCity } from './components/city/css-city';
import { GlCity } from './components/city/gl-city';
import { formatBdt } from './utils';

/* ────────────────────────────────────────────────────────────────────────────
 * Type Definitions
 * ──────────────────────────────────────────────────────────────────────────── */

export interface HeroSectionProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: (e: FormEvent<HTMLFormElement>) => void;
  onAreaClick: (areaName: string) => void;
  rentalType?: string;
  onRentalTypeChange?: (value: string) => void;
  featuredListings?: Array<{
    id: string;
    title: string;
    area: string;
    priceBdt: number;
    beds?: number;
    imageUrl?: string;
    href: string;
  }>;
  /** @deprecated Use global useLocale() instead */
  locale?: Locale;
}

interface PopularArea {
  name: string;
  bn?: string;
  count?: number;
  views?: number;
  favourites?: number;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Constants & Configuration
 * ──────────────────────────────────────────────────────────────────────────── */

const EASE = [0.22, 1, 0.36, 1] as const;

const BN_FONT =
  '"Hind Siliguri","Noto Sans Bengali","Kalpurush","Nirmala UI","Shonar Bangla",system-ui,sans-serif';

/* Keyframes for CSS city animations */
const HERO_CSS = `
@keyframes hx-rise{from{transform:scale3d(1,1,.001);opacity:0}to{transform:scale3d(1,1,1);opacity:1}}
@keyframes hx-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
.hx-anim{animation-play-state:var(--hx-play,running)!important}
@media (prefers-reduced-motion:reduce){.hx-anim{animation:none!important}}
`;

/* ────────────────────────────────────────────────────────────────────────────
 * Custom Hooks
 * ──────────────────────────────────────────────────────────────────────────── */

function usePopularAreas() {
  const [liveAreas, setLiveAreas] = useState<PopularArea[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiClient.public
      .getPopularAreas()
      .then((data) => active && setLiveAreas(Array.isArray(data) ? data : []))
      .catch(() => active && setLiveAreas([]))
      .finally(() => active && setIsLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const isLive = liveAreas.length > 0;
  const areas = useMemo(() => {
    if (!isLive) return isLoading ? [] : [];
    return liveAreas;
  }, [isLive, isLoading, liveAreas]);

  return { areas, isLive, isLoading };
}

/* ────────────────────────────────────────────────────────────────────────────
 * Main Hero Section Component
 * ──────────────────────────────────────────────────────────────────────────── */

export function HeroSection({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onAreaClick,
  rentalType,
  onRentalTypeChange,
  locale,
}: HeroSectionProps) {
  const { triggerHaptic } = usePlatform();
  const { areas, isLive, isLoading } = usePopularAreas();
  const reduce = useReducedMotion() ?? false;
  const heroRef = useRef<HTMLElement>(null);
  const visible = useInView(heroRef, { margin: '120px' });

  /* Language (uses global locale context) */
  const { locale: globalLocale, setLocale: setGlobalLocale } = useLocale();
  const lang = locale ?? globalLocale;
  const translations = useTranslations();
  const t = translations.hero;

  /* Pointer state for spotlight effect */
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const mx = useSpring(px, { stiffness: 70, damping: 18 });
  const my = useSpring(py, { stiffness: 70, damping: 18 });
  const spotX = useMotionValue(900);
  const spotY = useMotionValue(220);
  const spotlight = useMotionTemplate`radial-gradient(520px circle at ${spotX}px ${spotY}px, rgba(45,212,191,.14), transparent 62%)`;

  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const copyY = useTransform(scrollYProgress, [0, 1], [0, -40]);

  /* WebGL lifecycle: CSS city first, crossfade to WebGL when ready, fall back on failure */
  const [gl, setGl] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [cssGone, setCssGone] = useState(false);
  useEffect(() => {
    if (gl !== 'ready') return;
    const id = setTimeout(() => setCssGone(true), 900);
    return () => clearTimeout(id);
  }, [gl]);
  const handleGlReady = useCallback(() => setGl('ready'), []);
  const handleGlFail = useCallback(() => {
    setGl('failed');
    setCssGone(false);
  }, []);

  const totalHomes = useMemo(
    () => (isLive ? areas.reduce((sum, a) => sum + (a.count ?? 0), 0) : 0),
    [areas, isLive],
  );

  /* Idle sway: the city breathes when nobody is moving a mouse */
  const idle = useRef<ReturnType<typeof animate> | null>(null);
  const startIdle = useCallback(() => {
    if (reduce) return;
    idle.current?.stop();
    idle.current = animate(px, [0, 0.35, 0, -0.35, 0], {
      duration: 14,
      ease: 'easeInOut',
      repeat: Infinity,
    });
  }, [px, reduce]);

  useEffect(() => {
    startIdle();
    return () => idle.current?.stop();
  }, [startIdle]);

  const handlePointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || reduce) return;
    idle.current?.stop();
    const r = e.currentTarget.getBoundingClientRect();
    px.set(((e.clientX - r.left) / r.width) * 2 - 1);
    py.set(((e.clientY - r.top) / r.height) * 2 - 1);
    spotX.set(e.clientX - r.left);
    spotY.set(e.clientY - r.top);
  };

  const handlePointerLeave = () => {
    py.set(0);
    startIdle();
  };

  const handleAreaSelect = (name: string) => {
    triggerHaptic();
    onAreaClick(name);
  };

  const isBn = lang === 'bn';

  return (
    <MotionConfig reducedMotion="user">
      <style>{HERO_CSS}</style>
      <section
        ref={heroRef}
        lang={lang}
        aria-labelledby="hero-heading"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={
          {
            '--hx-play': visible ? 'running' : 'paused',
            fontFamily: isBn ? BN_FONT : undefined,
          } as CSSProperties
        }
        className="relative isolate overflow-hidden bg-gradient-to-b from-teal-950 via-[#06302d] to-slate-950 px-4 pt-20 text-white sm:px-6 sm:pt-24 lg:px-8 lg:pt-28"
      >
        {/* Backdrop: simple, elegant */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-teal-950/50 via-transparent to-slate-950/50" />
          <motion.div className="absolute inset-0" style={{ background: spotlight }} />
        </div>

        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center gap-8 text-center lg:flex-row lg:gap-12 lg:text-left">
            {/* Copy + search */}
            <motion.div style={{ y: copyY }} className="relative z-10 max-w-2xl flex-1">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, ease: EASE }}
              >
                <h1
                  id="hero-heading"
                  className={
                    isBn
                      ? 'text-4xl font-bold leading-[1.3] tracking-normal sm:text-5xl lg:text-6xl'
                      : 'text-4xl font-black leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl xl:text-7xl'
                  }
                >
                  <span className="bg-gradient-to-r from-white via-teal-100 to-teal-200 bg-clip-text text-transparent">
                    {t.headline.join(' ')}
                  </span>
                </h1>

                <p className="mt-6 max-w-lg text-pretty text-base leading-relaxed text-white/70 sm:text-lg">
                  {t.description}
                </p>
              </motion.div>

              <motion.div
                className="mt-8"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, ease: EASE, delay: 0.2 }}
              >
                <SearchCard
                  value={searchQuery}
                  onChange={onSearchChange}
                  onSubmit={onSearchSubmit}
                  onAreaSelect={handleAreaSelect}
                  areas={areas}
                  isLive={isLive}
                  isLoading={isLoading}
                  rentalType={rentalType}
                  onRentalTypeChange={onRentalTypeChange}
                  lang={lang}
                  t={t}
                />
              </motion.div>

              {/* Trust indicators */}
              <motion.div
                className="mt-8 flex flex-wrap items-center justify-center gap-6 lg:justify-start"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.8, delay: 0.4 }}
              >
                {totalHomes > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-bold text-white">
                      <CountUp to={totalHomes} lang={lang} />+
                    </span>
                    <span className="text-sm text-white/60">{t.homesStat}</span>
                  </div>
                )}
                <div className="h-6 w-px bg-white/20" />
                <div className="flex flex-wrap gap-4 text-sm text-white/60">
                  {t.trust.map((label, i) => (
                    <span key={i} className="flex items-center gap-1.5">
                      <svg className="h-4 w-4 text-teal-400" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                      {label}
                    </span>
                  ))}
                </div>
              </motion.div>
            </motion.div>

            {/* City visualization */}
            <motion.div
              className="relative flex-1"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1, ease: EASE, delay: 0.3 }}
            >
              <div className="relative mx-auto h-[360px] w-full max-w-[540px] sm:h-[460px] sm:max-w-[600px] lg:h-[560px] lg:max-w-[680px] xl:h-[620px] xl:max-w-[760px]">
                {!cssGone && (
                  <div
                    aria-hidden
                    className={`absolute inset-0 transition-opacity duration-700 ${
                      gl === 'ready' ? 'opacity-0' : 'opacity-100'
                    }`}
                  >
                    <CssCity />
                  </div>
                )}

                {gl !== 'failed' && (
                  <motion.div
                    aria-hidden
                    className={`absolute inset-0 transition-opacity duration-700 ${
                      gl === 'ready' ? 'opacity-100' : 'opacity-0'
                    }`}
                  >
                    <GlCity
                      mx={mx}
                      my={my}
                      active={visible}
                      reduce={reduce}
                      onReady={handleGlReady}
                      onFail={handleGlFail}
                    />
                  </motion.div>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}
