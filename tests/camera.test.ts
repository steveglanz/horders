import { describe, expect, it } from 'vitest';
import { HERO_MIN_PX, roomZoom, zoomCap } from '../client/camera';

// Vision v2 camera rule (CP2): the hero stays 70 to 80 px tall at 390x844, so a room may zoom out only while it
// keeps the hero at HERO_MIN_PX or more (tools/heroheight.cjs measures the real build).
describe('camera rule', () => {
  it('lets the room fit zoom out only while the hero stays at least 85 px tall', () => {
    // 70 until 11 Dec 2026; heroes on the foes' pixel grid and a figure-height measure raised it (Steve: bigger heroes).
    expect(HERO_MIN_PX).toBe(85);
    // A hero 95 px tall at zoom 1: a little room to pull back.
    expect(zoomCap(95)).toBeCloseTo(95 / 85);
    expect(95 / zoomCap(95)).toBeGreaterThanOrEqual(HERO_MIN_PX - 1e-9);
    // Already under the floor: never zooms out.
    expect(zoomCap(75)).toBe(1);
    expect(zoomCap(0)).toBe(1);
    expect(zoomCap(Number.NaN)).toBe(1);
  });

  it('fits a big room only as far as the cap allows', () => {
    // Before CP2 a 300-unit room on a 500-unit view zoomed out 1.36x and a big one 2x (hero ~39 px on a phone).
    expect(roomZoom(300, 500, 9)).toBeCloseTo(680 / 500);
    expect(roomZoom(600, 500, 9)).toBe(2);
    expect(roomZoom(600, 500, 1.07)).toBeCloseTo(1.07);
    expect(roomZoom(100, 500, 1.07)).toBe(1);
  });
});
