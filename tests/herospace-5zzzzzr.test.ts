import { describe, expect, it } from 'vitest';
import { BESIDE, besideHero, overlaps, stepAside, type Box } from '../client/besidehero';
import { HERO_SPACE, heroSpace, OneNumber } from '../client/herospace';

// Batch 16 step 5zzzzzr: one rule for who may draw where your hero stands (client/herospace.ts).
const me: Box = { l: 100, r: 124, t: 200, b: 240 };
const at = (x: number, y: number): Box => ({ l: x - 10, r: x + 10, t: y - 5, b: y + 5 });

describe('step 5zzzzzr: your hero\'s space', () => {
  it('is the figure and some air all round it', () => {
    const s = heroSpace(me);
    expect(s.l).toBeLessThan(me.l); expect(s.r).toBeGreaterThan(me.r); expect(s.t).toBeLessThan(me.t); expect(s.b).toBeGreaterThan(me.b);
    expect(s.r - me.r).toBeCloseTo(HERO_SPACE.side * 40);
  });
  it('lets one damage number that would land in it be drawn, and every number away from it', () => {
    const space = heroSpace(me), one = new OneNumber();
    one.begin();
    expect(one.offer(at(300, 220), space)).toBe(true);
    expect(one.offer(at(112, 220), space)).toBe(true);
    expect(one.offer(at(118, 210), space)).toBe(false);
    expect(one.offer(at(300, 260), space)).toBe(true);
    one.begin();
    expect(one.offer(at(118, 210), space)).toBe(true);
    expect(one.offer(at(112, 220), undefined)).toBe(true);
  });
  it('puts that number outside the space', () => {
    const space = heroSpace(me), x = besideHero(112, 10, 215, 225, space, 2);
    expect(overlaps(at(x, 220), space)).toBe(false);
  });
  it('draws a foe on top of you nearly clear of you, but never far from its spot', () => {
    expect(stepAside(0, 0, 40, 60, 1)).toBeCloseTo(40 * BESIDE.apart);
    expect(40 * BESIDE.apart).toBeGreaterThan(36);
    expect(stepAside(0, 0, 200, 60, 1)).toBe(BESIDE.most);
  });
});
