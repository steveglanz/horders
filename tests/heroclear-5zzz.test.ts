import { describe, expect, it } from 'vitest';
import { clearY, overlaps, type Box } from '../client/besidehero';

// Batch 16 step 5zzz: a damage number steps to the nearest clear spot, or is left off (undefined).
const at = (y: number): Box => ({ l: 0, r: 20, t: y - 5, b: y + 5 });
describe('step 5zzz: words that keep clear of each other', () => {
  it('stays put when nothing is in the way, or what is there is to the side', () => {
    expect(clearY(at(50), [], 0, 100, 1)).toBe(50);
    expect(clearY(at(50), [{ l: 30, r: 40, t: 0, b: 100 }], 0, 100, 1)).toBe(50);
  });
  it('steps to the nearer side, past a second word in the way', () => {
    expect(clearY(at(52), [at(50)], 0, 100, 1)).toBe(61);
    const y = clearY(at(52), [at(50), at(61)], 0, 100, 1)!;
    expect(y).toBe(39);
    expect([at(50), at(61)].some((q) => overlaps(at(y), q))).toBe(false);
  });
  it('has no spot when the room is full', () => {
    expect(clearY(at(50), [{ l: 0, r: 20, t: 4, b: 96 }], 0, 100, 1)).toBeUndefined();
  });
});
