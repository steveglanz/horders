// Batch 16 step 5zzzw (docs/design/loot-chase.md section 34): Equip best took off a rank 3 Stoker's Last Tongs for a rank 1
// Burning Glass, which won 55 delves to its 72 (tools/weaponworth.ts). A weapon effect now counts for what it does.
import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { chestPick } from '../client/winflow';
import { effectLed, equip, equipBest, equipPreview, heroScore, higherButWeaker, itemScore, lootUpgrades, newHero, salvageAllPlan, type HeroProfile } from '../sim/hero';
import type { Item } from '../sim/content/items';

type Stats = Partial<Record<Item['stats'][number]['stat'], number>>;
const weapon = (id: string, ilvl: number, stats: Stats, extra: Partial<Item> = {}): Item =>
  ({ id, slot: 'weapon', rarity: 'mythic', ilvl, name: id, stats: Object.entries(stats).map(([stat, value]) => ({ stat: stat as 'power', value: value! })), ...extra });
// The panel's two weapons, as worn.
const tongs = (): Item => weapon('tongs', 54, { power: 56.6, vitality: 136.8, crit: 13, reach: 48.9, haste: 24.3 }, { weaponFx: 'bankedFlame', treasure: 'stokersLastTongs', rank: 3 });
const glass = (): Item => weapon('glass', 52, { power: 54.7, haste: 21.6, vitality: 105, swiftness: 16.2, crit: 12.1 }, { weaponFx: 'piercingCinders', treasure: 'burningGlass', rank: 1 });
/** A Key hero (every hit crits) wearing `worn`, with `bag` in the bags. */
const keyHero = (worn: Item, bag: Item[]): HeroProfile => {
  const h: HeroProfile = JSON.parse(readFileSync('tools/heroes/hero-h15-rings.json', 'utf8'));
  h.inventory = [...h.inventory.filter((i) => Object.values(h.equipped).includes(i.id) && i.slot !== 'weapon'), worn, ...bag];
  h.equipped.weapon = worn.id;
  return h;
};

describe('5zzzw Equip best weighs a weapon effect by what it does', () => {
  it("keeps the rank 3 Tongs on over the panel's rank 1 Glass, and puts them back on", () => {
    const h = keyHero(tongs(), [glass()]);
    expect(itemScore(glass()) - 12.1 * 2.4).toBeGreaterThan(itemScore(tongs()) - 13 * 2.4);
    expect(lootUpgrades(h, h.inventory).filter((u) => u.item.slot === 'weapon')).toEqual([]);
    equip(h, 'glass');
    // Step 5zzzzzs: one effect for another is a trade, so Equip best leaves the pick to you.
    expect(lootUpgrades(h, h.inventory).map((u) => u.item.id)).toContain('tongs');
    expect(equipBest(h).items.map((i) => i.id)).not.toContain('tongs');
    equip(h, 'tongs');
    expect(lootUpgrades(h, h.inventory).filter((u) => u.item.slot === 'weapon')).toEqual([]);
  });

  it('a much stronger weapon still takes its place', () => {
    const h = keyHero(tongs(), [weapon('big', 86, { power: 110, vitality: 190, haste: 50, swiftness: 30 }, { rarity: 'legendary' })]);
    expect(lootUpgrades(h, h.inventory).some((u) => u.item.id === 'big')).toBe(true);
  });

  it('counts more at a higher rank, on any weapon that carries it, and never less than before', () => {
    const h = keyHero(tongs(), []);
    const at = (rank: number) => heroScore(h, { ...tongs(), rank });
    expect(at(2)).toBeGreaterThan(at(1));
    expect(at(3)).toBeGreaterThan(at(2));
    const plain = weapon('plain', 40, { power: 40 });
    expect(heroScore(h, { ...plain, weaponFx: 'bankedFlame' })).toBeGreaterThan(heroScore(h, plain) + 50);
    // The ones that did too little to measure keep the flat number, and so does an effect of another class.
    expect(heroScore(h, { ...plain, weaponFx: 'piercingCinders' })).toBe(heroScore(h, plain));
    expect(heroScore(h, { ...plain, weaponFx: 'wardingSweep' })).toBe(heroScore(h, plain));
    const fresh = newHero();
    fresh.equipped = {};
    expect(heroScore(fresh, { ...tongs(), rank: 1 })).toBeGreaterThanOrEqual(itemScore({ ...tongs(), rank: 1 }));
  });

  it("a Bulwark keeps the Sled Board's shield over a slightly stronger weapon", () => {
    const h: HeroProfile = JSON.parse(readFileSync('tools/heroes/matrix/bulwark/hero-t13.json', 'utf8'));
    const board = weapon('board', 24, { power: 25 }, { weaponFx: 'wardingSweep', treasure: 'sledBoard', rank: 1 });
    const other = weapon('other', 24, { power: 25, haste: 10 }, { weaponFx: 'rallyingSweep' });
    h.inventory = [...h.inventory.filter((i) => i.slot !== 'weapon'), board, other];
    h.equipped.weapon = 'board';
    expect(lootUpgrades(h, [other])).toEqual([]);
  });

  it('the words name the effect, not the stats', () => {
    const h = keyHero(tongs(), [{ ...glass(), ilvl: 60 }]);
    expect(effectLed(h, tongs(), { ...glass(), ilvl: 60 })).toBe(true);
    expect(higherButWeaker(h, h.inventory.find((i) => i.id === 'glass')!)).toBe('Higher iLvl, but it loses Banked Flame');
    const back = keyHero({ ...glass(), ilvl: 60 }, [tongs()]);
    expect(chestPick({ heroXp: 10, items: [tongs()], levelsGained: 0, embersGained: 30 }, back).up).toBe('A trade for your weapon, 6 iLvl lower: +32 health, +1.2% firepower, a stronger effect, -16.2% move speed, loses Piercing Cinders');
  });

  it('Salvage all never breaks what Equip best would put on', () => {
    const h = keyHero(glass(), [weapon('odd', 50, { power: 54, haste: 20 }, { rarity: 'rare', weaponFx: 'bankedFlame' })]);
    for (const u of lootUpgrades(h, h.inventory)) expect(salvageAllPlan(h).items.map((i) => i.id)).not.toContain(u.item.id);
    expect(equipPreview(h, h.inventory.find((i) => i.id === 'odd')!).item.ilvl).toBe(50);
  });
});
