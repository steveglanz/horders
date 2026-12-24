// Batch L step L2b (docs/design/loot-chase.md section 9): a Treasure copy can give the held one a better roll.
import { describe, expect, it } from 'vitest';
import { applyRun, betterRoll, itemScore, makeItem, newHero, rollWords, treasureLine } from '../sim/hero';
import { Rng } from '../sim/rng';
import { Item, RARITY, TREASURES, TREASURE_ROLL, TreasureId } from '../sim/content/items';
import type { RunSummary } from '../sim/world';

function treasureItem(id: TreasureId, itemId: string, rarity: Item['rarity'], ilvl: number, seed = 1): Item {
  const t = TREASURES[id];
  // Batch L step L3: a ring Treasure asked for in the ring slot is a strong chest ring; name it outright so held and copy match.
  if (t.slot === 'ring') return makeItem(new Rng(seed), itemId, 'ring', rarity, ilvl, t.cls ?? 'emberwright', t.place, t);
  for (let n = seed; n < seed + 200; n++) {
    for (const slot of ['ring', 'weapon', 'head', 'chest', 'hands', 'trinket'] as const) {
      const o = makeItem(new Rng(n), itemId, slot, rarity, ilvl, t.cls ?? 'emberwright', t.place);
      if (o.treasure === id) return o;
    }
  }
  throw new Error('no treasure');
}
/** `held`'s own roll, copied at `ilvl` with every bonus stat `by` times as good (step 5zzzzzg: a roll that lowers a stat is never taken). */
const rolled = (held: Item, id: string, ilvl: number, by: number): Item =>
  ({ ...held, id, rank: 1, ilvl, stats: held.stats.map((x, k) => ({ stat: x.stat, value: Math.round(x.value * ((ilvl + 5) / (held.ilvl + 5)) * (k ? by : 1) * 10) / 10 })) });
const run = (): RunSummary => ({ victory: false, fightsCleared: 1, tier: 1, dungeon: 'kiln', time: 60 } as unknown as RunSummary);
const bare = (it: Item) => itemScore({ ...it, treasure: undefined, mythic: undefined });

describe('L2b better roll', () => {
  it('scales the copy to the held item level and only takes it when clearly better', () => {
    const held = { ...treasureItem('tastersRing', 'i1', 'mythic', 47), rank: 3 };
    let found = 0;
    for (const by of [0.9, 1, 1.05, 1.2]) {
      const copy = rolled(held, 'i2', 40, by);
      const r = betterRoll(copy, held, {});
      if (!r) continue;
      found++;
      const after = bare({ ...held, stats: r.stats });
      expect(after).toBeGreaterThanOrEqual(bare(held) * (1 + TREASURE_ROLL.min) - 1e-9);
      expect(r.stats[0].value).toBe(held.stats[0].value); // main stat set by the held item level
    }
    expect(found).toBe(2);
    // A less rare copy (fewer bonus stats) never gives a roll.
    expect(betterRoll(treasureItem('tastersRing', 'i3', 'epic', 60), held, {})).toBeUndefined();
  });

  it('a rank-3 copy with a better roll gives it, pays no embers and says so', () => {
    const h = newHero();
    const held = { ...treasureItem('tastersRing', 'i1', 'mythic', 47), rank: 3 };
    h.inventory.push(held);
    h.equipped.ring = held.id;
    h.nextItemId = 2;
    const copy = rolled(held, 'i2', 45, 1.2);
    const want = betterRoll(copy, held, {})!;
    const before = h.embers;
    const r = applyRun(h, 9, run(), false, [copy], []);
    expect(held.stats).toEqual(want.stats);
    expect(held.ilvl).toBe(47);
    expect(held.rarity).toBe('mythic');
    expect(r.treasures).toEqual([{ treasure: 'tastersRing', rank: 3, roll: want.gain, moves: want.moves }]);
    expect(h.embers - before - (r.carriedEmbers ?? 0)).toBe(0);
    expect(treasureLine(r.treasures![0])).toBe(`Your Taster's Ring took a better roll: ${rollWords(want)}.`);
  });

  it('a rank-3 copy with a worse roll still breaks down for embers', () => {
    const h = newHero();
    const held = { ...treasureItem('tastersRing', 'i1', 'mythic', 47), rank: 3 };
    h.inventory.push(held);
    h.nextItemId = 2;
    let copy: Item | undefined;
    for (let s = 1; s < 200 && !copy; s++) { const c = treasureItem('tastersRing', 'i2', 'mythic', 45, s); if (!betterRoll(c, held, {})) copy = c; }
    const stats = held.stats.map((x) => ({ ...x }));
    const r = applyRun(h, 9, run(), false, [copy!], []);
    expect(held.stats).toEqual(stats);
    expect(r.treasures).toEqual([{ treasure: 'tastersRing', rank: 3, embers: RARITY.mythic.salvage }]);
  });
});
