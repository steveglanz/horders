import { describe, expect, it } from 'vitest';
import { World, FILL_PLAYER_JOB } from '../sim/world';

// Batch 16 step 5zm (Steve's pick, 20 Dec 2026): in a Fill run the bots deal less, take more at the boss, the foes
// carry less health, and the player's own spread mark stays where they stood. Real co-op and solo are unchanged.
const party = (fillBots: number) => new World({
  seed: 3, dungeon: 'ashvents', tier: 9, cls: 'emberwright',
  party: [{ cls: 'bulwark', name: 'b1' }, { cls: 'lumen', name: 'b2' }, { cls: 'duskblade', name: 'b3' }],
  partySize: 4, fillBots,
} as never);
type W = { use(k: number): void; dmgMult: number; heroes: unknown[] };

describe('FILL_PLAYER_JOB (step 5zm)', () => {
  it('a Fill bot deals botDmg of what the same hero deals in real co-op; the player is unchanged', () => {
    const fill = party(3) as unknown as W, real = party(0) as unknown as W;
    fill.use(0); real.use(0);
    expect(fill.dmgMult).toBeCloseTo(real.dmgMult);
    fill.use(2); real.use(2);
    expect(fill.dmgMult).toBeCloseTo(real.dmgMult * FILL_PLAYER_JOB.botDmg);
  });

  it('stays a small push (bots still help, foes shrink less than bots soften)', () => {
    expect(FILL_PLAYER_JOB.botDmg).toBeGreaterThanOrEqual(0.7);
    expect(FILL_PLAYER_JOB.hp).toBeGreaterThanOrEqual(FILL_PLAYER_JOB.botDmg);
    expect(FILL_PLAYER_JOB.plant).toBeLessThanOrEqual(0.4);
  });
});
