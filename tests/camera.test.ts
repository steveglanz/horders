import { describe, expect, it } from 'vitest';
import { HERO_MIN_PX, roomZoom, zoomCap } from '../client/camera';
import { SIZE } from '../client/style';

// Vision v2 camera rule (CP2): the hero stays 70 to 80 px tall at 390x844, so a room may zoom out only while it
// keeps the hero at HERO_MIN_PX or more (tools/heroheight.cjs measures the real build).
describe('camera rule', () => {
  it('has one hero-height number: the floor is the top of SIZE.heroPx (70-80 px at 390x844)', () => {
    // 70 until 11 Dec 2026, 85 (a 430x932 reading) until 18 Dec; now the band's top (batch 15 step 8, polish.md F5).
    expect(SIZE.heroPx).toEqual([70, 80]);
    expect(HERO_MIN_PX).toBe(SIZE.heroPx[1]);
  });

  it('lets the room fit zoom out only while the hero stays at least the band top tall', () => {
    // A hero 95 px tall at zoom 1 (a desktop): a little room to pull back.
    expect(zoomCap(95)).toBeCloseTo(95 / 80);
    expect(95 / zoomCap(95)).toBeGreaterThanOrEqual(HERO_MIN_PX - 1e-9);
    // Inside the band, as on a 390x844 phone (73.7 px room, 77.2 px corridor): never zooms out.
    expect(zoomCap(73.7)).toBe(1);
    expect(zoomCap(77.2)).toBe(1);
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
