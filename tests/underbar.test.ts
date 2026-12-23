import { describe, expect, it } from 'vitest';
import { barMarks, isUnderBar } from '../client/underbar';

const bar = { left: 160, top: 300 };

describe('foes behind the action bar (batch 17 step 7)', () => {
  it('only counts spots behind the bar', () => {
    expect(isUnderBar(200, 400, bar)).toBe(true);
    expect(isUnderBar(150, 400, bar)).toBe(false);
    expect(isUnderBar(200, 290, bar)).toBe(false);
    expect(isUnderBar(200, 400, undefined)).toBe(false);
  });
  it('marks the nearest edge, outside the bar, pointing in', () => {
    const [m, ...rest] = barMarks([{ x: 180, y: 420, big: false }], bar, 568, 20);
    expect(rest).toEqual([]);
    expect(m).toEqual({ x: 140, y: 420, a: 0, n: 1, big: false });
    expect(barMarks([{ x: 280, y: 320, big: true }], bar, 568, 20)).toEqual([{ x: 280, y: 280, a: Math.PI / 2, n: 1, big: true }]);
  });
  it('gives a crowd one mark a side and stays on screen', () => {
    const m = barMarks([{ x: 170, y: 560, big: false }, { x: 180, y: 564, big: true }, { x: 300, y: 310, big: false }], bar, 568, 20);
    expect(m).toHaveLength(2);
    expect(m[0]).toMatchObject({ x: 140, y: 548, n: 2, big: true });
    expect(barMarks([], bar, 568, 20)).toEqual([]);
  });
});
