import { describe, expect, it } from 'vitest';
import { PUFF_PX, SHAFT_STOPS, puffFade, puffTone } from '../client/hd2d/puffs';
import { surfaced } from '../client/hd2d/solidgeo';
import { themeProp } from '../client/hd2d/hallsthemes';

/** Batch 18 step 3: smoke, shafts and the shapes that had no surface. */
describe('pixel smoke, soft shafts and surfaces', () => {
  it('draws a puff in three tones with clear corners', () => {
    const n = PUFF_PX, tones = new Set<number>();
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) tones.add(puffTone(x, y, n));
    expect([...tones].sort()).toEqual([0, 1, 2, 3]);
    for (const [x, y] of [[0, 0], [n - 1, 0], [0, n - 1], [n - 1, n - 1]]) expect(puffTone(x, y, n)).toBe(0);
  });

  it('never pops a puff in or out', () => {
    expect(puffFade(0)).toBe(0); expect(puffFade(0.999)).toBeLessThanOrEqual(0.2); expect(puffFade(0.4)).toBe(1);
  });

  it('ends a light shaft above the floor', () => {
    expect(SHAFT_STOPS[0]).toEqual([0, 0]);
    for (const [at, a] of SHAFT_STOPS) if (at >= 0.9) expect(a).toBe(0);
  });

  it('gives every solid part a surface but what glows', () => {
    const g = null as never, slag = ['#000'], iron = ['#111'];
    const out = surfaced([{ g, ramp: iron, base: 1 }, { g, ramp: slag, base: 1 }, { g, ramp: iron, base: 1, glow: 0.4 }, { g, ramp: iron, base: 1, grain: 2 }], [[slag, 4]]);
    expect(out.map((p) => p.grain)).toEqual([1, 4, undefined, 2]);
  });

  it('makes the pumice pitted rock, not smooth balls', () => {
    const g = themeProp('pumice'), stone = g.attributes.stone.array as Float32Array, nm = g.attributes.normal;
    expect(stone.every((v) => v === -1)).toBe(true);
    for (let i = 0; i < nm.count; i += 3) for (const k of [1, 2]) expect(nm.getX(i + k)).toBeCloseTo(nm.getX(i), 4);
  });
});
