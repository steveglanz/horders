import { describe, expect, it } from 'vitest';
import { applyDeeper, applyRun, liveCopies, makeItem, newHero, type HeroProfile } from '../sim/hero';
import { treasurePool, TREASURE_MAX_RANK } from '../sim/content/items';
import { chestPick } from '../client/winflow';
import { Rng } from '../sim/rng';

// Batch L step L7g (loot-chase.md section 18): no chest headline or Deeper Door item that only breaks down for embers.
const t = treasurePool('kiln', 'emberwright')[0];
const held = (rank: number, ilvl = 60): HeroProfile => {
  const h = newHero();
  h.cls = 'emberwright';
  const it = makeItem(new Rng(1), 'i1', t.slot, 'mythic', ilvl, 'emberwright', 'kiln', t);
  it.rank = rank;
  h.inventory.push(it);
  h.nextItemId = 2;
  return h;
};
const copy = (id: string, rarity: 'epic' | 'mythic', ilvl: number) => makeItem(new Rng(7), id, t.slot, rarity, ilvl, 'emberwright', 'kiln', t);

describe('live copies (L7g)', () => {
  it('a copy of a top-rank Treasure that is lower and no rarer comes as a plain piece of the same slot, rarity and level', () => {
    const [out] = liveCopies(held(TREASURE_MAX_RANK), [copy('i50', 'epic', 40)], 'emberwright', 'kiln');
    expect(out.treasure).toBeUndefined();
    expect(out).toMatchObject({ id: 'i50', slot: t.slot, rarity: 'epic', ilvl: 40 });
  });

  it('keeps a copy that ranks the held one up, or that is higher', () => {
    expect(liveCopies(held(1), [copy('i50', 'epic', 40)], 'emberwright', 'kiln')[0].treasure).toBe(t.id);
    expect(liveCopies(held(TREASURE_MAX_RANK, 60), [copy('i50', 'mythic', 70)], 'emberwright', 'kiln')[0].treasure).toBe(t.id);
  });

  it('counts copies ahead of it: the copy after the one that reaches top rank is remade', () => {
    const out = liveCopies(held(TREASURE_MAX_RANK - 1), [copy('i50', 'epic', 40), copy('i51', 'epic', 40)], 'emberwright', 'kiln');
    expect(out.map((i) => !!i.treasure)).toEqual([true, false]);
  });

  it('a won Deeper Door always pays its item, even when it rolled a top-rank copy', () => {
    const h = held(TREASURE_MAX_RANK);
    const res = applyDeeper(h, true, 10, 5, [copy('i50', 'epic', 40)], 'kiln');
    expect(res.items).toHaveLength(1);
    expect(res.treasures).toBeUndefined();
  });

  it('the chest headline is a real piece, not a copy that broke down, when the chest holds one', () => {
    let dead = 0;
    for (let s = 1; s <= 20; s++) {
      const h = held(TREASURE_MAX_RANK, 200);
      for (const o of treasurePool('kiln', 'emberwright')) {
        if (o.id === t.id) continue;
        const it = makeItem(new Rng(2), `i${h.nextItemId++}`, o.slot, 'mythic', 200, 'emberwright', 'kiln', o);
        it.rank = TREASURE_MAX_RANK;
        h.inventory.push(it);
      }
      const rw = applyRun(h, s * 31 + 7, { victory: true, tier: 15, dungeon: 'kiln', fightsCleared: 3, time: 200 } as never, false, [], []);
      if (/already rank 3/.test(chestPick(rw, h).up ?? '')) dead++;
    }
    expect(dead).toBe(0);
  });
});
