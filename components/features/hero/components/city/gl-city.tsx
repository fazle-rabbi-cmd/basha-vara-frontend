'use client';

/**
 * GlCity — World-Class Photorealistic Architectural Visualization (Three.js / WebGL).
 *
 * Cinematic Blue-Hour / Dusk Metropolitan Residential Visualization:
 * - Real architectural PBR materials: limestone, travertine, bronze anodized aluminum,
 *   reflective curtain wall glass, and warm 2700K interior residential illumination.
 * - Multi-tiered articulated building geometries with realistic parapets, cantilevered
 *   glass balconies, mechanical HVAC penthouses, and aviation hazard beacons.
 * - Continuous, seamless ground plane with radial alpha falloff: completely eliminates
 *   the artificial circular platform, visible outlines, and harsh black shadows.
 * - Soft physically based contact shadows (PCFSoftShadowMap with normal bias).
 * - Rich urban streetscapes: asphalt roads with thermoplastic lane markings, pedestrian
 *   crosswalks, granite stone sidewalks, warm LED streetlamps, lush trees, and vehicles.
 * - Performance optimized: 60 FPS, draw call minimization, adaptive DPR, clean resource disposal.
 */

import { useEffect, useRef } from 'react';
import type { MotionValue } from 'motion/react';
import * as THREE from 'three';
import {
  CAMERA,
  CITY,
  RISE_DURATION,
  cameraPosition,
  getCityEpoch,
  getCityLayout,
  type Box,
  type Pin,
  type PersonItem,
  type VehicleRoute,
} from './city-layout';
import { CITY_FRAME_SCALE } from './css-city';

interface GlOptions {
  mx: MotionValue<number>;
  my: MotionValue<number>;
  isActive: () => boolean;
  reduce: boolean;
  onReady?: () => void;
  onFail?: () => void;
}

export interface GlCityProps {
  mx: MotionValue<number>;
  my: MotionValue<number>;
  active?: boolean;
  reduce?: boolean;
  onReady?: () => void;
  onFail?: () => void;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Design Tokens & Architectural Materials
 * ──────────────────────────────────────────────────────────────────────────── */

const PALETTE = {
  fog: 0x062828,
  groundCore: 0x08181b,
  asphalt: 0x12171b,
  sidewalk: 0x1c2b30,
  roof: 0x162126,
  parapet: 0x1f2e34,
  metalDark: 0x1e272e,
  metalBronze: 0x2d3748,
  accentCopper: 0xb48c56,
  wood: 0x6e4726,
  glassRailing: 0x2dd4bf,
  canopyGreen: 0x265338,
  canopyOlive: 0x366344,
  canopyAccent: 0xd97706,
  trunk: 0x3e2b1f,
} as const;

/** World units covered by one facade texture tile. */
const FACADE_TILE = 3.2;

interface FacadeTheme {
  wall: string;
  column: string;
  slab: string;
  frame: string;
  glass: string;
  accent: string;
  litRatio: number;
  roughness: number;
  metalness: number;
}

const THEMES: Record<string, FacadeTheme> = {
  hero: {
    wall: '#111827',
    column: '#1f2937',
    slab: '#374151',
    frame: '#0f172a',
    glass: '#0a1d22',
    accent: '#d4af37',
    litRatio: 0.8,
    roughness: 0.3,
    metalness: 0.35,
  },
  lobby: {
    wall: '#0f172a',
    column: '#1e293b',
    slab: '#334155',
    frame: '#090d16',
    glass: '#0a1d22',
    accent: '#d4af37',
    litRatio: 0.95,
    roughness: 0.2,
    metalness: 0.4,
  },
  nordic: {
    wall: '#1e293b',
    column: '#334155',
    slab: '#cbd5e1',
    frame: '#0f172a',
    glass: '#081c22',
    accent: '#38bdf8',
    litRatio: 0.72,
    roughness: 0.45,
    metalness: 0.1,
  },
  boutique: {
    wall: '#0c2024',
    column: '#15333a',
    slab: '#334155',
    frame: '#061316',
    glass: '#061a1f',
    accent: '#38bdf8',
    litRatio: 0.75,
    roughness: 0.18,
    metalness: 0.5,
  },
  terrace: {
    wall: '#1e293b',
    column: '#334155',
    slab: '#64748b',
    frame: '#0f172a',
    glass: '#0a1d22',
    accent: '#b45309',
    litRatio: 0.68,
    roughness: 0.4,
    metalness: 0.15,
  },
  townhouse: {
    wall: '#1c1917',
    column: '#44403c',
    slab: '#e2e8f0',
    frame: '#0c0a09',
    glass: '#0a1d22',
    accent: '#f59e0b',
    litRatio: 0.65,
    roughness: 0.55,
    metalness: 0.08,
  },
  context: {
    wall: '#1e293b',
    column: '#334155',
    slab: '#475569',
    frame: '#0f172a',
    glass: '#081c22',
    accent: '#94a3b8',
    litRatio: 0.55,
    roughness: 0.5,
    metalness: 0.15,
  },
};

const WARM_LIGHTS = [
  '#fef08a',
  '#fde047',
  '#fed7aa',
  '#fcd34d',
  '#ffedd5',
  '#fbbf24',
];

/* ────────────────────────────────────────────────────────────────────────────
 * Canvas Utilities & PRNG
 * ──────────────────────────────────────────────────────────────────────────── */

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

function makeCanvas(w: number, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d')! };
}

function toTexture(c: HTMLCanvasElement, repeat = true) {
  const tex = new THREE.CanvasTexture(c);
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Re-maps a BoxGeometry's UVs to world scale so architectural windows
 * maintain a constant physical size regardless of building dimensions.
 */
function worldScaleBoxUVs(geo: THREE.BoxGeometry, w: number, h: number, d: number, offsetU: number) {
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const dims: [number, number][] = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * (dims[f][0] / FACADE_TILE) + offsetU, uv.getY(i) * (dims[f][1] / FACADE_TILE));
    }
  }
  uv.needsUpdate = true;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Procedural PBR Architectural Textures
 * ──────────────────────────────────────────────────────────────────────────── */

