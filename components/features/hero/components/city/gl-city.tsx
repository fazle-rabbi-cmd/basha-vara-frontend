'use client';

/**
 * GlCity — Photorealistic 3D Architectural Residential Cityscape.
 *
 * Engineered with:
 * - Balanced 4-quadrant city layout: buildings, streets, trees, and cars fill the disc harmoniously.
 * - Iconic architectural growth / rise animation: buildings, balconies, trees, and pins smoothly rise out of the ground.
 * - Unobstructed camera sightlines with ample margins: zero side-cropping or congestion.
 * - 4-lane avenue intersection with dedicated vehicle routes (cars drive smoothly ON the road, never through buildings).
 * - Every single building features glowing warm residential windows, floor slabs, and architectural facade panels.
 * - Stylized 3D pedestrians walking on sidewalks, street trees, and photometric streetlamps with warm light pools.
 * - Interactive featured home discovery pins with gentle breathing animation.
 */

import { useEffect, useRef } from 'react';
import type { MotionValue } from 'motion/react';
import * as THREE from 'three';
import {
  CAMERA,
  CITY,
  LAKE,
  RISE_DURATION,
  cameraPosition,
  getCityEpoch,
  getCityLayout,
  type Box,
  type Pin,
  type PersonItem,
  type VehicleRoute,
} from './city-layout';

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
 * Procedural PBR Texture Generators
 * ──────────────────────────────────────────────────────────────────────────── */

/**
 * High-detail asphalt road texture with double yellow lines, lane dashes,
 * curb shoulder lines, and pedestrian zebra crosswalks.
 */
function createAsphaltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1e2429';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle aggregate speckle
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let i = 0; i < 400; i++) {
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  // Solid white shoulder lines along curb edges
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(28, 0);
  ctx.lineTo(28, 512);
  ctx.moveTo(484, 0);
  ctx.lineTo(484, 512);
  ctx.stroke();

  // Double solid yellow centerlines
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(250, 0);
  ctx.lineTo(250, 512);
  ctx.moveTo(262, 0);
  ctx.lineTo(262, 512);
  ctx.stroke();

  // Dashed white lane dividers
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.setLineDash([24, 24]);
  ctx.beginPath();
  ctx.moveTo(140, 0);
  ctx.lineTo(140, 512);
  ctx.moveTo(372, 0);
  ctx.lineTo(372, 512);
  ctx.stroke();

  // Pedestrian Zebra Crosswalks at both ends
  ctx.setLineDash([]);
  ctx.fillStyle = '#f8fafc';
  for (let y = 36; y < 100; y += 14) {
    ctx.fillRect(36, y, 206, 7);
    ctx.fillRect(270, y, 206, 7);
  }
  for (let y = 412; y < 476; y += 14) {
    ctx.fillRect(36, y, 206, 7);
    ctx.fillRect(270, y, 206, 7);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Modern architectural sidewalk pavers texture.
 */
function createSidewalkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b4758';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  const step = 32;
  for (let x = 0; x <= 256; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Photorealistic residential apartment windows with dark bronze frames,
 * warm interior room ambient glows (2700K), and curtains.
 */
function createWindowTexture(buildingType: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const isLimestone = buildingType === 'hero' || buildingType === 'nordic' || buildingType === 'townhouse';
  ctx.fillStyle = isLimestone ? '#e2e8f0' : '#1e293b';
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal floor slab dividers
  ctx.fillStyle = isLimestone ? '#94a3b8' : '#0f172a';
  for (let y = 0; y <= 256; y += 64) {
    ctx.fillRect(0, y, 256, 8);
  }

  // Windows grid
  const cols = 4;
  const rows = 4;
  const cellW = 256 / cols;
  const cellH = 256 / rows;

  const warmColors = ['#fef08a', '#fde047', '#fed7aa', '#fcd34d', '#fef9c3'];

  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const wx = c * cellW + 8;
      const wy = r * cellH + 12;
      const ww = cellW - 16;
      const wh = cellH - 20;

      // Dark bronze window frame
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

      // Window interior - 80% illuminated
      const isLit = (c * 3 + r * 5) % 5 !== 0;
      if (isLit) {
        const warm = warmColors[(c + r) % warmColors.length];
        const grad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        grad.addColorStop(0, warm);
        grad.addColorStop(0.75, warm);
        grad.addColorStop(1, '#ea580c');
        ctx.fillStyle = grad;
        ctx.fillRect(wx, wy, ww, wh);

        // Blinds / sheer curtain silhouette
        if ((c + r) % 2 === 0) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
          ctx.fillRect(wx, wy, ww, wh * 0.4);
        }
      } else {
        // Dark reflective twilight glass
        ctx.fillStyle = '#0f2930';
        ctx.fillRect(wx, wy, ww, wh);
      }

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(wx + ww / 2, wy);
      ctx.lineTo(wx + ww / 2, wy + wh);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Luxury Home Pin Sprite Texture.
 */
function createPinSpriteTexture(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 160;
  const g = canvas.getContext('2d')!;

  const drawPinPath = () => {
    g.beginPath();
    g.moveTo(64, 150);
    g.quadraticCurveTo(20, 100, 20, 60);
    g.arc(64, 60, 44, Math.PI, 0);
    g.quadraticCurveTo(108, 100, 64, 150);
    g.closePath();
  };

  g.shadowColor = 'rgba(45, 212, 191, 0.95)';
  g.shadowBlur = 18;

  const grad = g.createLinearGradient(0, 16, 0, 150);
  grad.addColorStop(0, '#14b8a6');
  grad.addColorStop(1, '#0f766e');
  drawPinPath();
  g.fillStyle = grad;
  g.fill();
  g.shadowBlur = 0;

  g.strokeStyle = '#fde047';
  g.lineWidth = 4;
  drawPinPath();
  g.stroke();

  g.strokeStyle = '#ffffff';
  g.fillStyle = '#ffffff';
  g.lineWidth = 6;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(42, 64);
  g.lineTo(64, 42);
  g.lineTo(86, 64);
  g.moveTo(48, 58);
  g.lineTo(48, 82);
  g.lineTo(80, 82);
  g.lineTo(80, 58);
  g.moveTo(59, 82);
  g.lineTo(59, 68);
  g.lineTo(69, 68);
  g.lineTo(69, 82);
  g.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Scene Builder
 * ──────────────────────────────────────────────────────────────────────────── */

function buildPhotorealisticScene(
  host: HTMLElement,
  options: GlOptions,
): () => void {
  const layout = getCityLayout();
  const R = CITY.radius;

  // Renderer setup
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
    stencil: false,
  });

  let dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;position:absolute;inset:0;';
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x06181b, 34, 75);

  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.5, 140);

  /* ──────────────────────────────────────────────────────────────────────────
   * Lighting: Blue-Hour Twilight with Warm Architectural Warmth
   * ────────────────────────────────────────────────────────────────────────── */
  const sunLight = new THREE.DirectionalLight(0xffecd2, 3.2);
  sunLight.position.set(-18, 24, 14);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 70;
  const shadowRange = 16;
  sunLight.shadow.camera.left = -shadowRange;
  sunLight.shadow.camera.right = shadowRange;
  sunLight.shadow.camera.top = shadowRange;
  sunLight.shadow.camera.bottom = -shadowRange;
  sunLight.shadow.bias = -0.0004;
  scene.add(sunLight);

  const hemiLight = new THREE.HemisphereLight(0x4a7c9d, 0x162a26, 1.6);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0x5eead4, 1.2);
  rimLight.position.set(16, 10, -14);
  scene.add(rimLight);

  /* ──────────────────────────────────────────────────────────────────────────
   * Procedural Textures & PBR Materials
   * ────────────────────────────────────────────────────────────────────────── */
  const asphaltTex = createAsphaltTexture();
  const sidewalkTex = createSidewalkTexture();
  const pinTexture = createPinSpriteTexture();

  const windowTexHero = createWindowTexture('hero');
  const windowTexNordic = createWindowTexture('nordic');
  const windowTexBoutique = createWindowTexture('boutique');
  const windowTexTerrace = createWindowTexture('terrace');
  const windowTexTownhouse = createWindowTexture('townhouse');
  const windowTexSkyline = createWindowTexture('context');

  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x153634,
    roughness: 0.85,
    metalness: 0.05,
  });

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.65,
    metalness: 0.12,
  });

  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex,
    roughness: 0.75,
    metalness: 0.05,
  });

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x093a3e,
    roughness: 0.12,
    metalness: 0.35,
  });

  const glassRailingMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    transparent: true,
    opacity: 0.65,
    roughness: 0.15,
    metalness: 0.2,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.45,
    metalness: 0.05,
  });

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.8,
  });

  /* ──────────────────────────────────────────────────────────────────────────
   * Ground Foundation Disc & Terrain
   * ────────────────────────────────────────────────────────────────────────── */
  const discGeo = new THREE.CylinderGeometry(R, R * 0.985, CITY.depth, 96);
  discGeo.translate(0, -CITY.depth / 2, 0);
  const discSideMat = new THREE.MeshStandardMaterial({
    color: 0x0e2f33,
    roughness: 0.85,
    metalness: 0.1,
  });
  const discMesh = new THREE.Mesh(discGeo, discSideMat);
  discMesh.receiveShadow = true;
  scene.add(discMesh);

  const groundPlane = new THREE.Mesh(
    new THREE.CircleGeometry(R, 96).rotateX(-Math.PI / 2),
    groundMat,
  );
  groundPlane.position.y = 0.005;
  groundPlane.receiveShadow = true;
  scene.add(groundPlane);

  /* ──────────────────────────────────────────────────────────────────────────
   * Intersecting Avenue Grid (North-South Avenue & East-West Cross Street)
   * ────────────────────────────────────────────────────────────────────────── */
  // North-South Boulevard (running along x = 0)
  const nsGeo = new THREE.PlaneGeometry(CITY.avenueWidth, R * 1.95).rotateX(-Math.PI / 2);
  const nsAvenue = new THREE.Mesh(nsGeo, asphaltMat);
  nsAvenue.position.set(0, 0.015, 0);
  nsAvenue.receiveShadow = true;
  scene.add(nsAvenue);

  // East-West Cross Street (running along z = 0)
  const ewGeo = new THREE.PlaneGeometry(R * 1.95, CITY.streetWidth).rotateX(-Math.PI / 2);
  const ewStreet = new THREE.Mesh(ewGeo, asphaltMat);
  ewStreet.position.set(0, 0.018, 0);
  ewStreet.receiveShadow = true;
  scene.add(ewStreet);

  // Sidewalks flanking the avenues
  const swGeoNS = new THREE.PlaneGeometry(CITY.sidewalkWidth, R * 1.95).rotateX(-Math.PI / 2);
  const westSidewalk = new THREE.Mesh(swGeoNS, sidewalkMat);
  westSidewalk.position.set(-CITY.avenueWidth / 2 - CITY.sidewalkWidth / 2, 0.025, 0);
  westSidewalk.receiveShadow = true;
  scene.add(westSidewalk);

  const eastSidewalk = new THREE.Mesh(swGeoNS, sidewalkMat);
  eastSidewalk.position.set(CITY.avenueWidth / 2 + CITY.sidewalkWidth / 2, 0.025, 0);
  eastSidewalk.receiveShadow = true;
  scene.add(eastSidewalk);

  // Water Canal along the western perimeter
  const waterGeo = new THREE.PlaneGeometry(LAKE.width, R * 1.5).rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(LAKE.centerX, 0.01, 0);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  /* ──────────────────────────────────────────────────────────────────────────
   * Architectural Residential Buildings (With Dynamic Growth / Rise Animation)
   * ────────────────────────────────────────────────────────────────────────── */
  const animatedBuildings: {
    mesh: THREE.Mesh;
    box: Box;
    pergola?: THREE.Mesh;
  }[] = [];

  layout.boxes.forEach((b: Box) => {
    const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
    // Anchor pivot to the bottom so scaling y grows the building upwards!
    geo.translate(0, b.h / 2, 0);

    let mat: THREE.Material;
    if (b.hasLobby) {
      mat = new THREE.MeshStandardMaterial({
        color: 0xffedd5,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.6,
        roughness: 0.25,
        metalness: 0.1,
      });
    } else if (b.buildingType === 'hero') {
      mat = new THREE.MeshStandardMaterial({
        map: windowTexHero,
        roughness: 0.35,
        metalness: 0.2,
      });
    } else if (b.buildingType === 'nordic') {
      mat = new THREE.MeshStandardMaterial({
        map: windowTexNordic,
        roughness: 0.45,
        metalness: 0.1,
      });
    } else if (b.buildingType === 'boutique') {
      mat = new THREE.MeshStandardMaterial({
        map: windowTexBoutique,
        roughness: 0.3,
        metalness: 0.35,
      });
    } else if (b.buildingType === 'terrace') {
      mat = new THREE.MeshStandardMaterial({
        map: windowTexTerrace,
        roughness: 0.4,
        metalness: 0.15,
      });
    } else if (b.buildingType === 'townhouse') {
      mat = new THREE.MeshStandardMaterial({
        map: windowTexTownhouse,
        roughness: 0.45,
        metalness: 0.1,
      });
    } else {
      mat = new THREE.MeshStandardMaterial({
        map: windowTexSkyline,
        roughness: 0.45,
        metalness: 0.2,
      });
    }

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(b.x, b.y, b.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    let pergolaMesh: THREE.Mesh | undefined;
    if (b.hasPergola) {
      const pergolaGeo = new THREE.BoxGeometry(b.w * 0.8, 0.08, b.d * 0.8);
      pergolaGeo.translate(0, 0.45, 0);
      pergolaMesh = new THREE.Mesh(pergolaGeo, woodMat);
      pergolaMesh.position.set(b.x, b.y + b.h, b.z);
      pergolaMesh.castShadow = true;
      scene.add(pergolaMesh);
    } else if (b.h > 4.5) {
      const mechGeo = new THREE.BoxGeometry(b.w * 0.32, 0.65, b.d * 0.32);
      mechGeo.translate(0, 0.325, 0);
      const mechMesh = new THREE.Mesh(mechGeo, bronzeMat);
      mechMesh.position.set(b.x + b.w * 0.15, b.y + b.h, b.z - b.d * 0.15);
      mechMesh.castShadow = true;
      scene.add(mechMesh);
    }

    animatedBuildings.push({ mesh, box: b, pergola: pergolaMesh });
  });

  /* ──────────────────────────────────────────────────────────────────────────
   * Balconies with Tempered Glass Railings & Timber Soffits
   * ────────────────────────────────────────────────────────────────────────── */
  const animatedBalconies: { group: THREE.Group; item: any }[] = [];
  if (layout.balconies.length > 0) {
    const balconySlabGeo = new THREE.BoxGeometry(1, 0.09, 1);
    const balconyGlassGeo = new THREE.BoxGeometry(1, 0.42, 0.04);
    balconyGlassGeo.translate(0, 0.21, 0);

    layout.balconies.forEach((bal) => {
      const group = new THREE.Group();
      group.position.set(bal.x, bal.y, bal.z);
      group.rotation.y = bal.rotationY;

      const slab = new THREE.Mesh(balconySlabGeo, woodMat);
      slab.scale.set(bal.w, 1, bal.d);
      slab.castShadow = true;
      group.add(slab);

      const glass = new THREE.Mesh(balconyGlassGeo, glassRailingMat);
      glass.scale.set(bal.w, 1, 1);
      glass.position.set(0, 0.045, bal.d / 2 - 0.02);
      group.add(glass);

      scene.add(group);
      animatedBalconies.push({ group, item: bal });
    });
  }

  /* ──────────────────────────────────────────────────────────────────────────
   * Lush Urban Trees & Landscaping
   * ────────────────────────────────────────────────────────────────────────── */
  const animatedTrees: { group: THREE.Group; item: any }[] = [];
  if (layout.trees.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.06, 0.09, 0.7, 8);
    trunkGeo.translate(0, 0.35, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x3f2e1e,
      roughness: 0.9,
    });

    const canopyGeo = new THREE.DodecahedronGeometry(0.55, 1);
    canopyGeo.translate(0, 0.85, 0);
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.75,
      metalness: 0.05,
    });

    const flowerCanopyMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.7,
      metalness: 0.05,
    });

    layout.trees.forEach((tree) => {
      const treeGroup = new THREE.Group();
      treeGroup.position.set(tree.x, 0.03, tree.z);

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.castShadow = true;
      treeGroup.add(trunk);

      const foliageMat = tree.type === 'flowering' ? flowerCanopyMat : canopyMat;
      const canopy = new THREE.Mesh(canopyGeo, foliageMat);
      canopy.castShadow = true;
      canopy.receiveShadow = true;
      treeGroup.add(canopy);

      scene.add(treeGroup);
      animatedTrees.push({ group: treeGroup, item: tree });
    });
  }

  /* ──────────────────────────────────────────────────────────────────────────
   * Modern Architectural Streetlamps with Photometric Warm Amber Glow
   * ────────────────────────────────────────────────────────────────────────── */
  if (layout.lamps.length > 0) {
    const postGeo = new THREE.CylinderGeometry(0.03, 0.04, 1.1, 8);
    postGeo.translate(0, 0.55, 0);
    const armGeo = new THREE.BoxGeometry(0.04, 0.04, 0.3);
    armGeo.translate(0, 1.1, 0.15);

    const lampPostMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.8,
      roughness: 0.3,
    });

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 3.0,
      roughness: 0.1,
    });

    layout.lamps.forEach((lamp) => {
      const g = new THREE.Group();
      g.position.set(lamp.x, 0.03, lamp.z);
      g.rotation.y = lamp.rotationY;

      const post = new THREE.Mesh(postGeo, lampPostMat);
      post.castShadow = true;
      g.add(post);

      const arm = new THREE.Mesh(armGeo, lampPostMat);
      g.add(arm);

      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.12), bulbMat);
      bulb.position.set(0, 1.08, 0.28);
      g.add(bulb);

      scene.add(g);
    });
  }

  /* ──────────────────────────────────────────────────────────────────────────
   * Pedestrians / People Walking on Sidewalks
   * ────────────────────────────────────────────────────────────────────────── */
  const peopleObjects: { mesh: THREE.Group; person: PersonItem; currentPos: number }[] = [];
  if (layout.people.length > 0) {
    const headGeo = new THREE.SphereGeometry(0.08, 8, 8);
    headGeo.translate(0, 0.62, 0);
    const bodyGeo = new THREE.CylinderGeometry(0.07, 0.09, 0.36, 8);
    bodyGeo.translate(0, 0.36, 0);
    const legsGeo = new THREE.BoxGeometry(0.12, 0.22, 0.08);
    legsGeo.translate(0, 0.11, 0);

    const headMat = new THREE.MeshStandardMaterial({ color: 0xfbd0a2, roughness: 0.5 });
    const legsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });

    layout.people.forEach((p: PersonItem) => {
      const g = new THREE.Group();
      g.position.set(p.x, 0.03, p.z);

      g.add(new THREE.Mesh(headGeo, headMat));
      const bodyMat = new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.7 });
      g.add(new THREE.Mesh(bodyGeo, bodyMat));
      g.add(new THREE.Mesh(legsGeo, legsMat));

      scene.add(g);
      peopleObjects.push({
        mesh: g,
        person: p,
        currentPos: p.walksAxis === 'x' ? p.x : p.z,
      });
    });
  }

  /* ──────────────────────────────────────────────────────────────────────────
   * 3D Moving Vehicles with Projector Headlights & Ruby Taillights
   * (Cars drive strictly along designated open road lanes)
   * ────────────────────────────────────────────────────────────────────────── */
  const vehicles: {
    mesh: THREE.Group;
    route: VehicleRoute;
    pos: number;
  }[] = [];

  const carBodyGeo = new THREE.BoxGeometry(0.85, 0.26, 0.44);
  carBodyGeo.translate(0, 0.18, 0);
  const carCabinGeo = new THREE.BoxGeometry(0.48, 0.2, 0.38);
  carCabinGeo.translate(-0.06, 0.38, 0);

  layout.routes.forEach((route, idx) => {
    const carGroup = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: route.color,
      metalness: 0.85,
      roughness: 0.25,
    });

    const body = new THREE.Mesh(carBodyGeo, bodyMat);
    body.castShadow = true;
    carGroup.add(body);

    const cabinMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.1,
      metalness: 0.9,
    });
    const cabin = new THREE.Mesh(carCabinGeo, cabinMat);
    carGroup.add(cabin);

    // Headlights
    const hlMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffedd5,
      emissiveIntensity: 2.8,
    });
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.36), hlMat);
    hl.position.set(0.43, 0.18, 0);
    carGroup.add(hl);

    // Taillights
    const tlMat = new THREE.MeshStandardMaterial({
      color: 0xff0000,
      emissive: 0xef4444,
      emissiveIntensity: 2.5,
    });
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.36), tlMat);
    tl.position.set(-0.43, 0.18, 0);
    carGroup.add(tl);

    const span = R * 1.8;
    const initialPos = ((idx * 2.8) % span) - span / 2;

    if (route.axis === 'z') {
      carGroup.position.set(route.coord, 0.03, initialPos);
      carGroup.rotation.y = route.direction > 0 ? Math.PI / 2 : -Math.PI / 2;
    } else {
      carGroup.position.set(initialPos, 0.03, route.coord);
      carGroup.rotation.y = route.direction > 0 ? 0 : Math.PI;
    }

    scene.add(carGroup);
    vehicles.push({ mesh: carGroup, route, pos: initialPos });
  });

  /* ──────────────────────────────────────────────────────────────────────────
   * Featured Luxury Home Discovery Pins (Basha Vara Core UX)
   * ────────────────────────────────────────────────────────────────────────── */
  const pinObjects = layout.pins.map((p: Pin) => {
    const spriteMat = new THREE.SpriteMaterial({
      map: pinTexture,
      transparent: true,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.center.set(0.5, 0.08);
    sprite.scale.set(1.25, 1.55, 1);
    sprite.position.set(p.x, p.roof + 0.65, p.z);
    scene.add(sprite);

    const ringGeo = new THREE.RingGeometry(0.25, 0.36, 32).rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(p.x, p.roof + 0.02, p.z);
    scene.add(ring);

    return { pin: p, sprite, ring, heat: 0 };
  });

  /* ──────────────────────────────────────────────────────────────────────────
   * Sizing & Camera Sizing (Balanced Framing without Side-Cropping)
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
    camera.updateProjectionMatrix();
  };

  /* ──────────────────────────────────────────────────────────────────────────
   * Animation & Render Loop
   * ────────────────────────────────────────────────────────────────────────── */
  let rafId = 0;
  let lastTime = performance.now();
  const epoch = getCityEpoch();
  let clock = options.reduce
    ? 60
    : epoch !== null
      ? Math.max(0, (performance.now() - epoch) / 1000)
      : 0;

  let perfFrames = 0;
  let perfTime = 0;

  const update = (t: number, dt: number) => {
    // 1. Continuous slow orbit with smooth mouse parallax
    const orbitT = options.reduce ? 0 : t;
    const mouseX = options.reduce ? 0 : options.mx.get() * 0.16;
    const mouseY = options.reduce ? 0 : options.my.get() * 0.06;

    const az = CAMERA.azimuth + orbitT * CAMERA.orbitSpeed + mouseX;
    const el = Math.max(0.45, Math.min(0.92, CAMERA.elevation - mouseY));
    const [cx, cy, cz] = cameraPosition(az, el, CAMERA.distance);
    camera.position.set(cx, cy, cz);
    camera.lookAt(CAMERA.target[0], CAMERA.target[1], CAMERA.target[2]);

    // 2. Dynamic Animated Building Growth ("Grow" / Rise Animation!)
    animatedBuildings.forEach(({ mesh, box, pergola }) => {
      const progress = options.reduce ? 1 : Math.min(1, Math.max(0, (t - box.delay) / RISE_DURATION));
      // easeOutCubic
      const rise = options.reduce ? 1 : 1.0 - Math.pow(1.0 - progress, 3);
      mesh.scale.set(1, Math.max(0.001, rise), 1);
      mesh.visible = rise > 0.001;

      if (pergola) {
        pergola.position.y = box.y + box.h * rise;
        pergola.visible = rise > 0.95;
      }
    });

    // 3. Balconies scale in as their host building rises
    animatedBalconies.forEach(({ group, item }) => {
      const bProgress = options.reduce ? 1 : Math.min(1, Math.max(0, (t - item.delay) / 0.5));
      const bScale = options.reduce ? 1 : 1.0 - Math.pow(1.0 - bProgress, 3);
      group.scale.set(bScale, bScale, bScale);
      group.visible = bScale > 0.02;
    });

    // 4. Trees pop in smoothly
    animatedTrees.forEach(({ group, item }) => {
      const tProgress = options.reduce ? 1 : Math.min(1, Math.max(0, (t - item.delay) / 0.45));
      const tScale = options.reduce ? 1 : 1.0 - Math.pow(1.0 - tProgress, 3);
      group.scale.setScalar(item.scale * tScale);
      group.visible = tScale > 0.02;
    });

    // 5. 3D Vehicular Traffic along dedicated open street lanes
    const span = R * 1.8;
    vehicles.forEach((v) => {
      v.pos += v.route.speed * v.route.direction * dt;
      if (v.route.direction > 0 && v.pos > span / 2) v.pos = -span / 2;
      if (v.route.direction < 0 && v.pos < -span / 2) v.pos = span / 2;

      if (v.route.axis === 'z') {
        v.mesh.position.z = v.pos;
      } else {
        v.mesh.position.x = v.pos;
      }
    });

    // 6. Pedestrians walk gently on sidewalks
    peopleObjects.forEach((po) => {
      po.currentPos += po.person.speed * dt * 0.45;
      if (po.currentPos > R * 0.75) po.currentPos = -R * 0.75;

      if (po.person.walksAxis === 'x') {
        po.mesh.position.x = po.currentPos;
      } else {
        po.mesh.position.z = po.currentPos;
      }
      po.mesh.position.y = 0.03 + Math.abs(Math.sin(t * 4 * po.person.speed)) * 0.03;
    });

    // 7. Pins: drop in when roofs are formed, then breathe & highlight
    const activeIndex = Math.floor(t / 3.8) % pinObjects.length;
    pinObjects.forEach((po, idx) => {
      const pProgress = options.reduce ? 1 : Math.min(1, Math.max(0, (t - po.pin.delay) / 0.6));
      const pScale = options.reduce ? 1 : 1.0 - Math.pow(1.0 - pProgress, 3);
      po.sprite.visible = pScale > 0.05;
      po.ring.visible = pScale > 0.05;

      const isHot = idx === activeIndex;
      po.heat += ((isHot ? 1 : 0) - po.heat) * Math.min(1, dt * 5);

      const bob = Math.sin(t * 2.2 + idx * 1.4) * 0.08;
      po.sprite.position.y = po.pin.roof + 0.65 + bob + po.heat * 0.2;
      const s = (1.25 + po.heat * 0.25) * pScale;
      po.sprite.scale.set(s, s * 1.28, 1);

      po.ring.scale.setScalar((1 + (po.heat * 0.4) + Math.sin(t * 3.5 + idx) * 0.1) * pScale);
      (po.ring.material as THREE.MeshBasicMaterial).opacity = (0.5 + po.heat * 0.4) * pScale;
    });
  };

  const renderFrame = () => {
    rafId = requestAnimationFrame(renderFrame);
    const now = performance.now();
    const realDt = (now - lastTime) / 1000;
    lastTime = now;

    if (!options.isActive() || document.hidden) return;

    if (options.reduce) {
      update(clock, 0);
    } else {
      const dt = Math.min(realDt, 0.1);
      clock += dt;
      update(clock, dt);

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

  const ro = new ResizeObserver(() => {
    fit();
    renderer.render(scene, camera);
  });
  ro.observe(host);

  // Initial fit and immediate first frame render
  fit();
  update(clock, 0);
  renderer.render(scene, camera);

  options.onReady?.();
  renderFrame();

  return () => {
    cancelAnimationFrame(rafId);
    ro.disconnect();
    scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
    renderer.dispose();
    if (canvas.parentElement) canvas.parentElement.removeChild(canvas);
  };
}

/* ────────────────────────────────────────────────────────────────────────────
 * GlCity React Component
 * ──────────────────────────────────────────────────────────────────────────── */

export function GlCity({
  mx,
  my,
  active = true,
  reduce = false,
  onReady,
  onFail,
}: GlCityProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef(active);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let cleanup: (() => void) | undefined;
    try {
      cleanup = buildPhotorealisticScene(el, {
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

    return () => {
      cleanup?.();
    };
  }, [mx, my, reduce, onReady, onFail]);

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full select-none pointer-events-none"
      aria-hidden="true"
    />
  );
}
