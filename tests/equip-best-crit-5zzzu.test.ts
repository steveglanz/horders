// Batch 16 step 5zzzu (docs/design/loot-chase.md section 33): Equip best, the end screen's upgrades, Salvage all and the
// run's own pick-ups count crit only up to 100%, the rule a chest judges a Treasure's roll by (5zzzo).
import { describe, expect, it } from 'vitest';
import { equip, equipBest, equippedItems, gearUpgrades, heroScore, higherButWeaker, itemScore, lootUpgrades, newHero, salvageAllPlan, type HeroProfile } from '../sim/hero';
import type { Item, Slot } from '../sim/content/items';

const piece = (id: string, slot: Slot, stats: [Item['stats'][number]['stat'], number][], ilvl = 40): Item =>
  ({ id, slot, rarity: 'rare', ilvl, name: id, stats: stats.map(([stat, value]) => ({ stat, value })) });
/** A hero wearing `worn`, with `bag` in the bags. An Emberwright starts at 5% crit. */
const hero = (worn: Item[], bag: Item[]): HeroProfile => {
  const h = newHero();
  h.inventory = [...worn, ...bag];
  h.equipped = Object.fromEntries(worn.map((i) => [i.slot, i.id]));
  return h;
};
const crit = (h: HeroProfile) => 5 + equippedItems(h).flatMap((i) => i.stats).reduce((a, s) => a + (s.stat === 'crit' ? s.value : 0), 0);

describe('5zzzu Equip best counts crit only up to 100%', () => {
  it('leaves a piece whose lead is crit past 100% in the bags, and calls it no upgrade', () => {
    const worn = piece('worn', 'head', [['haste', 20]]);
    const drop = piece('drop', 'head', [['crit', 30]], 45);
    expect(itemScore(drop)).toBeGreaterThan(itemScore(worn));
    const full = hero([piece('gem', 'trinket', [['crit', 95]]), worn], [drop]);
    expect(equipBest(full).items).toEqual([]);
    expect(gearUpgrades(full, [drop])).toEqual([]);
    expect(higherButWeaker(full, drop)).toBe('Higher iLvl, weaker stats');
    // The same piece is an upgrade for a hero who seldom crits.
    const low = hero([piece('gem', 'trinket', [['crit', 10]]), worn], [drop]);
    expect(gearUpgrades(low, [drop]).map((u) => u.item.id)).toEqual(['drop']);
    expect(equipBest(low).items.map((i) => i.id)).toEqual(['drop']);
  });

  it('trades crit that did nothing for a stat that works, and Salvage all keeps that piece', () => {
    const h = hero([piece('gem', 'trinket', [['crit', 95]]), piece('worn', 'head', [['crit', 30]])], [piece('drop', 'head', [['haste', 20]])]);
    expect(itemScore(h.inventory[2])).toBeLessThan(itemScore(h.inventory[1]));
    expect(salvageAllPlan(h).items).toEqual([]);
    expect(equipBest(h).items.map((i) => i.id)).toEqual(['drop']);
    expect(crit(h)).toBe(100);
  });

  it('never sheds the same spare crit twice', () => {
    // 125% crit: either swap alone gives up only spare crit, both together would drop to 65%.
    const h = hero(
      [piece('gem', 'trinket', [['crit', 60]]), piece('a', 'head', [['crit', 30]]), piece('b', 'chest', [['crit', 30]])],
      [piece('a2', 'head', [['haste', 15]]), piece('b2', 'chest', [['haste', 14]])],
    );
    expect(equipBest(h).items.map((i) => i.id)).toEqual(['a2']);
    expect(crit(h)).toBe(95);
  });

  it('never fills the same missing crit twice', () => {
    // 70% crit: 30 points of room, and two pieces that each bring 30.
    const h = hero(
      [piece('gem', 'trinket', [['crit', 65]]), piece('a', 'head', [['haste', 20]]), piece('b', 'chest', [['haste', 20]])],
      [piece('a2', 'head', [['crit', 30]]), piece('b2', 'chest', [['crit', 30]])],
    );
    expect(equipBest(h).items).toHaveLength(1);
    expect(lootUpgrades(h, h.inventory)).toEqual([]);
  });

  it('the end screen never keeps a piece that was only better beside one it left out', () => {
    // `low` frees 30 crit but lowers gear score, so it is left out; `crit2` is only better with that room.
    const h = hero(
      [piece('gem', 'trinket', [['crit', 65]]), piece('a', 'head', [['crit', 30]]), piece('b', 'chest', [['haste', 20]])],
      [piece('low', 'head', [['haste', 40]], 30), piece('crit2', 'chest', [['crit', 30]], 45)],
    );
    expect(lootUpgrades(h, h.inventory).map((u) => u.item.id).sort()).toEqual(['crit2', 'low']);
    expect(gearUpgrades(h, h.inventory)).toEqual([]);
  });

  it('the gain is the rise in the hero\'s own score', () => {
    const h = hero([piece('gem', 'trinket', [['crit', 85]]), piece('worn', 'head', [['haste', 5]])], [piece('drop', 'head', [['crit', 30]])]);
    const before = heroScore(h, h.inventory[1]);
    const { gain } = equipBest(h);
    expect(gain).toBeCloseTo(heroScore(h, h.inventory[2]) - before, 6);
    expect(gain).toBeCloseTo(10 * 2.4 - 5 * 2.2, 6);
    equip(h, 'worn');
    expect(lootUpgrades(h, h.inventory).map((u) => u.item.id)).toEqual(['drop']);
  });
});
