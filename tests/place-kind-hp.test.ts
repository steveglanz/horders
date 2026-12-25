import { describe, expect, it } from 'vitest';
import { World, PLACE_HP } from '../sim/world';
import { LIKE } from '../sim/content/enemies';

// Batch 16 step 5j (docs/design/fight-danger.md "Step 5j built"): the Ashvents cut two long rooms with a per-kind share.
// 25 Dec 2026 ("The Pressworks' Hand Press" there): so does the Pressworks, whose named foe is nearly always the Hand Press,
// and the Hammerdeep (the Anvil Guard).
type Inner = { spawn(kind: string, x: number, y: number): number; enemies: { maxHp: number }[] };

function world(dungeon: 'ashvents' | 'pressworks' | 'hammerdeep'): Inner {
  return new World({
    seed: 3, dungeon, tier: { ashvents: 9, pressworks: 10, hammerdeep: 6 }[dungeon], cls: 'emberwright', heroLevel: 9,
    party: [{ cls: 'bulwark', name: 'b1' }, { cls: 'lumen', name: 'b2' }, { cls: 'duskblade', name: 'b3' }], fillBots: 3,
  } as never) as unknown as Inner;
}

describe('PLACE_HP kinds', () => {
  const PLACE_KINDS = { ashvents: ['chimneyPot', 'firebox'], pressworks: ['handPress'], hammerdeep: ['anvilGuard'] } as const;
  for (const place of ['ashvents', 'pressworks', 'hammerdeep'] as const) it(`the ${place} foes with a share carry it of the health of the foe they fight as`, () => {
    const kinds = PLACE_HP[place]?.kinds ?? {};
    expect(Object.keys(kinds).sort()).toEqual([...PLACE_KINDS[place]]);
    const w = world(place);
    for (const [k, share] of Object.entries(kinds)) {
      expect(share).toBeGreaterThan(0.5);
      expect(share).toBeLessThan(1);
      const own = w.enemies[w.spawn(k, 300, 0)].maxHp;
      const base = w.enemies[w.spawn(LIKE[k as keyof typeof LIKE]!, 300, 0)].maxHp;
      expect(own / base).toBeCloseTo(share!, 5);
    }
  });
  it('no other place has a per-kind share yet', () => {
    for (const [id, t] of Object.entries(PLACE_HP)) if (!(id in PLACE_KINDS)) expect(t?.kinds, id).toBeUndefined();
  });
});
