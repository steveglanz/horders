import { describe, expect, it } from 'vitest';
import { World, PLACE_HP } from '../sim/world';
import { LIKE } from '../sim/content/enemies';

// Batch 16 step 5j (docs/design/fight-danger.md "Step 5j built"): the Ashvents cut two long rooms with a per-kind share.
type Inner = { spawn(kind: string, x: number, y: number): number; enemies: { maxHp: number }[] };

function world(dungeon: 'ashvents' | 'hammerdeep'): Inner {
  return new World({
    seed: 3, dungeon, tier: 9, cls: 'emberwright', heroLevel: 9,
    party: [{ cls: 'bulwark', name: 'b1' }, { cls: 'lumen', name: 'b2' }, { cls: 'duskblade', name: 'b3' }], fillBots: 3,
  } as never) as unknown as Inner;
}

describe('PLACE_HP kinds', () => {
  it('the Ashvents Firebox and Chimney Pot carry their share of the health of the foe they fight as', () => {
    const kinds = PLACE_HP.ashvents?.kinds ?? {};
    expect(Object.keys(kinds).sort()).toEqual(['chimneyPot', 'firebox']);
    const w = world('ashvents');
    for (const [k, share] of Object.entries(kinds)) {
      expect(share).toBeGreaterThan(0.5);
      expect(share).toBeLessThan(1);
      const own = w.enemies[w.spawn(k, 300, 0)].maxHp;
      const base = w.enemies[w.spawn(LIKE[k as keyof typeof LIKE]!, 300, 0)].maxHp;
      expect(own / base).toBeCloseTo(share!, 5);
    }
  });
  it('no other place has a per-kind share yet', () => {
    for (const [id, t] of Object.entries(PLACE_HP)) if (id !== 'ashvents') expect(t?.kinds, id).toBeUndefined();
  });
});
