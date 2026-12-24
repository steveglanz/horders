import { describe, expect, it } from 'vitest';
import { BOSS_FLOOR_PX as N, paintBossFloor, type BossFloor } from '../client/hd2d/bossfloors';
import { PLACE_LOOK } from '../client/hd2d/kilnroom';

const FLOORS: BossFloor[] = ['forgebed', 'turntable', 'moulds', 'vaultdoor', 'grate'];
// Every ramp the same five greys, so a texel's red channel is its step: the shape alone, no colour.
const GREY = ['#000000', '#010101', '#020202', '#030303', '#040404', '#050505'];
const RAMPS = Array.from({ length: 4 }, () => ({ steps: GREY, base: 3 }));
const steps = (f: BossFloor) => { const d = paintBossFloor(f, RAMPS, (v) => Math.floor(v + 0.5)), a = new Uint8Array(N * N); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] ? d[i * 4] : 255; return a; };

describe('boss room floors painted whole (batch 18 row 9)', () => {
  it('the five rooms the testers named each have one', () => {
    for (const p of ['hammerdeep', 'pressworks', 'crucible', 'hoard', 'flue']) expect(PLACE_LOOK[p]!.bossFloor?.whole, p).toBe(true);
  });
  it.each(FLOORS)('%s covers the disc and never repeats as the 208 px tile did', (f) => {
    const a = steps(f); let holes = 0, same = 0, n = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = a[y * N + x], inside = Math.hypot(x - N / 2, y - N / 2) < N / 2 - 3;
      if (inside && v === 255) holes++;
      if (inside && x + 208 < N && a[y * N + x + 208] !== 255) { n++; if (a[y * N + x + 208] === v) same++; }
    }
    expect(holes).toBe(0);
    expect(same / n).toBeLessThan(0.75);
  });
});
