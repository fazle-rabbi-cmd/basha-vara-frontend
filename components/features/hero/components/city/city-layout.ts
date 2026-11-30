/**
 * City Layout — Architectural Single Source of Truth for the Hero Residential Visualization.
 *
 * Balanced 4-Quadrant Urban Masterplan:
 * - Central Avenue & Boulevard Intersection: 4-lane north-south boulevard & east-west cross street with crosswalks.
 * - Balanced City Coverage: All 4 quadrants are filled with premium residential architecture, landscaping, and waterfront.
 *   - North-East: "The Grand Vertex" Hero Luxury Tower (12 floors, cantilever balconies, lobby, penthouse pergola) + Boutique Tower.
 *   - North-West: "Green Atrium" Scandinavian Courtyard Residences + landscaped pocket park.
 *   - South-West: "Lakeview Terraces" waterfront apartments + curved water canal & promenade.
 *   - South-East: "Garden Row Mews" luxury townhomes + tree-lined streetscape.
 * - Staggered construction rise animation: every building, balcony, tree, and pin rises smoothly out of the ground.
 * - Vehicular traffic: moves strictly on open road lanes (northbound, southbound, eastbound, westbound).
 */

/* ── World Constants ─────────────────────────────────────────────────────── */

export const CITY = {
  /** Urban core radius for building and landscaping layout. */
  radius: 10.0,
  /** Avenue and street widths. */
  avenueWidth: 1.8,
  streetWidth: 1.5,
  sidewalkWidth: 0.65,
  /** Ground foundation depth (for backward compatibility). */
  depth: 0.5,
  seed: 0x0ba5a,
} as const;

/** Waterfront canal along the western edge. */
export const LAKE = {
  centerX: -4.6,
  center: -4.6,
  width: 1.6,
  half: 0.8,
  freq: 0.4,
  amp: 0.6,
} as const;

export function lakeDistance(x: number, z: number): number {
  return Math.abs(x - (LAKE.centerX + Math.sin(z * LAKE.freq) * LAKE.amp));
}

/* ── Balanced High-Angle Architectural Camera ────────────────────────────── */

export const CAMERA = {
  /** Cinematic architectural perspective: wide, human-scale residential framing. */
  fov: 28,
  distance: 31,
  /** Balanced drone elevation (~33 degrees) showcasing facades, roof terraces and tree-lined avenues. */
  elevation: 0.58,
  /** Balanced 45-degree isometric azimuth looking into the intersection. */
  azimuth: Math.PI * 0.25,
  /** Camera target centered at mid-rise level to perfectly frame the open skyline. */
  target: [0, 1.2, 0] as const,
  /** Continuous cinematic slow orbit. */
  orbitSpeed: 0.022,
} as const;

export type Vec3 = [number, number, number];

export function cameraPosition(az: number, el: number, dist = CAMERA.distance): Vec3 {
  const [tx, ty, tz] = CAMERA.target;
  return [
    tx + dist * Math.cos(el) * Math.sin(az),
    ty + dist * Math.sin(el),
    tz + dist * Math.cos(el) * Math.cos(az),
  ];
}

/**
 * Perspective projector into 1000×1000 square viewBox matching Three.js PerspectiveCamera.
 */