/**
 * Realistic architectural facade: structural column fins, floor slabs,
 * deep-set window sashes, and warm residential interior illumination at dusk.
 */
function createFacadeTextures(type: string) {
  const theme = THEMES[type] ?? THEMES.context;
  const isLobby = type === 'lobby';
  const S = 512;
  const N = isLobby ? 4 : 8; // Lobbies have double-height grand glass bays
  const cell = S / N;
  const { c, g } = makeCanvas(S);
  const { c: ec, g: eg } = makeCanvas(S);
  const rand = seeded(hash(type) + 42);

  // 1. Base facade wall
  g.fillStyle = theme.wall;
  g.fillRect(0, 0, S, S);
  eg.fillStyle = '#000000';
  eg.fillRect(0, 0, S, S);

  for (let r = 0; r < N; r++) {
    // Floor slab beam
    const ySlab = r * cell;
    g.fillStyle = theme.slab;
    g.fillRect(0, ySlab, S, isLobby ? 8 : 6);
    // Slab shadow groove
    g.fillStyle = 'rgba(0, 0, 0, 0.5)';
    g.fillRect(0, ySlab + (isLobby ? 8 : 6), S, 2);

    for (let col = 0; col < N; col++) {
      const colW = isLobby ? 12 : 7;
      const x = col * cell + colW + 2;
      const y = r * cell + (isLobby ? 14 : 12);
      const w = cell - colW - 6;
      const h = cell - (isLobby ? 22 : 18);

      // Vertical structural column / mullion
      g.fillStyle = theme.column;
      g.fillRect(col * cell, r * cell, colW, cell);

      // Window outer frame
      g.fillStyle = theme.frame;
      g.fillRect(x - 2, y - 2, w + 4, h + 4);

      // Reflective glass pane
      g.fillStyle = theme.glass;
      g.fillRect(x, y, w, h);

      // Interior warm lighting (residential occupancy at dusk / illuminated lobby)
      const isLit = isLobby ? rand() < 0.95 : rand() < theme.litRatio;
      if (isLit) {
        const warm = WARM_LIGHTS[Math.floor(rand() * WARM_LIGHTS.length)];
        const intensity = isLobby ? 0.95 : 0.65 + rand() * 0.35;

        // Downlight gradient: brighter near the ceiling of the room
        const grad = eg.createLinearGradient(0, y, 0, y + h);
        grad.addColorStop(0, warm);
        grad.addColorStop(0.7, warm);
        grad.addColorStop(1, '#ea580c');
        eg.fillStyle = grad;
        eg.globalAlpha = intensity;
        eg.fillRect(x, y, w, h);
        eg.globalAlpha = 1.0;

        // Glass surface tint
        g.fillStyle = warm;
        g.globalAlpha = 0.5 * intensity;
        g.fillRect(x, y, w, h);
        g.globalAlpha = 1.0;

        // Sheer curtains / horizontal blinds silhouette (apartments only)
        if (!isLobby && rand() < 0.35) {
          eg.fillStyle = 'rgba(0, 0, 0, 0.45)';
          eg.fillRect(x, y, w, h * (0.2 + rand() * 0.35));
        }
      } else {
        // Unlit window: subtle cool twilight sky reflection
        const skyRef = g.createLinearGradient(x, y, x, y + h);
        skyRef.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
        skyRef.addColorStop(1, 'rgba(15, 43, 48, 0.08)');
        g.fillStyle = skyRef;
        g.fillRect(x, y, w, h);
      }

      // Vertical window sash divider
      g.fillStyle = theme.frame;
      g.fillRect(x + w / 2 - 1, y, 2, h);
      if (isLobby) {
        // Grand lobby entrance revolving door & portal lines
        g.fillStyle = '#d4af37';
        g.fillRect(x + w / 2 - 1, y, 2, h);
        g.fillRect(x + w * 0.25, y, 1.5, h);
        g.fillRect(x + w * 0.75, y, 1.5, h);
      }
    }
  }

  const map = toTexture(c);
  const emissive = toTexture(ec);
  return { map, emissive };
}

/**
 * Natural, borderless urban ground: dark asphalt avenues, thermoplastic road markings,
 * pedestrian crosswalks, concrete sidewalks, and a smooth radial alpha falloff that
 * melts seamlessly into the dark teal hero section background with ZERO visible edges.
 */
