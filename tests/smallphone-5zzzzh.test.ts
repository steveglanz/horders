import { describe, expect, it } from 'vitest';
import { signLift } from '../client/besidehero';
import { CAST_NEAR, foeNear, WORD_LINES } from '../client/coach';
import { World } from '../sim/world';

// Batch 16 step 5zzzzh (5zzzzg panel, 23 Dec 2026): words over the fight on a small phone; the screens are in tools/smallphone5zzzzh.cjs.
describe('a sign past the top edge', () => {
  const sign = (t: number) => ({ l: 100, r: 300, t, b: t + 30 });
  it('comes down to just under the top HUD, or is left off when that is too far from its own thing', () => {
    expect(signLift(sign(90), [], undefined, 100, 500, 0)).toBe(14);
    expect(signLift(sign(-10), [], undefined, 130, 500, 0)).toBeUndefined();
    expect(signLift(sign(200), [], undefined, 100, 500, 0)).toBe(0);
  });
});

describe('"Tap to cast"', () => {
  it('waits for a fight with a foe near', () => {
    const player = { x: 0, y: 0 }, foe = (x: number, alive = true) => ({ x, y: 0, alive });
    const w = (phase: string, ...enemies: object[]) => ({ phase, player, enemies }) as unknown as World;
    expect(foeNear(w('fight', foe(CAST_NEAR - 1)))).toBe(true);
    expect(foeNear(w('fight', foe(CAST_NEAR + 1), foe(50, false)))).toBe(false);
    expect(foeNear(w('cleared', foe(50)))).toBe(false);
  });
});

it('the Overheat tip speaks of the fight that is over', () => {
  expect(WORD_LINES.overheat(new World({ seed: 1, cls: 'emberwright' }))).toMatch(/^In that fight /);
});
