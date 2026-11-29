'use client';

/**
 * CssCity — the SVG poster of the hero city.
 *
 * Renders the same seeded city as GlCity, projected through the same camera,
 * so it serves three jobs with one look:
 *  1. First paint (server-rendered, no JS, no three.js needed)
 *  2. Loading state while WebGL boots (it hands over mid-animation, seamlessly)
 *  3. Fallback when WebGL is unavailable, Save-Data is on, or the context is lost
 *
 * It stays alive on its own: buildings rise, traffic streaks flow, pins bob
 * and a search pulse ripples from the central tower. All motion is CSS
 * (compositor-friendly) and is disabled under prefers-reduced-motion.
 */

import { useEffect, useMemo, useRef } from 'react';
import {
  CAMERA,
  CITY,
  LAKE,
  RISE_DURATION,
  RISE_EASE_CSS,
  createProjector,
  getCityLayout,
  setCityEpoch,
  type Vec3,
} from './city-layout';

const STYLES = `
@keyframes cc-rise{from{transform:scaleY(.001);opacity:0}12%{opacity:1}to{transform:scaleY(1);opacity:1}}
@keyframes cc-flow{to{stroke-dashoffset:-260}}
@keyframes cc-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
@keyframes cc-pulse{from{transform:scale(.15);opacity:.9}to{transform:scale(1);opacity:0}}
@keyframes cc-blink{0%,70%,100%{opacity:.25}80%{opacity:1}}
@keyframes cc-in{from{opacity:0}to{opacity:1}}
.cc-b{transform-box:view-box;animation:cc-rise ${RISE_DURATION}s ${RISE_EASE_CSS} both}
.cc-flow{animation:cc-flow linear infinite}
.cc-bob{transform-box:fill-box;animation:cc-bob 3.2s ease-in-out infinite}
.cc-pulse{transform-box:fill-box;transform-origin:center;animation:cc-pulse 3.4s cubic-bezier(.2,.6,.3,1) infinite}
.cc-blink{animation:cc-blink 2.6s ease-in-out infinite}
.cc-in{animation:cc-in .8s ease-out both}
.city-anim{animation-play-state:var(--hx-play,running)!important}
@media (prefers-reduced-motion:reduce){.cc-b,.cc-flow,.cc-bob,.cc-pulse,.cc-blink,.cc-in{animation:none!important}}
`;

const r1 = (n: number) => Math.round(n * 10) / 10;
const pts = (list: Vec3[]) => list.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ');

/** Same light model as the WebGL building shader, flattened per face. */
function shade(nx: number, nz: number, height: number, top = false): string {
  if (top) return 'rgb(10,32,33)';
  const L = [-0.45, 0.75, 0.5];
  const len = Math.hypot(L[0], L[1], L[2]);
  const diff = Math.max((nx * L[0] + nz * L[2]) / len, 0);
  const t = Math.min(height / 9, 1);
  const base = [0.022 + (0.06 - 0.022) * t, 0.078 + (0.205 - 0.078) * t, 0.082 + (0.205 - 0.082) * t];
  const k = 0.5 + 0.55 * diff;
  return `rgb(${base.map((c) => Math.round(Math.min(c * k * 0.9, 1) * 255)).join(',')})`;
}

