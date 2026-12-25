import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { OMEN_TUNING } from '../sim/content/omens';
import type { ClassId } from '../sim/content/emberwright';

// 25 Dec 2026: a Fire Circle (the Kindled Dead Omen) had grown to 27-46% of a lone hero's health (balance.md "The Glarewell for casual players").
const circle = (cls: ClassId, opts: object = {}): { hit: number; maxHp: number } => {
  const w = new World({ seed: 3, dungeon: 'glarewell', tier: 8, cls, halls: true, omens: ['kindledDead'], heroLevel: 6, unlockLevel: 6, runsDone: 9, ...opts } as never);
  const priv = w as unknown as { kindledHit(): number; tierDamage: number };
  return { hit: priv.kindledHit() * priv.tierDamage * w.harderHit, maxHp: w.player.maxHp };
};

describe('Kindled Dead: one Fire Circle', () => {
  for (const cls of ['emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder'] as ClassId[]) it(`costs a lone ${cls} at most its share of health`, () => {
    const { hit, maxHp } = circle(cls);
    expect(hit).toBeGreaterThan(0);
    expect(hit).toBeLessThanOrEqual(maxHp * OMEN_TUNING.kindledShare + 1e-6);
  });
  // Batch 20 step 1: a Key's level had grown it past everything else in the rooms.
  for (const keyLevel of [5, 40]) it(`is capped the same on a Key +${keyLevel}`, () => {
    const { hit, maxHp } = circle('duskblade', { tier: 15, keyLevel });
    expect(hit).toBeCloseTo(maxHp * OMEN_TUNING.kindledShare);
  });
  it('is not capped in a party', () => {
    const { hit, maxHp } = circle('duskblade', { tier: 15, keyLevel: 20, party: [{ cls: 'lumen' }], partySize: 2 });
    expect(hit).toBeGreaterThan(maxHp * OMEN_TUNING.kindledShare);
  });
});