function createUrbanGroundTexture(): THREE.CanvasTexture {
  const S = 1024;
  const { c, g } = makeCanvas(S);
  const center = S / 2;

  // 1. Fully transparent base: the hero section background shines through seamlessly everywhere
  g.clearRect(0, 0, S, S);

  // 2. Pedestrian plazas and landscaped courtyards around building quadrants
  const quadSize = 140;
  const quadOffset = 36;
  g.fillStyle = '#0a1d22';
  // North-West courtyard
  g.fillRect(center - quadOffset - quadSize, center - quadOffset - quadSize, quadSize, quadSize);
  // North-East hero plaza
  g.fillRect(center + quadOffset, center - quadOffset - quadSize, quadSize, quadSize);
  // South-West waterfront terrace promenade
  g.fillRect(center - quadOffset - quadSize, center + quadOffset, quadSize, quadSize);
  // South-East garden mews lane
  g.fillRect(center + quadOffset, center + quadOffset, quadSize, quadSize);

  // 3. North-South Avenue & East-West Street corridors
  const avWidthPx = 76;
  const stWidthPx = 64;
  const swWidthPx = 28;

  // Asphalt roadways
  g.fillStyle = '#0c1a1e';
  g.fillRect(center - avWidthPx / 2, 0, avWidthPx, S);
  g.fillRect(0, center - stWidthPx / 2, S, stWidthPx);

  // Sidewalks flanking avenues
  g.fillStyle = '#14272e';
  g.fillRect(center - avWidthPx / 2 - swWidthPx, 0, swWidthPx, S);
  g.fillRect(center + avWidthPx / 2, 0, swWidthPx, S);
  g.fillRect(0, center - stWidthPx / 2 - swWidthPx, S, swWidthPx);
  g.fillRect(0, center + stWidthPx / 2, S, swWidthPx);

  // Sidewalk curbs
  g.fillStyle = '#1e3840';
  g.fillRect(center - avWidthPx / 2 - 2, 0, 2, S);
  g.fillRect(center + avWidthPx / 2, 0, 2, S);
  g.fillRect(0, center - stWidthPx / 2 - 2, S, 2);
  g.fillRect(0, center + stWidthPx / 2, S, 2);

  // Double solid yellow centerlines
  g.strokeStyle = '#f59e0b';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(center - 3, 0);
  g.lineTo(center - 3, S);
  g.moveTo(center + 3, 0);
  g.lineTo(center + 3, S);
  g.moveTo(0, center - 3);
  g.lineTo(S, center - 3);
  g.moveTo(0, center + 3);
  g.lineTo(S, center + 3);
  g.stroke();

  // Dashed white lane dividers
  g.strokeStyle = 'rgba(248, 250, 252, 0.4)';
  g.lineWidth = 2.5;
  g.setLineDash([16, 28]);
  g.beginPath();
  g.moveTo(center - avWidthPx * 0.28, 0);
  g.lineTo(center - avWidthPx * 0.28, S);
  g.moveTo(center + avWidthPx * 0.28, 0);
  g.lineTo(center + avWidthPx * 0.28, S);
  g.moveTo(0, center - stWidthPx * 0.28);
  g.lineTo(S, center - stWidthPx * 0.28);
  g.moveTo(0, center + stWidthPx * 0.28);
  g.lineTo(S, center + stWidthPx * 0.28);
  g.stroke();
  g.setLineDash([]);

  // Pedestrian Zebra Crosswalks at the intersection
  g.fillStyle = 'rgba(255, 255, 255, 0.85)';
  const crossOffset = avWidthPx * 0.75;
  for (let dy = -crossOffset - 24; dy <= -crossOffset; dy += 6) {
    g.fillRect(center - avWidthPx * 0.42, center + dy, avWidthPx * 0.84, 3.5);
  }
  for (let dy = crossOffset; dy <= crossOffset + 24; dy += 6) {
    g.fillRect(center - avWidthPx * 0.42, center + dy, avWidthPx * 0.84, 3.5);
  }
  for (let dx = -crossOffset - 24; dx <= -crossOffset; dx += 6) {
    g.fillRect(center + dx, center - stWidthPx * 0.42, 3.5, stWidthPx * 0.84);
  }
  for (let dx = crossOffset; dx <= crossOffset + 24; dx += 6) {
    g.fillRect(center + dx, center - stWidthPx * 0.42, 3.5, stWidthPx * 0.84);
  }

  // 4. Smooth Radial Alpha Falloff: roads & plazas smoothly dissolve to 0 alpha well before plane edges
  const imgData = g.getImageData(0, 0, S, S);
  const data = imgData.data;
  const maxR = S * 0.42; // 430px from center (radius 10.0 world units on 24m plane)
  const innerR = S * 0.22; // 225px from center

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const idx = (y * S + x) * 4;
      const alpha = data[idx + 3];
      if (alpha === 0) continue; // Skip untouched transparent pixels

      const dx = x - center;
      const dy = y - center;
      const dist = Math.hypot(dx, dy);

      if (dist > maxR) {
        data[idx + 3] = 0;
      } else if (dist > innerR) {
        const t = (dist - innerR) / (maxR - innerR);
        const smooth = 1 - (t * t * (3 - 2 * t));
        data[idx + 3] = Math.round(alpha * smooth);
      }
    }
  }
  g.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft downward light puddle texture for streetlamps. */