function useScene() {
  return useMemo(() => {
    const layout = getCityLayout();
    const P = createProjector(CAMERA.azimuth, CAMERA.elevation);
    const R = CITY.radius;
    const circle = (r: number, y: number, n = 96, cx = 0, cz = 0) =>
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        return P.project(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r);
      });

    const disc = pts(circle(R, 0));
    const discBottom = pts(circle(R * 0.985, -CITY.depth));
    const center = P.project(0, 0, 0);
    const glowC = P.project(0, -CITY.depth - 1.4, 0);

    // Lake band polygon (clipped to the disc by clipPath)
    const lakeTop: Vec3[] = [];
    const lakeBot: Vec3[] = [];
    for (let x = -R; x <= R + 0.01; x += 0.5) {
      const c = LAKE.centerX + Math.sin(x * LAKE.freq) * LAKE.amp;
      lakeTop.push(P.project(x, 0, c - LAKE.width / 2));
      lakeBot.push(P.project(x, 0, c + LAKE.width / 2));
    }
    const lake = pts([...lakeTop, ...lakeBot.reverse()]);

    // Streets and traffic lanes matching WebGL intersection
    const hwNS = CITY.avenueWidth / 2;
    const hwEW = CITY.streetWidth / 2;
    const streets: string[] = [];
    const lanes: { a: Vec3; b: Vec3; warm: boolean; dur: number; delay: number }[] = [];

    const halfNS = R * 0.95;
    streets.push(pts([P.project(-hwNS, 0, -halfNS), P.project(hwNS, 0, -halfNS), P.project(hwNS, 0, halfNS), P.project(-hwNS, 0, halfNS)]));

    const halfEW = R * 0.95;
    streets.push(pts([P.project(-halfEW, 0, -hwEW), P.project(halfEW, 0, -hwEW), P.project(halfEW, 0, hwEW), P.project(-halfEW, 0, hwEW)]));

    // Moving traffic light streaks
    lanes.push({ a: P.project(0.45, 0, halfNS), b: P.project(0.45, 0, -halfNS), warm: true, dur: 4.5, delay: 0 });
    lanes.push({ a: P.project(-0.45, 0, -halfNS), b: P.project(-0.45, 0, halfNS), warm: false, dur: 4.8, delay: -1.5 });
    lanes.push({ a: P.project(-halfEW, 0, -0.4), b: P.project(halfEW, 0, -0.4), warm: true, dur: 5.0, delay: -0.8 });
    lanes.push({ a: P.project(halfEW, 0, 0.4), b: P.project(-halfEW, 0, 0.4), warm: false, dur: 5.2, delay: -2.0 });

    // Buildings: visible faces only, painter-sorted far → near
    const eye = P.eye;
    const boxes = layout.boxes
      .map((b) => {
        const x0 = b.x - b.w / 2;
        const x1 = b.x + b.w / 2;
        const z0 = b.z - b.d / 2;
        const z1 = b.z + b.d / 2;
        const y0 = b.y;
        const y1 = b.y + b.h;
        const faces: { d: string; fill: string; side: boolean }[] = [];
        const quad = (a: Vec3[]) => pts(a);
        if (eye[0] > x1)
          faces.push({ d: quad([P.project(x1, y0, z0), P.project(x1, y0, z1), P.project(x1, y1, z1), P.project(x1, y1, z0)]), fill: shade(1, 0, y1), side: true });
        if (eye[0] < x0)
          faces.push({ d: quad([P.project(x0, y0, z0), P.project(x0, y0, z1), P.project(x0, y1, z1), P.project(x0, y1, z0)]), fill: shade(-1, 0, y1), side: true });
        if (eye[2] > z1)
          faces.push({ d: quad([P.project(x0, y0, z1), P.project(x1, y0, z1), P.project(x1, y1, z1), P.project(x0, y1, z1)]), fill: shade(0, 1, y1), side: true });
        if (eye[2] < z0)
          faces.push({ d: quad([P.project(x0, y0, z0), P.project(x1, y0, z0), P.project(x1, y1, z0), P.project(x0, y1, z0)]), fill: shade(0, -1, y1), side: true });
        faces.push({ d: quad([P.project(x0, y1, z0), P.project(x1, y1, z0), P.project(x1, y1, z1), P.project(x0, y1, z1)]), fill: shade(0, 0, 0, true), side: false });

        const base = P.project(b.x, y0, b.z);
        // Sort on the ground footprint, not the box centre — otherwise tall towers
        // jump ahead of nearer low-rises. Stacked tiers draw after their base.
        const depth = P.project(b.x, 0, b.z)[2] - b.y * 0.01;
        return { faces, origin: `${r1(base[0])}px ${r1(base[1])}px`, delay: b.delay, depth, variant: Math.floor(b.seed * 3) };
      })
      .sort((a, b) => b.depth - a.depth);

    const pins = layout.pins.map((p, i) => {
      const tip = P.project(p.x, p.roof + 0.55, p.z);
      const roof = P.project(p.x, p.roof, p.z);
      const scale = 1.05 / (tip[2] / CAMERA.distance);
      return { tip, roof, scale, delay: p.delay, i };
    });

    const beacons = layout.beacons.map(([x, y, z]) => P.project(x, y, z));
    const pulse = pts(circle(6.5, 0.02, 72));

    return { disc, discBottom, center, glowC, lake, streets, lanes, boxes, pins, beacons, pulse };
  }, []);
}

