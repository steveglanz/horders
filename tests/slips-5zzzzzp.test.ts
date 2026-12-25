import { describe, expect, it } from 'vitest';
import { moreLine, type ChestPick } from '../client/winflow';
import { TREASURES, TREASURE_IDS, treasureFoundKeys, type Item } from '../sim/content/items';
import { TRICKS, trickText } from '../sim/content/tricks';
import { applyRun, newHero } from '../sim/hero';
import type { RunSummary } from '../sim/world';

describe('batch 16 step 5zzzzzp: slips', () => {
  it('a Treasure the Journal already lists is not called new', () => {
    const p = { more: 2, foes: 0, copies: 0, newTreasure: "The Taster's Ring" } as ChestPick;
    expect(moreLine(p)).toBe("Also in the chest: The Taster's Ring (new Treasure) and 1 more");
    expect(moreLine({ ...p, metBefore: true })).toBe("Also in the chest: The Taster's Ring (Treasure) and 1 more");
  });

  it('a run says which of its Treasures the account had found before', () => {
    const id = TREASURE_IDS[0], def = TREASURES[id];
    const run = (known: boolean) => {
      const h = newHero();
      if (known) h.collection = treasureFoundKeys(def) as typeof h.collection;
      const it = { id: 'i900', slot: def.slot ?? 'ring', name: def.name, rarity: 'epic', ilvl: 5, stats: [], ...def.rule, treasure: id, rank: 1 } as unknown as Item;
      return applyRun(h, 1, { victory: false, kills: 0, level: 2, time: 60, fightsCleared: 0, tier: 1, dungeon: 'kiln' } as unknown as RunSummary, false, [it]).foundBefore;
    };
    expect(run(true)).toEqual([id]);
    expect(run(false)).toBeUndefined();
  });

  it("Poker Step's line doesn't name a Spark the trick doesn't have", () => {
    expect(trickText('pokerStep')).toBe('Blink stabs every foe on your path.');
    for (const id of Object.keys(TRICKS) as (keyof typeof TRICKS)[]) expect(trickText(id).length).toBeGreaterThan(10);
  });
});