export function createProjector(az = CAMERA.azimuth, el = CAMERA.elevation) {
  const eye = cameraPosition(az, el);
  const [tx, ty, tz] = CAMERA.target;
  const f = norm([tx - eye[0], ty - eye[1], tz - eye[2]]);
  const r = norm(cross(f, [0, 1, 0]));
  const u = cross(r, f);
  const k = 1 / Math.tan(((CAMERA.fov / 2) * Math.PI) / 180);

  return {
    eye,
    project(x: number, y: number, z: number): Vec3 {
      const dx = x - eye[0];
      const dy = y - eye[1];
      const dz = z - eye[2];
      const xc = dx * r[0] + dy * r[1] + dz * r[2];
      const yc = dx * u[0] + dy * u[1] + dz * u[2];
      const zc = dx * f[0] + dy * f[1] + dz * f[2];
      return [500 + ((xc * k) / zc) * 500, 500 - ((yc * k) / zc) * 500, zc];
    },
  };
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function norm(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

/* ── Animation Timing ─────────────────────────────────────────────────────── */

export const RISE_DURATION = 1.35;
export const RISE_EASE_CSS = 'cubic-bezier(0.22, 1, 0.36, 1)';

let epoch: number | null = null;
export function setCityEpoch(ms: number) {
  epoch = ms;
}
export function getCityEpoch(): number | null {
  return epoch;
}

/* ── Masterplan Elements & Types ──────────────────────────────────────────── */

export type BuildingStyle = 'hero' | 'terrace' | 'nordic' | 'boutique' | 'townhouse' | 'context';
export type FacadeMaterial = 'limestone' | 'bronze' | 'concrete' | 'terracotta' | 'wood';

export interface Box {
  id: string;
  x: number;
  z: number;
  y: number;
  w: number;
  h: number;
  d: number;
  seed: number;
  delay: number;
  buildingType: BuildingStyle;
  facadeStyle: FacadeMaterial;
  hasBalconies?: boolean;
  hasLobby?: boolean;
  hasPergola?: boolean;
  floors?: number;
}

export interface BalconyItem {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  rotationY: number;
  delay: number;
}

export interface TreeItem {
  x: number;
  z: number;
  scale: number;
  type: 'deciduous' | 'pine' | 'flowering';
  delay: number;
}

export interface LampItem {
  x: number;
  z: number;
  rotationY: number;
}

export interface PersonItem {
  x: number;
  z: number;
  color: number;
  walksAxis: 'x' | 'z';
  speed: number;
}

export interface VehicleRoute {
  axis: 'x' | 'z';
  coord: number;
  direction: 1 | -1;
  speed: number;
  color: number;
}

export interface Pin {
  id: string;
  x: number;
  z: number;
  roof: number;
  delay: number;
  title: string;
  area: string;
  rent: string;
}

export interface CityLayout {
  boxes: Box[];
  balconies: BalconyItem[];
  trees: TreeItem[];
  lamps: LampItem[];
  people: PersonItem[];
  pins: Pin[];
  beacons: Vec3[];
  routes: VehicleRoute[];
}

/* ── Seeded Masterplan Generator ─────────────────────────────────────────── */

let cached: CityLayout | null = null;

export function getCityLayout(): CityLayout {
  if (cached) return cached;

  const boxes: Box[] = [];
  const balconies: BalconyItem[] = [];
  const trees: TreeItem[] = [];
  const lamps: LampItem[] = [];
  const people: PersonItem[] = [];
  const pins: Pin[] = [];
  const beacons: Vec3[] = [];

  /* ──────────────────────────────────────────────────────────────────────────
   * QUADRANT 1: North-East (x > 1.2, z < -1.2)
   * The Grand Vertex Hero Residence + Boutique Glass Tower
   * ────────────────────────────────────────────────────────────────────────── */
  const heroX = 3.6;
  const heroZ = -3.8;
  const heroDelay = 0.2;

  // Hero Tower Double-Height Lobby
  boxes.push({
    id: 'hero-lobby',
    x: heroX,
    z: heroZ,
    y: 0,
    w: 3.4,
    h: 1.4,
    d: 3.0,
    seed: 0.12,
    delay: heroDelay,
    buildingType: 'hero',
    facadeStyle: 'limestone',
    hasLobby: true,
    floors: 1,
  });

  // Hero Tower Body (Floors 2-6) — refined human-scale luxury residential height
  const heroBodyH = 4.6;
  boxes.push({
    id: 'hero-body',
    x: heroX,
    z: heroZ,
    y: 1.2,
    w: 3.0,
    h: heroBodyH,
    d: 2.6,
    seed: 0.15,
    delay: heroDelay + 0.12,
    buildingType: 'hero',
    facadeStyle: 'bronze',
    hasBalconies: true,
    floors: 5,
  });

  // Hero Tower Cantilevered Glass Balconies
  for (let f = 0; f < 4; f++) {
    const by = 1.4 + f * 1.05 + 0.2;
    balconies.push({
      x: heroX,
      y: by,
      z: heroZ + 1.36,
      w: 2.6,
      d: 0.45,
      rotationY: 0,
      delay: heroDelay + 0.5 + f * 0.05,
    });
    balconies.push({
      x: heroX - 1.56,
      y: by,
      z: heroZ,
      w: 0.45,
      d: 1.6,
      rotationY: Math.PI / 2,
      delay: heroDelay + 0.5 + f * 0.05,
    });
  }

  // Penthouse & Wooden Pergola Sky Lounge
  const pentY = 1.2 + heroBodyH;
  const pentH = 1.6;
  boxes.push({
    id: 'hero-penthouse',
    x: heroX,
    z: heroZ,
    y: pentY,
    w: 2.2,
    h: pentH,
    d: 1.8,
    seed: 0.18,
    delay: heroDelay + 0.3,
    buildingType: 'hero',
    facadeStyle: 'wood',
    hasPergola: true,
    floors: 2,
  });

  const heroRoof = pentY + pentH;
  beacons.push([heroX, heroRoof + 0.2, heroZ]);

  pins.push({
    id: 'pin-vertex',
    x: heroX,
    z: heroZ,
    roof: heroRoof,
    delay: heroDelay + 1.5,
    title: 'The Grand Vertex Penthouse',
    area: 'Gulshan 2',
    rent: '৳1,85,000 / mo',
  });

  // Boutique Tower in North-East
  boxes.push({
    id: 'boutique-tower',
    x: 6.8,
    z: -3.8,
    y: 0,
    w: 2.6,
    h: 4.2,
    d: 2.4,
    seed: 0.28,
    delay: heroDelay + 0.25,
    buildingType: 'boutique',
    facadeStyle: 'bronze',
    hasBalconies: true,
    floors: 5,
  });

  /* ──────────────────────────────────────────────────────────────────────────
   * QUADRANT 2: North-West (x < -1.2, z < -1.2)
   * "Green Atrium" Scandinavian Courtyard Residences + Pocket Park
   * ────────────────────────────────────────────────────────────────────────── */
  const nordX = -3.8;
  const nordZ = -3.8;
  const nordDelay = 0.3;

  boxes.push({
    id: 'nordic-residence',
    x: nordX,
    z: nordZ,
    y: 0,
    w: 3.2,
    h: 4.4,
    d: 2.8,
    seed: 0.42,
    delay: nordDelay,
    buildingType: 'nordic',
    facadeStyle: 'limestone',
    hasLobby: true,
    hasBalconies: true,
    floors: 5,
  });

  for (let f = 1; f < 4; f++) {
    balconies.push({
      x: nordX,
      y: f * 1.05 + 0.3,
      z: nordZ + 1.45,
      w: 1.8,
      d: 0.4,
      rotationY: 0,
      delay: nordDelay + 0.4 + f * 0.05,
    });
  }

  pins.push({
    id: 'pin-nordic',
    x: nordX,
    z: nordZ,
    roof: 4.8,
    delay: nordDelay + 1.6,
    title: 'Green Atrium 3BHK Flat',
    area: 'Baridhara Diplomatic',
    rent: '৳95,000 / mo',
  });

  // Flanking mid-rise in North-West
  boxes.push({
    id: 'parkview-midrise',
    x: -6.6,
    z: -3.6,
    y: 0,
    w: 2.4,
    h: 3.6,
    d: 2.4,
    seed: 0.48,
    delay: nordDelay + 0.2,
    buildingType: 'nordic',
    facadeStyle: 'concrete',
    floors: 4,
  });

  /* ──────────────────────────────────────────────────────────────────────────
   * QUADRANT 3: South-West (x < -1.2, z > 1.2)
   * Stepped Waterfront Residences ("Lakeview Terraces") + Lake Esplanade
   * ────────────────────────────────────────────────────────────────────────── */
  const lakeX = -4.2;
  const lakeZ = 4.2;
  const lakeDelay = 0.35;

  // Step 1: Base podium
  boxes.push({
    id: 'terrace-podium',
    x: lakeX,
    z: lakeZ,
    y: 0,
    w: 3.4,
    h: 1.8,
    d: 2.6,
    seed: 0.52,
    delay: lakeDelay,
    buildingType: 'terrace',
    facadeStyle: 'limestone',
    hasLobby: true,
    floors: 2,
  });

  // Step 2: Setback terrace
  boxes.push({
    id: 'terrace-tier2',
    x: lakeX + 0.2,
    z: lakeZ - 0.2,
    y: 1.8,
    w: 2.6,
    h: 1.6,
    d: 2.2,
    seed: 0.55,
    delay: lakeDelay + 0.15,
    buildingType: 'terrace',
    facadeStyle: 'concrete',
    hasBalconies: true,
    floors: 2,
  });

  // Step 3: Lantern penthouse
  boxes.push({
    id: 'terrace-tier3',
    x: lakeX + 0.4,
    z: lakeZ - 0.4,
    y: 3.4,
    w: 1.8,
    h: 1.2,
    d: 1.6,
    seed: 0.58,
    delay: lakeDelay + 0.3,
    buildingType: 'terrace',
    facadeStyle: 'wood',
    hasPergola: true,
    floors: 1,
  });

  pins.push({
    id: 'pin-terrace',
    x: lakeX + 0.4,
    z: lakeZ - 0.4,
    roof: 4.8,
    delay: lakeDelay + 1.7,
    title: 'Lakeview Terrace Residence',
    area: 'Banani Lakefront',
    rent: '৳1,25,000 / mo',
  });

  /* ──────────────────────────────────────────────────────────────────────────
   * QUADRANT 4: South-East (x > 1.2, z > 1.2)
   * "Garden Row Mews" Modern Townhomes & Residential Plaza
   * ────────────────────────────────────────────────────────────────────────── */
  const mewsStartX = 2.4;
  const mewsZ = 4.2;
  for (let i = 0; i < 3; i++) {
    const mx = mewsStartX + i * 1.6;
    boxes.push({
      id: `mews-${i}`,
      x: mx,
      z: mewsZ,
      y: 0,
      w: 1.3,
      h: 2.8,
      d: 2.2,
      seed: 0.65 + i * 0.08,
      delay: 0.4 + i * 0.08,
      buildingType: 'townhouse',
      facadeStyle: i === 1 ? 'terracotta' : 'limestone',
      hasLobby: true,
      floors: 3,
    });
  }

  pins.push({
    id: 'pin-mews',
    x: mewsStartX + 1.6,
    z: mewsZ,
    roof: 2.8,
    delay: 2.0,
    title: 'Modern 4-Bed Townhome',
    area: 'Dhanmondi Lake',
    rent: '৳85,000 / mo',
  });

  // South-East corner apartment tower
  boxes.push({
    id: 'southeast-tower',
    x: 6.6,
    z: 3.8,
    y: 0,
    w: 2.4,
    h: 3.8,
    d: 2.4,
    seed: 0.72,
    delay: 0.45,
    buildingType: 'boutique',
    facadeStyle: 'bronze',
    floors: 4,
  });

  /* ──────────────────────────────────────────────────────────────────────────
   * Background Silhouette (Deep horizon subtle context — open sky above boulevard)
   * ────────────────────────────────────────────────────────────────────────── */
  const skylineTowers: [number, number, number, number, number][] = [
    [-6.2, -7.2, 2.4, 2.2, 4.4],
    [6.2, -7.2, 2.4, 2.2, 4.6],
  ];

  skylineTowers.forEach(([cx, cz, cw, cd, ch], idx) => {
    boxes.push({
      id: `skyline-${idx}`,
      x: cx,
      z: cz,
      y: 0,
      w: cw,
      h: ch,
      d: cd,
      seed: 0.8 + idx * 0.05,
      delay: 0.5 + idx * 0.08,
      buildingType: 'context',
      facadeStyle: idx % 2 === 0 ? 'concrete' : 'limestone',
      floors: Math.floor(ch / 1.1),
    });
    if (ch > 10.0) beacons.push([cx, ch + 0.15, cz]);
  });

  /* ──────────────────────────────────────────────────────────────────────────
   * Lush Street Trees (Balanced along both sides of North-South and East-West avenues)
   * ────────────────────────────────────────────────────────────────────────── */
  const treeCoords: [number, number, number, 'deciduous' | 'flowering'][] = [
    // North-South Boulevard flanking trees
    [-1.2, -6.0, 1.1, 'deciduous'],
    [-1.2, -4.0, 1.2, 'flowering'],
    [-1.2, -2.0, 1.15, 'deciduous'],
    [-1.2, 2.0, 1.25, 'flowering'],
    [-1.2, 4.0, 1.1, 'deciduous'],
    [-1.2, 6.0, 1.2, 'flowering'],

    [1.2, -6.0, 1.15, 'flowering'],
    [1.2, -4.0, 1.2, 'deciduous'],
    [1.2, -2.0, 1.1, 'flowering'],
    [1.2, 2.0, 1.2, 'deciduous'],
    [1.2, 4.0, 1.25, 'flowering'],
    [1.2, 6.0, 1.1, 'deciduous'],

    // East-West Street flanking trees
    [-6.0, -1.1, 1.1, 'deciduous'],
    [-4.0, -1.1, 1.2, 'flowering'],
    [-2.0, -1.1, 1.15, 'deciduous'],
    [2.0, -1.1, 1.2, 'deciduous'],
    [4.0, -1.1, 1.1, 'flowering'],
    [6.0, -1.1, 1.2, 'deciduous'],

    [-6.0, 1.1, 1.15, 'flowering'],
    [-4.0, 1.1, 1.2, 'deciduous'],
    [-2.0, 1.1, 1.1, 'flowering'],
    [2.0, 1.1, 1.2, 'deciduous'],
    [4.0, 1.1, 1.25, 'flowering'],
    [6.0, 1.1, 1.1, 'deciduous'],
  ];

  treeCoords.forEach(([tx, tz, scale, type], idx) => {
    trees.push({ x: tx, z: tz, scale, type, delay: 0.6 + (idx % 8) * 0.05 });
  });

  /* ──────────────────────────────────────────────────────────────────────────
   * Modern Streetlights (Arranged along avenue sidewalks)
   * ────────────────────────────────────────────────────────────────────────── */
  const lampCoords: [number, number, number][] = [
    [-1.1, -4.5, Math.PI / 2],
    [-1.1, -1.5, Math.PI / 2],
    [-1.1, 1.5, Math.PI / 2],
    [-1.1, 4.5, Math.PI / 2],

    [1.1, -4.5, -Math.PI / 2],
    [1.1, -1.5, -Math.PI / 2],
    [1.1, 1.5, -Math.PI / 2],
    [1.1, 4.5, -Math.PI / 2],

    [-4.5, 1.1, 0],
    [-2.0, 1.1, 0],
    [2.0, 1.1, 0],
    [4.5, 1.1, 0],
  ];

  lampCoords.forEach(([lx, lz, rotY]) => {
    lamps.push({ x: lx, z: lz, rotationY: rotY });
  });

  /* ──────────────────────────────────────────────────────────────────────────
   * 3D Pedestrians (Walking along sidewalks and crosswalks)
   * ────────────────────────────────────────────────────────────────────────── */
  const personColors = [0x1e3a8a, 0xbe123c, 0xd97706, 0x047857, 0xf8fafc, 0x475569];
  people.push({ x: -1.3, z: -3.5, color: personColors[0], walksAxis: 'z', speed: 0.4 });
  people.push({ x: -1.3, z: -1.8, color: personColors[1], walksAxis: 'z', speed: 0.35 });
  people.push({ x: -1.3, z: 2.5, color: personColors[2], walksAxis: 'z', speed: 0.45 });
  people.push({ x: 1.3, z: -2.8, color: personColors[3], walksAxis: 'z', speed: 0.38 });
  people.push({ x: 1.3, z: 3.2, color: personColors[4], walksAxis: 'z', speed: 0.42 });
  people.push({ x: -3.2, z: 1.3, color: personColors[5], walksAxis: 'x', speed: 0.36 });
  people.push({ x: 3.5, z: 1.3, color: personColors[1], walksAxis: 'x', speed: 0.4 });

  /* ──────────────────────────────────────────────────────────────────────────
   * Vehicular Routes (Moving along dedicated, unobstructed avenue lanes)
   * ────────────────────────────────────────────────────────────────────────── */
  const carColors = [0x0284c7, 0xf1f5f9, 0xf59e0b, 0x0f172a, 0xd97706, 0xef4444, 0x475569];
  const routes: VehicleRoute[] = [
    // North-South Boulevard: Southbound lane at x = -0.45
    { axis: 'z', coord: -0.45, direction: 1, speed: 2.2, color: carColors[0] },
    { axis: 'z', coord: -0.45, direction: 1, speed: 2.6, color: carColors[2] },
    // North-South Boulevard: Northbound lane at x = +0.45
    { axis: 'z', coord: 0.45, direction: -1, speed: 2.4, color: carColors[1] },
    { axis: 'z', coord: 0.45, direction: -1, speed: 2.0, color: carColors[3] },
    // East-West Street: Eastbound lane at z = -0.4
    { axis: 'x', coord: -0.4, direction: 1, speed: 2.1, color: carColors[4] },
    { axis: 'x', coord: -0.4, direction: 1, speed: 2.5, color: carColors[5] },
    // East-West Street: Westbound lane at z = +0.4
    { axis: 'x', coord: 0.4, direction: -1, speed: 2.3, color: carColors[6] },
    { axis: 'x', coord: 0.4, direction: -1, speed: 2.0, color: carColors[0] },
  ];

  cached = {
    boxes,
    balconies,
    trees,
    lamps,
    people,
    pins,
    beacons,
    routes,
  };

  return cached;
}