export function CssCity() {
  const s = useScene();
  const svgRef = useRef<SVGSVGElement>(null);

  // Register when the rise animation really started, so WebGL picks up from there
  useEffect(() => {
    const el = svgRef.current?.querySelector('.cc-b');
    const anim = el?.getAnimations?.()[0];
    const start = anim?.startTime;
    if (typeof start === 'number') setCityEpoch(start);
    else if (anim) setCityEpoch(performance.now() - ((anim.currentTime as number) ?? 0));
    else setCityEpoch(performance.now() - 60_000); // no animation (reduced motion): city is built
  }, []);

  return (
    <>
      <style>{STYLES}</style>
      <svg
        ref={svgRef}
        aria-hidden
        viewBox="0 0 1000 1000"
        preserveAspectRatio="xMidYMid meet"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <radialGradient id="cc-under" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="rgb(31,153,140)" stopOpacity=".5" />
            <stop offset="1" stopColor="rgb(31,153,140)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="cc-ground" gradientUnits="userSpaceOnUse" cx={s.center[0]} cy={s.center[1]} r="460">
            <stop offset="0" stopColor="#06201f" />
            <stop offset=".6" stopColor="#05191a" />
            <stop offset="1" stopColor="#030f10" />
          </radialGradient>
          <linearGradient id="cc-wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0d3836" />
            <stop offset="1" stopColor="#020a0b" />
          </linearGradient>
          {[0, 1, 2].map((v) => (
            <pattern key={v} id={`cc-win${v}`} width="7" height="9" patternUnits="userSpaceOnUse" patternTransform={`translate(${v * 3} ${v * 4})`}>
              <rect x="1.5" y="2.5" width="3.4" height="3.6" fill={v === 1 ? '#ffcf75' : '#8ff3e2'} opacity={v === 2 ? 0.55 : 0.75} />
            </pattern>
          ))}
          <clipPath id="cc-clip">
            <polygon points={s.disc} />
          </clipPath>
          <radialGradient id="cc-pinglow">
            <stop offset="0" stopColor="#5eead4" stopOpacity=".55" />
            <stop offset="1" stopColor="#5eead4" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="cc-red">
            <stop offset="0" stopColor="#ff5566" />
            <stop offset="1" stopColor="#ff5566" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="cc-pin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#5eead4" />
            <stop offset="1" stopColor="#0d9488" />
          </linearGradient>
          <symbol id="cc-pinshape" viewBox="0 0 256 320" overflow="visible">
            <path d="M128 296Q46 196 46 120A82 82 0 0 1 210 120Q210 196 128 296Z" fill="url(#cc-pin)" />
            <path d="M84 124 128 84 172 124M98 112v48h60v-48M119 160v-24h18v24" fill="none" stroke="#fff" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
          </symbol>
        </defs>

        <ellipse cx={s.glowC[0]} cy={s.glowC[1]} rx="560" ry="260" fill="url(#cc-under)" />

        {/* The disc */}
        <polygon points={s.discBottom} fill="url(#cc-wall)" />
        <polygon points={s.disc} fill="url(#cc-ground)" stroke="rgba(94,234,212,.75)" strokeWidth="1.6" />

        <g clipPath="url(#cc-clip)">
          <polygon points={s.lake} fill="#062a2f" stroke="rgba(94,234,212,.55)" strokeWidth="1.2" />
          {s.streets.map((d, i) => (
            <polygon key={i} points={d} fill="#0a1d1f" stroke="rgba(45,212,191,.12)" strokeWidth=".8" />
          ))}
          {s.lanes.map((l, i) => (
            <line
              key={i}
              className="cc-flow city-anim"
              x1={r1(l.a[0])}
              y1={r1(l.a[1])}
              x2={r1(l.b[0])}
              y2={r1(l.b[1])}
              stroke={l.warm ? '#ffe2a0' : '#ff5a6e'}
              strokeOpacity=".85"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray="16 114"
              style={{ animationDuration: `${l.dur}s`, animationDelay: `${l.delay}s` }}
            />
          ))}
          <polygon className="cc-pulse city-anim" points={s.pulse} fill="none" stroke="#5eead4" strokeWidth="2.4" />
        </g>

        {/* Buildings */}
        {s.boxes.map((b, i) => (
          <g key={i} className="cc-b city-anim" style={{ transformOrigin: b.origin, animationDelay: `${b.delay.toFixed(2)}s` }}>
            {b.faces.map((f, j) =>
              f.side ? (
                <g key={j}>
                  <polygon points={f.d} fill={f.fill} />
                  <polygon points={f.d} fill={`url(#cc-win${b.variant})`} opacity=".7" />
                </g>
              ) : (
                <polygon key={j} points={f.d} fill={f.fill} stroke="rgba(94,234,212,.7)" strokeWidth="1.1" />
              ),
            )}
          </g>
        ))}

        {/* Aviation lights */}
        {s.beacons.map(([x, y], i) => (
          <circle key={i} className="cc-blink city-anim" cx={r1(x)} cy={r1(y)} r="7" fill="url(#cc-red)" style={{ animationDelay: `${i * 0.37}s` }} />
        ))}

        {/* Home pins */}
        {s.pins.map((p) => {
          const w = 46 * p.scale;
          const h = 58 * p.scale;
          return (
            <g key={p.i} className="cc-in" style={{ animationDelay: `${p.delay.toFixed(2)}s` }}>
              <line x1={r1(p.roof[0])} y1={r1(p.roof[1])} x2={r1(p.tip[0])} y2={r1(p.tip[1])} stroke="#5eead4" strokeOpacity=".5" strokeWidth="1.5" />
              <ellipse cx={r1(p.roof[0])} cy={r1(p.roof[1])} rx={14 * p.scale} ry={6 * p.scale} fill="url(#cc-pinglow)" />
              <g className="cc-bob city-anim" style={{ animationDelay: `${-p.i * 0.5}s` }}>
                <use href="#cc-pinshape" x={r1(p.tip[0] - w / 2)} y={r1(p.tip[1] - h * 0.925)} width={r1(w)} height={r1(h)} />
              </g>
            </g>
          );
        })}
      </svg>
    </>
  );
}
