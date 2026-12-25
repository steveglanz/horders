import { describe, expect, it } from 'vitest';
import { HERO_MIN_PX, LEAN, leanKeeping, roomLean, withWall, roomZoom, zoomCap } from '../client/camera';
import { SIZE } from '../client/style';

// Vision v2 camera rule (CP2): the hero stays inside SIZE.heroPx at 390x844, so a room may zoom out only while it
// keeps the hero at HERO_MIN_PX or more (tools/heroheight.cjs measures the real build).
describe('camera rule', () => {
  it('has one hero-height number: the floor is the top of SIZE.heroPx (56-64 px at 390x844)', () => {
    // 70 until 11 Dec 2026, 85 (a 430x932 reading) until 18 Dec; the band's top since batch 15 step 8 (polish.md F5).
    // The band was 70-80 until Steve's 20 Dec playtest ("hero is just way too big"); now 56-64.
    expect(SIZE.heroPx).toEqual([56, 64]);
    expect(HERO_MIN_PX).toBe(SIZE.heroPx[1]);
  });

  it('lets the room fit zoom out only while the hero stays at least the band top tall', () => {
    // A hero 95 px tall at zoom 1 (a desktop): a little room to pull back.
    expect(zoomCap(95)).toBeCloseTo(95 / 64);
    expect(95 / zoomCap(95)).toBeGreaterThanOrEqual(HERO_MIN_PX - 1e-9);
    // Inside the band, as on a 390x844 phone (about 60 px in a room, 63 in a corridor): never zooms out.
    expect(zoomCap(60)).toBe(1);
    expect(zoomCap(63)).toBe(1);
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

// Batch 16 step 5zzzzzn: in a fight the camera leans off the dark past a room's walls (GameScene.leanIn; the real build is
// measured by tools/fightview5zzzzzn.cjs).
describe('the lean toward the room', () => {
  const v = { side: 320, up: 600, down: 600 }, room = (x: number, y: number) => Math.hypot(x, y) <= 340;
  /** The share of the picture past the walls with the camera `c` off the hero at (px, py). */
  const dark = (px: number, py: number, c: { x: number; y: number }) => { let n = 0, out = 0; for (let i = 0; i < 40; i++) for (let j = 0; j < 60; j++) { n++; if (!room(px + c.x + ((i + 0.5) / 20 - 1) * v.side, py + c.y + ((j + 0.5) / 30 - 1) * v.up)) out++; } return out / n; };

  it('stays on you in mid-room', () => {
    const l = roomLean(room, 0, 0, v);
    expect(Math.abs(l.x)).toBeLessThan(1e-6);
    expect(Math.abs(l.y)).toBeLessThan(1e-6);
  });

  it('leans in from every wall and shows more floor', () => {
    for (let a = 0; a < 8; a++) {
      const px = Math.cos((a * Math.PI) / 4) * 320, py = Math.sin((a * Math.PI) / 4) * 320, l = roomLean(room, px, py, v);
      expect(l.x * px + l.y * py).toBeLessThan(0);
      // (Less to win up and down: this picture is nearly twice as tall as the room.)
      expect(dark(px, py, l)).toBeLessThan(dark(px, py, { x: 0, y: 0 }) - (a % 4 === 2 ? 0.01 : 0.05));
    }
  });

  it('keeps you LEAN.side of the width from the picture\'s edge', () => {
    const wall = (x: number) => x <= 0; // a straight wall at your right hand
    expect(Math.abs(roomLean(wall, 0, 0, v).x)).toBeLessThanOrEqual(v.side * (1 - 2 * LEAN.side) + 1e-9);
  });

  it('never pushes a near foe or mark that showed out of the picture', () => {
    expect(leanKeeping([{ x: -250, y: 0 }], { x: 180, y: 0 }, v).x).toBe(-250 + 320 - LEAN.keep);
    expect(leanKeeping([{ x: 250, y: 580 }], { x: -180, y: -200 }, v)).toEqual({ x: 250 - 320 + LEAN.keep, y: 0 });
    expect(leanKeeping([{ x: 250, y: -300 }], { x: 180, y: -200 }, v)).toEqual({ x: 180, y: -200 });
  });

  it('counts the far wall as part of the picture, so a raid arena sits lower and less dark shows under it', () => {
    const seen = withWall(room, LEAN.arenaWall);
    expect(seen(0, -340 - LEAN.arenaWall + 5)).toBe(true); // the wall behind the far edge
    expect(seen(0, 345)).toBe(false); // nothing stands on the near edge
    expect(seen(345, 0)).toBe(false);
    expect(roomLean(seen, 0, 0, v).y).toBeLessThan(roomLean(room, 0, 0, v).y - 20);
  });
});
