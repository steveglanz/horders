import { describe, expect, it } from 'vitest';
import { coverOf, HERO_EDGE, HeroEdge } from '../client/heroedge';

// Batch 16 step 5zzf: the line round your hero while bodies cover it.
describe('hero edge', () => {
  it('measures the share of your figure a body covers', () => {
    const me = { x: 0, y: 0, w: 10, h: 20 };
    expect(coverOf(me, { x: 0, y: 0, w: 100, h: 100 })).toBe(1);
    expect(coverOf(me, { x: 5, y: 0, w: 10, h: 20 })).toBeCloseTo(0.5);
    expect(coverOf(me, { x: 30, y: 0, w: 10, h: 20 })).toBe(0);
  });

  it('is off alone, on when covered, and does not flicker between the two marks', () => {
    const e = new HeroEdge(), between = (HERO_EDGE.on + HERO_EDGE.off) / 2;
    expect(e.step(0, 1)).toBe(0);
    expect(e.step(between, 1)).toBe(0);
    expect(e.step(HERO_EDGE.on, 1)).toBe(1);
    expect(e.step(between, 1)).toBe(1);
    expect(e.step(0, HERO_EDGE.fade / 2)).toBeCloseTo(0.5);
    expect(e.step(0, 1)).toBe(0);
  });
});
