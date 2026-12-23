import { describe, expect, it } from 'vitest';
import { FLOOR_PX, paintPattern, type FloorPattern } from '../client/hd2d/floors';
import { PLACE_LOOK } from '../client/hd2d/kilnroom';

/** The pattern's ramp steps with no wear and no dither: its shape alone, no colour. */
function paint(p: FloorPattern): Int8Array {
  const a = new Int8Array(FLOOR_PX * FLOOR_PX).fill(-100);
  paintPattern(p, 3, { set: (x, y, s) => { a[y * FLOOR_PX + x] = s; }, dith: (v) => Math.floor(v + 0.5), wear: () => 0, broad: () => 0 });
  return a;
}

describe('every place has its own floor (batch 18 step 4)', () => {
  const pats = Object.values(PLACE_LOOK).map((l) => l!.pattern);
  it('no two places share a pattern', () => { expect(pats.length).toBe(11); expect(new Set(pats).size).toBe(pats.length); });
  it('told apart with the colour gone: any two differ on a tenth of the floor or more', () => {
    const art = pats.map(paint);
    for (let i = 0; i < art.length; i++) for (let j = i + 1; j < art.length; j++) {
      let d = 0; art[i].forEach((v, k) => { if (v !== art[j][k]) d++; });
      expect(d / art[i].length, `${pats[i]} and ${pats[j]}`).toBeGreaterThan(0.1);
    }
  });
  it.each(pats)('%s paints every texel, mostly floor and not joints', (p) => {
    const a = paint(p);
    expect(a.includes(-100)).toBe(false);
    expect(a.filter((v) => v <= 0).length / a.length).toBeLessThan(0.3);
  });
});