function createLightPoolTexture(): THREE.CanvasTexture {
  const S = 128;
  const { c, g } = makeCanvas(S);
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(255, 215, 150, 0.85)');
  grad.addColorStop(0.35, 'rgba(255, 180, 90, 0.35)');
  grad.addColorStop(0.7, 'rgba(255, 140, 50, 0.08)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  return toTexture(c, false);
}

/** Luxury property pin sprite with clean vector geometry and teal glow. */
function createPinSpriteTexture(): THREE.CanvasTexture {
  const { c, g } = makeCanvas(128, 160);

  const drawPin = () => {
    g.beginPath();
    g.moveTo(64, 152);
    g.quadraticCurveTo(18, 100, 18, 58);
    g.arc(64, 58, 44, Math.PI, 0);
    g.quadraticCurveTo(110, 100, 64, 152);
    g.closePath();
  };

  g.shadowColor = 'rgba(20, 184, 166, 0.8)';
  g.shadowBlur = 18;
  const grad = g.createLinearGradient(0, 14, 0, 152);
  grad.addColorStop(0, '#5eead4');
  grad.addColorStop(1, '#0f766e');
  drawPin();
  g.fillStyle = grad;
  g.fill();
  g.shadowBlur = 0;

  // Crisp white architectural house icon
  g.strokeStyle = '#ffffff';
  g.lineWidth = 5.5;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(42, 62);
  g.lineTo(64, 40);
  g.lineTo(86, 62);
  g.moveTo(48, 56);
  g.lineTo(48, 80);
  g.lineTo(80, 80);
  g.lineTo(80, 56);
  g.moveTo(59, 80);
  g.lineTo(59, 66);
  g.lineTo(69, 66);
  g.lineTo(69, 80);
  g.stroke();

  return toTexture(c, false);
}

/* ────────────────────────────────────────────────────────────────────────────
 * Three.js Scene Builder
 * ──────────────────────────────────────────────────────────────────────────── */

function buildCityScene(host: HTMLElement, options: GlOptions): () => void {
  const layout = getCityLayout();
  const textures: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T) => (textures.push(t), t);

  /* WebGL Renderer */
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
    stencil: false,
  });

  let dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;position:absolute;inset:0;';
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  // Atmospheric depth fog that dissolves distant buildings into the hero dark teal
  scene.fog = new THREE.Fog(PALETTE.fog, 42, 85);
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.5, 140);

  /* ──────────────────────────────────────────────────────────────────────────
   * Cinematic Dusk / Blue-Hour Lighting
   * ────────────────────────────────────────────────────────────────────────── */
  // Ambient skylight fill
  scene.add(new THREE.HemisphereLight(0x28545e, 0x081c20, 1.25));

  // Sun Key Light: Warm low-angle golden dusk sunlight casting soft architectural shadows
  const sunKey = new THREE.DirectionalLight(0xffdfb8, 2.2);
  sunKey.position.set(-20, 26, 15);
  sunKey.castShadow = true;
  sunKey.shadow.mapSize.set(2048, 2048);
  sunKey.shadow.camera.near = 2;
  sunKey.shadow.camera.far = 90;
  const sExtent = 18;
  Object.assign(sunKey.shadow.camera, {
    left: -sExtent,
    right: sExtent,
    top: sExtent,
    bottom: -sExtent,
  });
  sunKey.shadow.bias = -0.00015;
  sunKey.shadow.normalBias = 0.025;
  sunKey.shadow.radius = 2.5;
  scene.add(sunKey);

  // Cool twilight blue-hour ambient fill from opposite side
  const skyFill = new THREE.DirectionalLight(0x38bdf8, 0.65);
  skyFill.position.set(18, 14, -18);
  scene.add(skyFill);

  // Subtle signature Basha Vara teal edge rim light
  const tealRim = new THREE.DirectionalLight(0x14b8a6, 0.7);
  tealRim.position.set(14, 18, 22);
  scene.add(tealRim);

  /* ──────────────────────────────────────────────────────────────────────────
   * Seamless Ground & Soft Contact Shadow Pipeline
   * (Completely eliminates circular platform, visible boundaries & harsh shadows)
   * ────────────────────────────────────────────────────────────────────────── */
  const groundTex = track(createUrbanGroundTexture());
  groundTex.anisotropy = aniso;

  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    transparent: true,
    roughness: 0.85,
    metalness: 0.08,
  });

  const groundMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24).rotateX(-Math.PI / 2),
    groundMat,
  );
  groundMesh.position.y = 0;
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  // Dedicated Soft Contact Shadow Receiver
  const shadowMat = new THREE.ShadowMaterial({
    opacity: 0.32,
    transparent: true,
  });
  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 22).rotateX(-Math.PI / 2),
    shadowMat,
  );
  shadowMesh.position.y = 0.002;
  shadowMesh.receiveShadow = true;
  scene.add(shadowMesh);

  /* ──────────────────────────────────────────────────────────────────────────
   * Architectural Materials & PBR Caching
   * ────────────────────────────────────────────────────────────────────────── */
  const roofMat = new THREE.MeshStandardMaterial({
    color: PALETTE.roof,
    roughness: 0.85,
    metalness: 0.1,
  });
  const parapetMat = new THREE.MeshStandardMaterial({
    color: PALETTE.parapet,
    roughness: 0.75,
    metalness: 0.15,
  });
  const metalDarkMat = new THREE.MeshStandardMaterial({
    color: PALETTE.metalDark,
    roughness: 0.35,
    metalness: 0.7,
  });
  const metalBronzeMat = new THREE.MeshStandardMaterial({
    color: PALETTE.metalBronze,
    roughness: 0.3,
    metalness: 0.65,
  });
  const woodPergolaMat = new THREE.MeshStandardMaterial({
    color: PALETTE.wood,
    roughness: 0.65,
    metalness: 0.05,
  });
  const glassRailingMat = new THREE.MeshStandardMaterial({
    color: PALETTE.glassRailing,
    transparent: true,
    opacity: 0.38,
    roughness: 0.15,
    metalness: 0.2,
  });

  const facadeCache = new Map<string, THREE.MeshStandardMaterial>();
  const facadeFor = (type: string) => {
    const k = THEMES[type] ? type : 'context';
    let m = facadeCache.get(k);
    if (!m) {
      const theme = THEMES[k] ?? THEMES.context;
      const { map, emissive } = createFacadeTextures(k);
      map.anisotropy = aniso;
      track(map);
      track(emissive);
      m = new THREE.MeshStandardMaterial({
        map,
        emissiveMap: emissive,
        emissive: 0xffffff,
        emissiveIntensity: 1.45,
        roughness: theme.roughness,
        metalness: theme.metalness,
      });
      facadeCache.set(k, m);
    }
    return m;
  };

  /* ──────────────────────────────────────────────────────────────────────────
   * Architectural Residential Buildings with Parapets & Mechanical Crowns
   * ────────────────────────────────────────────────────────────────────────── */
  const animatedBuildings: {
    mesh: THREE.Mesh;
    box: Box;
    tops: THREE.Object3D[];
  }[] = [];

  layout.boxes.forEach((b: Box) => {
    const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
    worldScaleBoxUVs(geo, b.w, b.h, b.d, Math.floor((b.seed ?? 0) * 8) / 8);
    geo.translate(0, b.h / 2, 0); // bottom pivot -> scales upward

    const sideMat = b.id === 'hero-lobby' ? facadeFor('lobby') : facadeFor(b.buildingType);
    const mesh = new THREE.Mesh(geo, [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat]);
    mesh.position.set(b.x, b.y, b.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const tops: THREE.Object3D[] = [];

    // 1. Raised Roof Parapet Trim (prevents buildings from looking like flat boxes)
    const parapetH = 0.12;
    const parapetT = 0.08;
    const parapetGeoN = new THREE.BoxGeometry(b.w, parapetH, parapetT);
    parapetGeoN.translate(0, parapetH / 2, 0);
    const parapetGeoE = new THREE.BoxGeometry(parapetT, parapetH, b.d);
    parapetGeoE.translate(0, parapetH / 2, 0);

    const pNorth = new THREE.Mesh(parapetGeoN, parapetMat);
    pNorth.position.set(0, b.h, -b.d / 2 + parapetT / 2);
    mesh.add(pNorth);
    tops.push(pNorth);

    const pSouth = new THREE.Mesh(parapetGeoN, parapetMat);
    pSouth.position.set(0, b.h, b.d / 2 - parapetT / 2);
    mesh.add(pSouth);
    tops.push(pSouth);

    const pEast = new THREE.Mesh(parapetGeoE, parapetMat);
    pEast.position.set(b.w / 2 - parapetT / 2, b.h, 0);
    mesh.add(pEast);
    tops.push(pEast);

    const pWest = new THREE.Mesh(parapetGeoE, parapetMat);
    pWest.position.set(-b.w / 2 + parapetT / 2, b.h, 0);
    mesh.add(pWest);
    tops.push(pWest);

    // 2. Rooftop Architectural Details: Pergolas, HVAC Chillers & Elevator Overruns
    if (b.hasPergola) {
      // Luxury Sky Lounge Pergola
      const pg = new THREE.BoxGeometry(b.w * 0.8, 0.08, b.d * 0.8);
      pg.translate(0, 0.45, 0);
      const pergola = new THREE.Mesh(pg, woodPergolaMat);
      pergola.position.y = b.h;
      pergola.castShadow = true;
      mesh.add(pergola);
      tops.push(pergola);

      // Slender Antenna Mast with Obstruction Hazard Beacon
      const mastGeo = new THREE.CylinderGeometry(0.02, 0.04, 1.2, 6);
      mastGeo.translate(0, 0.6, 0);
      const mast = new THREE.Mesh(mastGeo, metalDarkMat);
      mast.position.set(b.w * 0.25, b.h, -b.d * 0.25);
      mesh.add(mast);
      tops.push(mast);

      const beaconGeo = new THREE.SphereGeometry(0.04, 8, 8);
      const beaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.set(b.w * 0.25, b.h + 1.2, -b.d * 0.25);
      mesh.add(beacon);
      tops.push(beacon);
    } else if (b.h > 4.5) {
      // Modern Elevator Motor Overrun Penthouse
      const mechW = b.w * 0.38;
      const mechH = 0.55;
      const mechD = b.d * 0.38;
      const mg = new THREE.BoxGeometry(mechW, mechH, mechD);
      mg.translate(0, mechH / 2, 0);
      const mech = new THREE.Mesh(mg, metalBronzeMat);
      mech.position.set(b.w * 0.15, b.h, -b.d * 0.15);
      mech.castShadow = true;
      mesh.add(mech);
      tops.push(mech);

      // Dual-Fan HVAC Chiller Unit
      const hvacGeo = new THREE.BoxGeometry(b.w * 0.28, 0.32, b.d * 0.25);
      hvacGeo.translate(0, 0.16, 0);
      const hvac = new THREE.Mesh(hvacGeo, metalDarkMat);
      hvac.position.set(-b.w * 0.18, b.h, b.d * 0.15);
      hvac.castShadow = true;
      mesh.add(hvac);
      tops.push(hvac);
    }

    scene.add(mesh);
    animatedBuildings.push({ mesh, box: b, tops });
  });

  /* ──────────────────────────────────────────────────────────────────────────
   * Cantilevered Glass Balconies
   * ────────────────────────────────────────────────────────────────────────── */
  type Balcony = (typeof layout.balconies)[number];
  const animatedBalconies: { group: THREE.Group; item: Balcony }[] = [];
  if (layout.balconies.length > 0) {
    const slabGeo = new THREE.BoxGeometry(1, 0.08, 1);
    const glassGeo = new THREE.BoxGeometry(1, 0.38, 0.03);
    glassGeo.translate(0, 0.19, 0);
    const railTrimGeo = new THREE.BoxGeometry(1, 0.025, 0.04);
    railTrimGeo.translate(0, 0.39, 0);

    layout.balconies.forEach((bal) => {
      const group = new THREE.Group();
      group.position.set(bal.x, bal.y, bal.z);
      group.rotation.y = bal.rotationY;

      // Floor slab
      const slab = new THREE.Mesh(slabGeo, metalBronzeMat);
      slab.scale.set(bal.w, 1, bal.d);
      slab.castShadow = true;
      group.add(slab);

      // Tempered glass railing
      const glass = new THREE.Mesh(glassGeo, glassRailingMat);
      glass.scale.set(bal.w, 1, 1);
      glass.position.set(0, 0.04, bal.d / 2 - 0.02);
      group.add(glass);

      // Top handrail trim
      const rail = new THREE.Mesh(railTrimGeo, metalDarkMat);
      rail.scale.set(bal.w, 1, 1);
      rail.position.set(0, 0.04, bal.d / 2 - 0.02);
      group.add(rail);

      scene.add(group);
      animatedBalconies.push({ group, item: bal });
    });
  }

  /* ──────────────────────────────────────────────────────────────────────────
   * Lush Multi-Tiered Architectural Trees
   * ────────────────────────────────────────────────────────────────────────── */
  type Tree = (typeof layout.trees)[number];
  const animatedTrees: { group: THREE.Group; item: Tree }[] = [];
  if (layout.trees.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.05, 0.09, 0.65, 6);
    trunkGeo.translate(0, 0.325, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: PALETTE.trunk,
      roughness: 0.9,
    });

    const canopyGeoMain = new THREE.DodecahedronGeometry(0.48, 1);
    canopyGeoMain.translate(0, 0.85, 0);
    const canopyGeoTier2 = new THREE.DodecahedronGeometry(0.36, 1);
    canopyGeoTier2.translate(0.12, 1.15, -0.08);

    const canopyMat = new THREE.MeshStandardMaterial({
      color: PALETTE.canopyGreen,
      roughness: 0.85,
      flatShading: true,
    });
    const canopyAltMat = new THREE.MeshStandardMaterial({
      color: PALETTE.canopyOlive,
      roughness: 0.85,
      flatShading: true,
    });

    layout.trees.forEach((tree) => {
      const group = new THREE.Group();
      group.position.set(tree.x, 0.01, tree.z);

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.castShadow = true;
      group.add(trunk);

      const m = tree.type === 'flowering' ? canopyAltMat : canopyMat;
      const canopy1 = new THREE.Mesh(canopyGeoMain, m);
      canopy1.castShadow = true;
      canopy1.receiveShadow = true;
      group.add(canopy1);

      const canopy2 = new THREE.Mesh(canopyGeoTier2, m);
      canopy2.castShadow = true;
      group.add(canopy2);

      scene.add(group);
      animatedTrees.push({ group, item: tree });
    });
  }

  /* ──────────────────────────────────────────────────────────────────────────
   * Minimalist Architectural Streetlamps & Warm Light Pools
   * ────────────────────────────────────────────────────────────────────────── */
  if (layout.lamps.length > 0) {
    const postGeo = new THREE.CylinderGeometry(0.025, 0.035, 1.15, 6);
    postGeo.translate(0, 0.575, 0);
    const armGeo = new THREE.BoxGeometry(0.03, 0.03, 0.32);
    armGeo.translate(0, 1.15, 0.16);
    const headGeo = new THREE.BoxGeometry(0.08, 0.03, 0.14);
    headGeo.translate(0, 1.13, 0.3);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffedd5,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.8,
    });

    const poolTex = track(createLightPoolTexture());
    const poolGeo = new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2);
    const poolMat = new THREE.MeshBasicMaterial({
      map: poolTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    layout.lamps.forEach((lamp) => {
      const g = new THREE.Group();
      g.position.set(lamp.x, 0.01, lamp.z);
      g.rotation.y = lamp.rotationY;

      const post = new THREE.Mesh(postGeo, metalDarkMat);
      post.castShadow = true;
      g.add(post);

      const arm = new THREE.Mesh(armGeo, metalDarkMat);
      g.add(arm);

      const bulb = new THREE.Mesh(headGeo, bulbMat);
      g.add(bulb);

      const pool = new THREE.Mesh(poolGeo, poolMat);
      pool.position.set(0, 0.015, 0.3);
      g.add(pool);

      scene.add(g);
    });
  }

  /* ──────────────────────────────────────────────────────────────────────────
   * Pedestrians
   * ────────────────────────────────────────────────────────────────────────── */
  const people: { mesh: THREE.Group; person: PersonItem; pos: number }[] = [];
  if (layout.people.length > 0) {
    const headGeo = new THREE.SphereGeometry(0.065, 8, 6);
    headGeo.translate(0, 0.58, 0);
    const bodyGeo = new THREE.CylinderGeometry(0.055, 0.075, 0.32, 6);
    bodyGeo.translate(0, 0.34, 0);
    const legsGeo = new THREE.BoxGeometry(0.1, 0.18, 0.06);
    legsGeo.translate(0, 0.09, 0);
    const headMat = new THREE.MeshStandardMaterial({ color: 0xd9a77c, roughness: 0.6 });
    const legsMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });

    layout.people.forEach((p: PersonItem) => {
      const g = new THREE.Group();
      g.position.set(p.x, 0.02, p.z);
      g.add(new THREE.Mesh(headGeo, headMat));
      g.add(new THREE.Mesh(bodyGeo, new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.75 })));
      g.add(new THREE.Mesh(legsGeo, legsMat));
      scene.add(g);
      people.push({ mesh: g, person: p, pos: p.walksAxis === 'x' ? p.x : p.z });
    });
  }

  /* ──────────────────────────────────────────────────────────────────────────
   * Modern Vehicular Traffic (Metallic Finish with Glowing LED Headlights)
   * ────────────────────────────────────────────────────────────────────────── */
  const vehicles: { mesh: THREE.Group; route: VehicleRoute; pos: number }[] = [];
  const carBodyGeo = new THREE.BoxGeometry(0.85, 0.22, 0.42);
  carBodyGeo.translate(0, 0.15, 0);
  const carCabinGeo = new THREE.BoxGeometry(0.48, 0.16, 0.36);
  carCabinGeo.translate(-0.05, 0.33, 0);
  const lightGeo = new THREE.BoxGeometry(0.04, 0.05, 0.34);

  const cabinMat = new THREE.MeshStandardMaterial({
    color: 0x060f12,
    roughness: 0.1,
    metalness: 0.85,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffeed4,
    emissiveIntensity: 2.8,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2233,
    emissive: 0xff1122,
    emissiveIntensity: 2.4,
  });
  const span = 14.0;

  layout.routes.forEach((route, idx) => {
    const car = new THREE.Group();
    const body = new THREE.Mesh(
      carBodyGeo,
      new THREE.MeshStandardMaterial({
        color: route.color,
        metalness: 0.5,
        roughness: 0.35,
      }),
    );
    body.castShadow = true;
    car.add(body);
    car.add(new THREE.Mesh(carCabinGeo, cabinMat));

    const hl = new THREE.Mesh(lightGeo, headMat);
    hl.position.set(0.43, 0.15, 0);
    car.add(hl);

    const tl = new THREE.Mesh(lightGeo, tailMat);
    tl.position.set(-0.43, 0.15, 0);
    car.add(tl);

    const pos = ((idx * 3.2) % span) - span / 2;
    if (route.axis === 'z') {
      car.position.set(route.coord, 0.02, pos);
      car.rotation.y = route.direction > 0 ? -Math.PI / 2 : Math.PI / 2;
    } else {
      car.position.set(pos, 0.02, route.coord);
      car.rotation.y = route.direction > 0 ? 0 : Math.PI;
    }
    scene.add(car);
    vehicles.push({ mesh: car, route, pos });
  });

  /* ──────────────────────────────────────────────────────────────────────────
   * Luxury Property Discovery Pins
   * ────────────────────────────────────────────────────────────────────────── */
  const pinTexture = track(createPinSpriteTexture());
  const ringGeo = new THREE.RingGeometry(0.25, 0.35, 40).rotateX(-Math.PI / 2);
  const pins = layout.pins.map((p: Pin) => {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: pinTexture, transparent: true, depthWrite: false }),
    );
    sprite.center.set(0.5, 0.08);
    sprite.position.set(p.x, p.roof + 0.65, p.z);
    scene.add(sprite);

    const ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0x2dd4bf,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    ring.position.set(p.x, p.roof + 0.02, p.z);
    scene.add(ring);
    return { pin: p, sprite, ring, heat: 0 };
  });

  /* ──────────────────────────────────────────────────────────────────────────
   * Camera Projection & Viewport Sizing
   * ────────────────────────────────────────────────────────────────────────── */
  const fit = () => {
    const w = host.clientWidth || 500;
    const h = host.clientHeight || 500;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.aspect = aspect;
    camera.fov =
      aspect >= 1
        ? CAMERA.fov
        : (2 * Math.atan(Math.tan((CAMERA.fov * Math.PI) / 360) / aspect) * 180) / Math.PI;
    camera.zoom = CITY_FRAME_SCALE;
    camera.updateProjectionMatrix();
  };

  /* ──────────────────────────────────────────────────────────────────────────
   * Animation & Render Loop
   * ────────────────────────────────────────────────────────────────────────── */
  let rafId = 0;
  let lost = false;
  let lastTime = performance.now();
  const epoch = getCityEpoch();
  let clock = options.reduce ? 60 : epoch !== null ? Math.max(0, (performance.now() - epoch) / 1000) : 0;
  let perfFrames = 0;
  let perfTime = 0;
  const ease = (p: number) => 1 - Math.pow(1 - p, 3);
  const prog = (t: number, delay: number, dur: number) =>
    options.reduce ? 1 : Math.min(1, Math.max(0, (t - delay) / dur));

  const update = (t: number, dt: number) => {
    const orbitT = options.reduce ? 0 : t;
    const mouseX = options.reduce ? 0 : options.mx.get() * 0.14;
    const mouseY = options.reduce ? 0 : options.my.get() * 0.05;
    const az = CAMERA.azimuth + orbitT * CAMERA.orbitSpeed + mouseX;
    const el = Math.max(0.42, Math.min(0.88, CAMERA.elevation - mouseY));
    const [cx, cy, cz] = cameraPosition(az, el, CAMERA.distance);
    camera.position.set(cx, cy, cz);
    camera.lookAt(CAMERA.target[0], CAMERA.target[1], CAMERA.target[2]);

    // 1. Building growth / rise animation
    for (const { mesh, box, tops } of animatedBuildings) {
      const rise = ease(prog(t, box.delay, RISE_DURATION));
      mesh.scale.y = Math.max(0.001, rise);
      mesh.visible = rise > 0.001;
      for (const top of tops) top.visible = rise > 0.95;
    }

    // 2. Balconies scale in
    for (const { group, item } of animatedBalconies) {
      const s = ease(prog(t, item.delay, 0.5));
      group.scale.setScalar(s);
      group.visible = s > 0.02;
    }

    // 3. Trees pop in
    for (const { group, item } of animatedTrees) {
      const s = ease(prog(t, item.delay, 0.45));
      group.scale.setScalar(item.scale * s);
      group.visible = s > 0.02;
    }

    // 4. Vehicles move strictly along lanes
    for (const v of vehicles) {
      v.pos += v.route.speed * v.route.direction * dt;
      if (v.route.direction > 0 && v.pos > span / 2) v.pos = -span / 2;
      if (v.route.direction < 0 && v.pos < -span / 2) v.pos = span / 2;
      if (v.route.axis === 'z') v.mesh.position.z = v.pos;
      else v.mesh.position.x = v.pos;
    }

    // 5. Pedestrians walk on sidewalks
    for (const po of people) {
      po.pos += po.person.speed * dt * 0.45;
      if (po.pos > CITY.radius * 0.8) po.pos = -CITY.radius * 0.8;
      if (po.person.walksAxis === 'x') po.mesh.position.x = po.pos;
      else po.mesh.position.z = po.pos;
      po.mesh.position.y = 0.02 + Math.abs(Math.sin(t * 4 * po.person.speed)) * 0.025;
    }

    // 6. Interactive Property Discovery Pins
    const active = pins.length ? Math.floor(t / 4.0) % pins.length : -1;
    pins.forEach((po, idx) => {
      const s = ease(prog(t, po.pin.delay, 0.6));
      po.sprite.visible = po.ring.visible = s > 0.05;
      po.heat += ((idx === active ? 1 : 0) - po.heat) * Math.min(1, dt * 5);
      const bob = options.reduce ? 0 : Math.sin(t * 2.2 + idx * 1.4) * 0.08;
      po.sprite.position.y = po.pin.roof + 0.65 + bob + po.heat * 0.2;
      const size = (1.15 + po.heat * 0.25) * s;
      po.sprite.scale.set(size, size * 1.25, 1);
      po.ring.scale.setScalar((1 + po.heat * 0.4 + Math.sin(t * 3.5 + idx) * 0.08) * s);
      (po.ring.material as THREE.MeshBasicMaterial).opacity = (0.5 + po.heat * 0.4) * s;
    });
  };

  const renderFrame = () => {
    rafId = requestAnimationFrame(renderFrame);
    const now = performance.now();
    const realDt = (now - lastTime) / 1000;
    lastTime = now;
    if (lost || !options.isActive() || document.hidden) return;

    if (options.reduce) {
      update(clock, 0);
    } else {
      const dt = Math.min(realDt, 0.1);
      clock += dt;
      update(clock, dt);

      // Adaptive DPR for performance on lower-tier mobile hardware
      perfFrames++;
      perfTime += realDt;
      if (perfFrames >= 90) {
        if (perfTime / perfFrames > 1 / 45 && dpr > 1) {
          dpr = Math.max(1, dpr - 0.25);
          renderer.setPixelRatio(dpr);
          fit();
        }
        perfFrames = 0;
        perfTime = 0;
      }
    }
    renderer.render(scene, camera);
  };

  const onContextLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    options.onFail?.();
  };
  canvas.addEventListener('webglcontextlost', onContextLost);

  const ro = new ResizeObserver(() => {
    fit();
    if (!lost) renderer.render(scene, camera);
  });
  ro.observe(host);

  fit();
  update(clock, 0);
  renderer.render(scene, camera);
  options.onReady?.();
  renderFrame();

  /* Clean disposal of all Three.js WebGL GPU resources */
  return () => {
    cancelAnimationFrame(rafId);
    ro.disconnect();
    canvas.removeEventListener('webglcontextlost', onContextLost);
    scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      m.geometry?.dispose();
      if (m.material) {
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
    textures.forEach((t) => t.dispose());
    renderer.dispose();
    canvas.remove();
  };
}

/* ────────────────────────────────────────────────────────────────────────────
 * React Component Export
 * ──────────────────────────────────────────────────────────────────────────── */

export function GlCity({ mx, my, active = true, reduce = false, onReady, onFail }: GlCityProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef(active);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // Respect data-saver: stay on lightweight CSS poster
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) {
      onFail?.();
      return;
    }

    let cleanup: (() => void) | undefined;
    try {
      cleanup = buildCityScene(el, {
        mx,
        my,
        isActive: () => activeRef.current,
        reduce,
        onReady,
        onFail,
      });
    } catch (err) {
      console.error('[GlCity] WebGL initialization failed:', err);
      onFail?.();
    }
    return () => cleanup?.();
  }, [mx, my, reduce, onReady, onFail]);

  return (
    <div
      ref={containerRef}
      className="pointer-events-none relative h-full w-full select-none"
      aria-hidden="true"
    />
  );
}
