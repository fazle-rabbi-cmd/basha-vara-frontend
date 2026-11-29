'use client';

import { useRef, useEffect, type ReactNode } from 'react';
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';
import type { Locale } from '@/components/shared/language-provider';
import { formatNum } from '../../utils';

const EASE = [0.22, 1, 0.36, 1] as const;

/** Counts up once when scrolled into view */
export function CountUp({ to, lang }: { to: number; lang: Locale }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!inView || !el) return;
    if (reduce) {
      el.textContent = formatNum(to, lang);
      return;
    }
    const controls = animate(0, to, {
      duration: 1.6,
      ease: EASE,
      onUpdate: (v) => {
        el.textContent = formatNum(Math.round(v), lang);
      },
    });
    return () => controls.stop();
  }, [inView, to, reduce, lang]);

  return <span ref={ref}>{formatNum(0, lang)}</span>;
}

/** Button that leans toward the cursor */
export function Magnetic({ children }: { children: ReactNode }) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 300, damping: 18 });
  const sy = useSpring(y, { stiffness: 300, damping: 18 });

  return (
    <motion.div
      style={{ x: sx, y: sy }}
      className="shrink-0"
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return;
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - r.left - r.width / 2) * 0.22);
        y.set((e.clientY - r.top - r.height / 2) * 0.3);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

/** Floating card that parallaxes against the city */
export function Floating({
  mx,
  my,
  depth,
  delay,
  className,
  decorative = true,
  children,
}: {
  mx: MotionValue<number>;
  my: MotionValue<number>;
  depth: number;
  delay: number;
  className: string;
  decorative?: boolean;
  children: ReactNode;
}) {
  const x = useTransform(mx, [-1, 1], [-26 * depth, 26 * depth]);
  const y = useTransform(my, [-1, 1], [-18 * depth, 18 * depth]);

  return (
    <motion.div
      aria-hidden={decorative || undefined}
      style={{ x, y }}
      className={`absolute z-20 hidden sm:block ${className}`}
      initial={{ opacity: 0, scale: 0.88 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay, duration: 0.8, ease: EASE }}
    >
      <div
        className="hx-anim"
        style={{ animation: `hx-float ${5 + depth * 2}s ease-in-out ${delay}s infinite` }}
      >
        {children}
      </div>
    </motion.div>
  );
}

