import { describe, expect, it } from 'vitest';
import { treasuresLeft } from '../sim/journal';
import { TREASURES, treasurePool, type Item } from '../sim/content/items';
import { applyRun, newHero, collectionOf, SURE_TREASURE } from '../sim/hero';
import type { RunSummary } from '../sim/world';

// Batch 7 fix step 5c (hours 10-20 run, 16 Dec 2026): a door says how many of its own Treasures this hero still lacks,
// so a group place or raid tried once is worth going back to.
describe('treasures left on a door', () => {
  const held = (treasure: string): Item => ({ id: `t-${treasure}`, slot: TREASURES[treasure as keyof typeof TREASURES].slot, rarity: 'epic', ilvl: 40, name: 'x', stats: [], treasure: treasure as never, rank: 1 });

  it('counts every Treasure of the place the class can find when none is found', () => {
    for (const place of ['hammerdeep', 'hoard', 'crucible', 'kiln'] as const) {
      expect(treasuresLeft({}, new Set(), place, 'lumen')).toBe(treasurePool(place, 'lumen').length);
      expect(treasurePool(place, 'lumen').length).toBeGreaterThan(0);
    }
  });

  it('leaves out another class\'s Treasures', () => {
    // The Kiln's weapon Treasures belong to one class each.
    expect(treasuresLeft({}, new Set(), 'kiln', 'lumen')).toBeLessThan(6);
    expect(treasuresLeft({}, new Set(), 'kiln', 'lumen')).toBe(treasurePool('kiln', 'lumen').length);
  });

  it('drops a Treasure held in any bag or found in the Collection, and reaches 0', () => {
    const pool = treasurePool('hammerdeep', 'bulwark');
    expect(pool.length).toBe(2);
    const [a, b] = pool;
    expect(treasuresLeft({ inventory: [held(a.id)] }, new Set(), 'hammerdeep', 'bulwark')).toBe(1);
    expect(treasuresLeft({ roster: { lumen: { inventory: [held(b.id)] } as never } }, new Set(), 'hammerdeep', 'bulwark')).toBe(1);
    expect(treasuresLeft({ inventory: [held(a.id), held(b.id)] }, new Set(), 'hammerdeep', 'bulwark')).toBe(0);
  });

  it('does not count the solo places\' Treasures a group place also holds', () => {
    // Holding every Hammerdeep Treasure leaves 0, though the Hammerdeep also drops solo places' Treasures.
    const all = treasurePool('hammerdeep', 'emberwright').map((t) => held(t.id));
    expect(treasuresLeft({ inventory: all }, new Set(), 'hammerdeep', 'emberwright')).toBe(0);
  });
});

// The chip alone didn't do it (14-hour run: 0-1 Treasures an hour from hour 9), so a won run in a group place or raid
// while its door shows the chip brings one of the Treasures it counts, one per place every SURE_TREASURE.after delves.
describe('a sure Treasure from a group place or raid', () => {
  const run = (over: Partial<RunSummary>): RunSummary => ({ victory: true, tier: 12, time: 200, kills: 40, level: 20, damageDealt: 1000, talents: {}, dungeon: 'hammerdeep', fightsCleared: 5, fights: 5, day: 100, ...over });
  const hero = () => { const h = newHero(); h.cls = 'bulwark'; h.level = 20; h.maxTier = 13; return h; };
  const left = (h: ReturnType<typeof newHero>) => treasuresLeft(h, collectionOf(h), 'hammerdeep', 'bulwark');

  it('brings one missing Treasure of that place, one per stretch of delves, until none is left', () => {
    const h = hero();
    expect(left(h)).toBe(2);
    const a = applyRun(h, 11, run({}), false);
    expect(a.sureTreasure).toBeDefined();
    expect(TREASURES[a.sureTreasure!].place).toBe('hammerdeep');
    expect(a.items.some((it) => it.treasure === a.sureTreasure)).toBe(true);
    expect(left(h)).toBe(1);
    // A second win soon after brings none.
    expect(applyRun(h, 12, run({}), false).sureTreasure).toBeUndefined();
    expect(left(h)).toBe(1);
    // SURE_TREASURE.after delves on: the other one, then nothing (the chip is gone).
    h.runs += SURE_TREASURE.after;
    const b = applyRun(h, 13, run({}), false);
    expect(b.sureTreasure).toBeDefined();
    expect(b.sureTreasure).not.toBe(a.sureTreasure);
    expect(left(h)).toBe(0);
    h.runs += SURE_TREASURE.after;
    expect(applyRun(h, 14, run({}), false).sureTreasure).toBeUndefined();
  });

  it('never on a loss, a Quick Delve or a solo place', () => {
    const h = hero();
    expect(applyRun(h, 21, run({ victory: false, fell: true }), false).sureTreasure).toBeUndefined();
    expect(applyRun(h, 22, run({ bounty: 100 }), false).sureTreasure).toBeUndefined();
    expect(applyRun(h, 23, run({ dungeon: 'kiln' }), false).sureTreasure).toBeUndefined();
    // None of those used up the place's turn.
    expect(applyRun(h, 25, run({}), false).sureTreasure).toBeDefined();
  });

  it('gives none extra when the run already found one of that place\'s missing Treasures', () => {
    const h = hero();
    const [t] = treasurePool('hammerdeep', 'bulwark');
    const drop: Item = { id: `i${h.nextItemId}`, slot: t.slot, rarity: 'epic', ilvl: 30, name: t.name, stats: [], ...t.rule, treasure: t.id, rank: 1 } as Item;
    const r = applyRun(h, 31, run({}), false, [drop]);
    expect(r.sureTreasure).toBeUndefined();
    expect(left(h)).toBe(1);
  });
});
