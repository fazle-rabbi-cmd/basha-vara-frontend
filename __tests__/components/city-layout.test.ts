import { describe, expect, it } from 'vitest';
import {
  CAMERA,
  CITY,
  cameraPosition,
  createProjector,
  getCityLayout,
  lakeDistance,
} from '@/components/features/hero/components/city/city-layout';

describe('City Layout — Architectural Masterplan', () => {
  it('should generate a seeded layout with all residential components', () => {
    const layout = getCityLayout();

    expect(layout.boxes.length).toBeGreaterThan(10);
    expect(layout.balconies.length).toBeGreaterThan(10);
    expect(layout.trees.length).toBeGreaterThan(15);
    expect(layout.lamps.length).toBeGreaterThan(10);
    expect(layout.pins.length).toBeGreaterThanOrEqual(4);
    expect(layout.beacons.length).toBeGreaterThanOrEqual(1);
    expect(layout.routes.length).toBeGreaterThan(0);
  });

  it('should include the hero luxury residential tower with lobby and balconies', () => {
    const layout = getCityLayout();
    const heroLobby = layout.boxes.find((b) => b.id === 'hero-lobby');
    const heroBody = layout.boxes.find((b) => b.id === 'hero-body');
    const heroPenthouse = layout.boxes.find((b) => b.id === 'hero-penthouse');

    expect(heroLobby).toBeDefined();
    expect(heroLobby?.hasLobby).toBe(true);
    expect(heroBody).toBeDefined();
    expect(heroBody?.hasBalconies).toBe(true);
    expect(heroPenthouse).toBeDefined();
    expect(heroPenthouse?.hasPergola).toBe(true);
  });

  it('should calculate camera positions for orbital elevation and distance', () => {
    const pos = cameraPosition(CAMERA.azimuth, CAMERA.elevation, CAMERA.distance);
    expect(pos).toHaveLength(3);
    expect(pos[1]).toBeGreaterThan(0); // Camera is elevated above horizon
  });

  it('should project 3D world coordinates into 2D screen coordinates', () => {
    const projector = createProjector(CAMERA.azimuth, CAMERA.elevation);
    const screenPt = projector.project(0, 0, 0);

    expect(screenPt).toHaveLength(3);
    // Center of 1000x1000 viewbox is roughly (500, 500)
    expect(screenPt[0]).toBeGreaterThan(200);
    expect(screenPt[0]).toBeLessThan(800);
    expect(screenPt[1]).toBeGreaterThan(200);
    expect(screenPt[1]).toBeLessThan(800);
  });

  it('should calculate lake distance correctly', () => {
    const dist = lakeDistance(0, 5.6);
    expect(dist).toBeGreaterThanOrEqual(0);
  });
});
