import { describe, expect, it } from 'vitest';
import { treasuresLeft } from '../sim/journal';
import { TREASURES, treasurePool, type Item } from '../sim/content/items';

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
