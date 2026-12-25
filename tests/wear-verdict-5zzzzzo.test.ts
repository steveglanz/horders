import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { equip, equippedItems, lootUpgrades, newHero, repairItemIds, wearMoves, wearVerdict, type HeroProfile } from '../sim/hero';
import type { Item, Stat } from '../sim/content/items';

// Batch 16 step 5zzzzzo (5zzzzzl panel: bag pieces were pictures without names): each spare piece says what it is to you.
const piece = (id: string, slot: Item['slot'], ilvl: number, stats: Partial<Record<Stat, number>>, more: Partial<Item> = {}): Item =>
  ({ id, slot, rarity: 'rare', ilvl, name: id, stats: Object.entries(stats).map(([stat, value]) => ({ stat: stat as Stat, value: value! })), ...more });
const hero = (worn: Item[], bag: Item[]): HeroProfile => {
  const h = newHero();
  h.inventory = [...worn, ...bag];
  h.equipped = {};
  for (const it of worn) equip(h, it.id);
  return h;
};
const says = (old: Item | undefined, it: Item) => wearVerdict(hero(old ? [old] : [], [it]), it);

describe('5zzzzzo a verdict on every spare piece', () => {
  const old = piece('old', 'ring', 5, { power: 10, vitality: 17 });

  it('names a gain, a trade, a poor trade, a loss and a twin', () => {
    expect(says(old, piece('n', 'ring', 9, { power: 20, vitality: 17 }))).toMatchObject({ kind: 'better', word: 'Better' });
    expect(says(old, piece('n', 'ring', 9, { power: 40 }))).toMatchObject({ kind: 'trade', word: 'A trade' });
    expect(says(old, piece('n', 'ring', 9, { power: 11 }))).toMatchObject({ kind: 'worse', word: 'A poor trade' });
    expect(says(old, piece('n', 'ring', 2, { power: 1 }))).toMatchObject({ kind: 'worse', word: 'Weaker' });
    expect(says(old, piece('n', 'ring', 5, { power: 10, vitality: 17 }))).toEqual({ kind: 'same', word: 'No better than yours', parts: [] });
    expect(says(undefined, piece('n', 'ring', 2, { power: 1 }))).toMatchObject({ kind: 'better', word: 'Fills an empty slot' });
  });

  it('a piece that takes move speed is a trade too', () => {
    const it = piece('n', 'ring', 9, { power: 30, vitality: 17 });
    expect(says(piece('old', 'ring', 5, { power: 10, vitality: 17, swiftness: 6 }), it)).toMatchObject({ kind: 'trade', word: 'A trade' });
  });

  it('a piece held back only by its effect says so (Hot Rim on a hero who always crits)', () => {
    const on = piece('on', 'ring', 20, { power: 10, crit: 100 }, { ringFx: 'hotRim' }), it = piece('n', 'ring', 20, { power: 11, crit: 100 }, { ringFx: 'secondFiring' });
    expect(says(on, it)).toMatchObject({ kind: 'worse', word: 'A poor trade' });
    expect(says(on, it).parts).toEqual(expect.arrayContaining(['a weaker effect', 'loses Hot Rim']));
  });

  it('agrees with Equip best and with its own numbers on every spare in the saves', () => {
    let n = 0;
    for (const f of ['hero-t4', 'hero-t8', 'hero-h10-keys']) {
      const h = JSON.parse(readFileSync(`tools/heroes/${f}.json`, 'utf8')) as HeroProfile;
      repairItemIds(h);
      const worn = new Set(equippedItems(h).map((i) => i.id));
      for (const it of h.inventory.filter((i) => !worn.has(i.id))) {
        const v = wearVerdict(h, it), m = wearMoves(h, [it]), takes = lootUpgrades(h, [it]).length > 0;
        n++;
        expect(v.kind === 'better' || v.kind === 'trade', it.name).toBe(takes);
        if (v.kind === 'better' && v.word === 'Better') expect(m.trade, it.name).toBe(false);
        if (v.word === 'Weaker') expect(m.up, it.name).toEqual([]);
        if (v.kind !== 'same') expect(v.parts.length, it.name).toBeGreaterThan(0);
      }
    }
    expect(n).toBeGreaterThan(300);
  });
});
