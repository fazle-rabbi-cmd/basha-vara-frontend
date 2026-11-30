'use client';

/**
 * Hero Section — Basha Vara
 *
 * - 3D WebGL cityscape (Three.js) with CSS fallback, framed as a "stage":
 *   soft radial mask (no hard crop), ambient glow, floor fog that melts into the section.
 * - Dynamic popular areas from backend
 * - Responsive mobile-first, full i18n (English/Bangla)
 *
 * Requires: npm i three && npm i -D @types/three
 */

import {
  animate,
  motion,
  MotionConfig,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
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
import { useLocale } from '@/components/shared/language-provider';
import { usePlatform } from '@/lib/platform/platform-context';
import { apiClient } from '@/lib/api-client';
import { useTranslations } from '@/i18n';
import type { Locale } from '@/components/shared/language-provider';
import { SearchCard } from './components/search/search-card';
import { CountUp } from './components/effects/effects';
import { CssCity } from './components/city/css-city';
import { GlCity } from './components/city/gl-city';

/* ────────────────────────────────────────────────────────────────────────────
 * Types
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
 * Constants
 * ──────────────────────────────────────────────────────────────────────────── */

const EASE = [0.22, 1, 0.36, 1] as const;

const BN_FONT =
  '"Hind Siliguri","Noto Sans Bengali","Kalpurush","Nirmala UI","Shonar Bangla",system-ui,sans-serif';

/** Below this, a "homes" counter hurts trust more than it helps ("2+ homes"). */
const MIN_HOMES_TO_SHOW = 50;

/** Edge-proof radial vignette: reaches 100% transparency at 48% radius, mathematically guaranteeing zero visible border lines on any screen or aspect ratio. */
const STAGE_MASK =
  'radial-gradient(ellipse 48% 48% at 50% 50%, #000 0%, #000 55%, rgba(0,0,0,0.8) 72%, rgba(0,0,0,0.25) 88%, transparent 100%)';

const HERO_CSS = `
@keyframes hx-rise{from{transform:scale3d(1,1,.001);opacity:0}to{transform:scale3d(1,1,1);opacity:1}}
@keyframes hx-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
@keyframes hx-pulse{0%,100%{opacity:.55}50%{opacity:.85}}
.hx-anim{animation-play-state:var(--hx-play,running)!important}
@media (prefers-reduced-motion:reduce){.hx-anim{animation:none!important}}
`;

/* ────────────────────────────────────────────────────────────────────────────
 * Hooks
 * ──────────────────────────────────────────────────────────────────────────── */

function usePopularAreas() {
  const [areas, setAreas] = useState<PopularArea[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiClient.public
      .getPopularAreas()
      .then((data) => active && setAreas(Array.isArray(data) ? data : []))
      .catch(() => active && setAreas([]))
      .finally(() => active && setIsLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return { areas, isLive: areas.length > 0, isLoading };
}

/* ────────────────────────────────────────────────────────────────────────────
 * City Stage — framing, lighting and blending around the 3D/CSS city
 * ──────────────────────────────────────────────────────────────────────────── */

interface CityStageProps {
  mx: ReturnType<typeof useSpring>;
  my: ReturnType<typeof useSpring>;
  visible: boolean;
  reduce: boolean;
}

function CityStage({ mx, my, visible, reduce }: CityStageProps) {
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

  return (
    <div
      aria-hidden
      className="relative mx-auto aspect-[4/3] w-full max-w-[420px] sm:max-w-[480px] md:max-w-[540px] lg:aspect-[6/5] lg:max-w-[620px] xl:max-w-[700px]"
    >
      {/* 1. Ambient glow behind the skyline */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div
          className="hx-anim absolute left-1/2 top-[38%] h-[70%] w-[85%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-teal-400/15 blur-[80px]"
          style={{ animation: reduce ? undefined : 'hx-pulse 8s ease-in-out infinite' }}
        />
        <div className="absolute left-1/2 top-[55%] h-[40%] w-[60%] -translate-x-1/2 rounded-full bg-emerald-300/10 blur-[60px]" />
      </div>

      {/* 2. The 3D city scene */}
      <div
        className="absolute inset-0"
        style={{ maskImage: STAGE_MASK, WebkitMaskImage: STAGE_MASK }}
      >
        {!cssGone && (
          <div
            className={`absolute inset-0 transition-opacity duration-700 ${
              gl === 'ready' ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <CssCity />
          </div>
        )}

        {gl !== 'failed' && (
          <div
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
          </div>
        )}
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
 * Hero Section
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

  const { locale: globalLocale } = useLocale();
  const lang = locale ?? globalLocale;
  const t = useTranslations().hero;
  const isBn = lang === 'bn';

  /* Pointer → parallax + spotlight */
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const mx = useSpring(px, { stiffness: 70, damping: 18 });
  const my = useSpring(py, { stiffness: 70, damping: 18 });
  const spotX = useMotionValue(900);
  const spotY = useMotionValue(220);
  const spotlight = useMotionTemplate`radial-gradient(520px circle at ${spotX}px ${spotY}px, rgba(45,212,191,.12), transparent 62%)`;

  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const copyY = useTransform(scrollYProgress, [0, 1], [0, -40]);
  const cityY = useTransform(scrollYProgress, [0, 1], [0, 60]);

  const totalHomes = useMemo(
    () => areas.reduce((sum, a) => sum + (a.count ?? 0), 0),
    [areas],
  );
  const showHomes = isLive && totalHomes >= MIN_HOMES_TO_SHOW;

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
        className="relative isolate overflow-hidden bg-gradient-to-b from-teal-950 via-[#06302d] to-slate-950 pb-3 pt-8 text-white sm:pt-10 lg:pb-5 lg:pt-14"
      >
        {/* Backdrop */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_0%,rgba(45,212,191,.12),transparent)]" />
          <motion.div className="absolute inset-0 hidden lg:block" style={{ background: spotlight }} />
        </div>

        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center gap-4 text-center lg:flex-row lg:items-center lg:gap-12 lg:text-left">
            {/* Copy + search */}
            <motion.div
              style={{ y: copyY }}
              className="relative z-10 w-full max-w-2xl flex-1 lg:max-w-xl"
            >
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, ease: EASE }}
              >
                <h1
                  id="hero-heading"
                  className={
                    isBn
                      ? 'text-balance text-4xl font-bold leading-[1.3] tracking-normal sm:text-5xl lg:text-6xl'
                      : 'text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl xl:text-7xl'
                  }
                >
                  <span className="bg-gradient-to-r from-white via-teal-50 to-teal-200 bg-clip-text text-transparent">
                    {t.headline.join(' ')}
                  </span>
                </h1>

                <p className="mx-auto mt-3 max-w-lg text-pretty text-base leading-relaxed text-white/70 sm:text-lg lg:mx-0">
                  {t.description}
                </p>
              </motion.div>

              <motion.div
                className="mt-6"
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
                className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 lg:justify-start"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.8, delay: 0.4 }}
              >
                {showHomes && (
                  <>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-bold tabular-nums text-white">
                        <CountUp to={totalHomes} lang={lang} />+
                      </span>
                      <span className="text-sm text-white/60">{t.homesStat}</span>
                    </div>
                    <div aria-hidden className="hidden h-6 w-px bg-white/15 sm:block" />
                  </>
                )}
                <ul className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm text-white/65 lg:justify-start">
                  {t.trust.map((label, i) => (
                    <li key={i} className="flex items-center gap-1.5">
                      <svg aria-hidden className="h-4 w-4 shrink-0 text-teal-400" fill="currentColor" viewBox="0 0 20 20">
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                          clipRule="evenodd"
                        />
                      </svg>
                      {label}
                    </li>
                  ))}
                </ul>
              </motion.div>
            </motion.div>

            {/* City */}
            <motion.div
              style={{ y: reduce ? 0 : cityY }}
              className="relative w-full flex-1"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1.1, ease: EASE, delay: 0.3 }}
            >
              <CityStage mx={mx} my={my} visible={visible} reduce={reduce} />
            </motion.div>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}