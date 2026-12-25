import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { chestPick } from '../client/winflow';
import { lootFoldLine, lootVerdict } from '../client/endbrief';
import { equip, equipBest, freeUpgrades, gearPower, equippedItems, newHero, repairItemIds, wearMoves, wearWords, type HeroProfile, type RunRewards } from '../sim/hero';
import type { Item, Stat } from '../sim/content/items';

// Batch 16 step 5zzzzzm (5zzzzzl panel: "Better than your worn ring: iLvl 5 to 9, but -17 health"): a piece says what it
// gives and what it takes, in the same numbers everywhere, and one that takes something is a trade.
const piece = (id: string, slot: Item['slot'], ilvl: number, stats: Partial<Record<Stat, number>>, more: Partial<Item> = {}): Item =>
  ({ id, slot, rarity: 'rare', ilvl, name: id, stats: Object.entries(stats).map(([stat, value]) => ({ stat: stat as Stat, value: value! })), ...more });
const hero = (worn: Item[], bag: Item[] = []): HeroProfile => {
  const h = newHero();
  h.inventory = [...worn, ...bag];
  h.equipped = {};
  for (const it of worn) equip(h, it.id);
  return h;
};
const won = (items: Item[]): RunRewards => ({ heroXp: 0, items, levelsGained: 0, embersGained: 0 });

describe('5zzzzzm one honest answer on a new piece', () => {
  it('the gain comes first, then the cost, and a cost makes it a trade', () => {
    const on = piece('new', 'ring', 9, { power: 20 });
    const h = hero([piece('old', 'ring', 5, { vitality: 17 })], [on]);
    expect(wearMoves(h, [on])).toEqual({ up: ['+20.0% firepower'], down: ['-17 health'], trade: true });
    const p = chestPick(won([on]), h);
    expect(p.up).toBe('A trade for your worn ring: +20.0% firepower, -17 health');
    expect([p.trade, p.swapId, p.wear]).toEqual([true, 'new', undefined]);
  });

  it('a piece that takes nothing is better, and says why; a point of health makes it a trade (step 5zzzzzs)', () => {
    const on = piece('new', 'ring', 9, { power: 20, vitality: 17 }), h = hero([piece('old', 'ring', 5, { vitality: 17 })], [on]);
    expect(chestPick(won([on]), h)).toMatchObject({ up: 'Better than your worn ring: +20.0% firepower', trade: undefined, wear: 1 });
    const near = piece('near', 'ring', 9, { power: 20, vitality: 16 }), h2 = hero([piece('old', 'ring', 5, { vitality: 17 })], [near]);
    expect(chestPick(won([near]), h2).up).toBe('A trade for your worn ring: +20.0% firepower, -1 health');
  });

  it('move speed alone is named, and an effect when no number rises', () => {
    const old = piece('old', 'ring', 5, { power: 3 });
    const fast = piece('fast', 'ring', 9, { power: 3, swiftness: 6 });
    expect(wearWords(hero([old], [fast]), [fast])).toBe('+6.0% move speed');
    const fx = piece('fx', 'ring', 9, { power: 3 }, { ringFx: 'hotRim' });
    expect(wearWords(hero([old], [fx]), [fx])).toBe('a new effect');
    const plain = piece('plain', 'ring', 12, { power: 60 });
    expect(wearMoves(hero([{ ...old, ringFx: 'hotRim' }], [plain]), [plain])).toMatchObject({ down: ['loses Hot Rim'], trade: true });
  });

  it('in five saves, Equip best does what it said, and every upgrade names something that goes up', () => {
    let sets = 0;
    for (const f of ['hero-t4', 'hero-t6', 'hero-t8', 'hero-h10-keys', 'hero-h15-rings']) {
      const h: HeroProfile = JSON.parse(readFileSync(`tools/heroes/${f}.json`, 'utf8'));
      repairItemIds(h);
      // Every other worn piece goes to the bag, so there is something to put on.
      for (const it of equippedItems(h).filter((_, k) => k % 2)) h.equipped[it.slot] = h.inventory.find((i) => i.slot === it.slot && i.id !== it.id)?.id;
      const ups = freeUpgrades(h, h.inventory).map((u) => u.item);
      if (!ups.length) continue;
      sets++;
      for (const it of ups) expect(wearMoves(h, [it]).up.length).toBeGreaterThan(0);
      const a = gearPower(h, equippedItems(h)), said = wearWords(h, ups);
      equipBest(h);
      const hp = Math.round(gearPower(h, equippedItems(h)).hp - a.hp);
      if (hp) expect(said).toContain(`${hp > 0 ? '+' : '-'}${Math.abs(hp)} health`);
      expect(freeUpgrades(h, h.inventory)).toEqual([]);
    }
    expect(sets).toBeGreaterThan(2);
  });

  it('the end screens count trades apart from better pieces', () => {
    expect(lootFoldLine(1, 0, 0, 0, 0, 1)).toBe('1 piece, a trade for yours');
    expect(lootFoldLine(3, 1, 0, 0, 0, 1)).toBe('3 pieces, 1 better than yours, 1 trade');
    expect(lootVerdict(3, 1, 0, 0, 2)).toBe(' · 1 better · 2 trades');
  });
});
