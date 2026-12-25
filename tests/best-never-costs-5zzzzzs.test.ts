import { describe, expect, it } from 'vitest';
import { Rng } from '../sim/rng';
import { chestPick, moreLine } from '../client/winflow';
import { betterGear, equip, equipBest, freeUpgrades, lootUpgrades, makeItem, newHero, tradesFor, wearMoves, wearVerdict, type HeroProfile, type RunRewards } from '../sim/hero';
import { heroSheet } from '../sim/statsheet';
import { SLOTS, type Item, type Stat } from '../sim/content/items';

// Batch 16 step 5zzzzzs (5zzzzzq panel: "Equip best: +11.0% move speed, -36 health, -2.0% damage"): a one-tap button never takes anything.
const piece = (id: string, slot: Item['slot'], ilvl: number, stats: Partial<Record<Stat, number>>, more: Partial<Item> = {}): Item =>
  ({ id, slot, rarity: 'rare', ilvl, name: id, stats: Object.entries(stats).map(([stat, value]) => ({ stat: stat as Stat, value: value! })), ...more });
const hero = (worn: Item[], bag: Item[]): HeroProfile => {
  const h = newHero();
  h.inventory = [...worn, ...bag];
  h.equipped = {};
  for (const it of worn) equip(h, it.id);
  return h;
};
const won = (items: Item[], more: Partial<RunRewards> = {}): RunRewards => ({ heroXp: 0, items, levelsGained: 0, embersGained: 0, chest: { kind: 'wooden', items }, ...more });
const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const;

describe('5zzzzzs best never costs', () => {
  it('over 300 random bags, Equip best and the end buttons lower nothing, together or piece by piece', () => {
    const rng = new Rng(11);
    let pressed = 0, trades = 0, again = 0;
    for (let n = 0; n < 300; n++) {
      const roll = (id: string, s: Item['slot'], lo: number) => makeItem(rng, id, s, RARITIES[Math.floor(rng.next() * 5)], lo + Math.floor(rng.next() * 14));
      const h = hero(SLOTS.map((s) => roll(`w${s}`, s, 18)), Array.from({ length: 12 }, (_, k) => roll(`b${k}`, SLOTS[k % 6], 20)));
      const bag = h.inventory.filter((i) => i.id.startsWith('b'));
      for (const ups of [freeUpgrades(h, h.inventory), betterGear(h, bag)]) {
        if (ups.length) expect(wearMoves(h, ups.map((u) => u.item))).toMatchObject({ down: [], trade: false });
        for (const u of ups) expect(wearVerdict(h, u.item).kind).toBe('better');
      }
      trades += tradesFor(h, bag).length;
      const was = Object.fromEntries(heroSheet(h).map((r) => [r.id, r.value]));
      if (equipBest(h).items.length) pressed++;
      const now = Object.fromEntries(heroSheet(h).map((r) => [r.id, r.value]));
      expect(now.health).toBeGreaterThanOrEqual(was.health);
      expect(now.speed).toBeGreaterThanOrEqual(was.speed);
      if (freeUpgrades(h, h.inventory).length) again++;
    }
    expect(pressed).toBeGreaterThan(100);
    expect(trades).toBeGreaterThan(100);
    // A piece that only takes nothing once the others are on: the button comes back for it, but seldom.
    expect(again).toBeLessThan(15);
  });

  it('a better piece is worn even when a stronger trade for the slot is there', () => {
    const h = hero([piece('old', 'ring', 5, { power: 10, vitality: 17 })], [piece('small', 'ring', 9, { power: 14, vitality: 17 }), piece('big', 'ring', 9, { power: 60 })]);
    expect(lootUpgrades(h, h.inventory).map((u) => u.item.id)).toEqual(['big']);
    expect(equipBest(h).items.map((i) => i.id)).toEqual(['small']);
  });

  it('the chest shows the helm its button wears, and names the Treasure helm under it', () => {
    const hood = piece('Hood', 'head', 17, { power: 5 }, { treasure: 'tastersRing' as Item['treasure'] }), lid = piece('Lid', 'head', 19, { power: 30, vitality: 20 });
    const h = hero([piece('old', 'head', 16, { power: 20, vitality: 20 })], [hood, lid]);
    const p = chestPick(won([hood, lid]), h);
    expect([p.name, p.wear, p.wearSlot, p.newTreasure]).toEqual(['Lid', 1, undefined, 'Hood']);
    expect(p.up).toMatch(/^Better than your worn helm: /);
  });

  it('a better find leads over a trade from the chest, and its button wears only that', () => {
    const cover = piece('Cover', 'weapon', 19, { power: 40 }), hood = piece('Hood', 'head', 18, { power: 30, vitality: 20 });
    const h = hero([piece('w', 'weapon', 16, { power: 20, vitality: 36 }), piece('c', 'head', 16, { power: 20, vitality: 20 })], [cover, hood]);
    const p = chestPick(won([cover, hood], { chest: { kind: 'wooden', items: [cover] } }), h);
    expect([p.name, p.wear, p.wearSlot, p.also, p.trade]).toEqual(['Hood', 1, undefined, undefined, undefined]);
    expect(moreLine(p)).toBe('From the chest: Cover');
  });

  it('two better pieces say what they do together; a lone trade is offered by itself', () => {
    const a = piece('a', 'ring', 9, { power: 20, vitality: 17 }), b = piece('b', 'head', 9, { vitality: 30 });
    const h = hero([piece('r', 'ring', 5, { vitality: 17 }), piece('h', 'head', 5, { vitality: 20 })], [a, b]);
    expect(chestPick(won([a, b]), h)).toMatchObject({ wear: 2, wearDoes: '+10 health, +20.0% firepower' });
    const t = piece('t', 'ring', 9, { power: 20 }), h2 = hero([piece('r', 'ring', 5, { vitality: 17 })], [t]);
    expect(chestPick(won([t]), h2)).toMatchObject({ trade: true, swapId: 't', wear: undefined });
  });
});
