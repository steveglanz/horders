import { describe, expect, it } from 'vitest';
import { chestPick } from '../client/winflow';
import { lootFoldLine } from '../client/endbrief';
import { equip, gearUpgrades, lootUpgrades, newHero, statUpgrades, type RunRewards } from '../sim/hero';
import type { Item } from '../sim/content/items';

// Batch 16 step 5zz part 2 (5zv panel, min-maxer + veteran): one gear verdict. The chest said "The ring you wear is
// better" for a ring the compare card showed at +14.3% damage and the hub called "Better gear to wear".
const item = (id: string, slot: Item['slot'], ilvl: number, extra: Partial<Item> = {}): Item =>
  ({ id, slot, rarity: 'epic', ilvl, name: `Piece ${id}`, stats: [{ stat: 'power', value: ilvl }], ...extra });
const rewards = (items: Item[], more: Partial<RunRewards> = {}): RunRewards => ({ heroXp: 10, items, levelsGained: 0, embersGained: 30, ...more });

function wearingRing(ilvl: number) {
  const h = newHero();
  h.inventory = [];
  h.equipped = {};
  h.inventory.push(item('w', 'ring', ilvl));
  equip(h, 'w');
  return h;
}

describe('one gear verdict (5zz part 2)', () => {
  it('a lower-level piece with stronger stats is "stronger stats", never "the one you wear is better"', () => {
    const h = wearingRing(47);
    const drop = item('n', 'ring', 45, { stats: [{ stat: 'power', value: 45 }, { stat: 'crit', value: 8 }] });
    h.inventory.push(drop);
    expect(lootUpgrades(h, [drop]).length).toBe(1);
    expect(gearUpgrades(h, [drop])).toEqual([]);
    expect(statUpgrades(h, [drop]).map((u) => u.item.id)).toEqual(['n']);
    const p = chestPick(rewards([drop]), h);
    expect(p.up).toBe('Stronger stats than your worn ring, but iLvl 47 to 45');
    expect(p.up).not.toMatch(/you wear is better/);
    expect(p.wear).toBeUndefined();
    expect(lootFoldLine(3, 0, 0, 0, 1)).toBe('3 pieces, 1 stronger stats, lower iLvl');
  });

  it('a piece better on both counts is "better" and in no other list', () => {
    const h = wearingRing(40);
    const drop = item('n', 'ring', 45);
    h.inventory.push(drop);
    expect(gearUpgrades(h, [drop]).length).toBe(1);
    expect(statUpgrades(h, [drop])).toEqual([]);
    expect(chestPick(rewards([drop]), h).up).toBe('Better than your worn ring: iLvl 40 to 45');
  });

  it('a weaker piece still says the worn one is better', () => {
    const h = wearingRing(40);
    const drop = item('n', 'ring', 30);
    h.inventory.push(drop);
    expect(statUpgrades(h, [drop])).toEqual([]);
    expect(chestPick(rewards([drop]), h).up).toBe('The ring you wear is better');
  });

  it("a raised Treasure you don't wear is the spare one, and says what you wear", () => {
    const h = newHero();
    h.inventory = [];
    h.equipped = {};
    h.inventory.push(item('w', 'hands', 47), item('t', 'hands', 33, { treasure: 'kilnMothersMitts' as Item['treasure'], name: "The Kiln Mother's Mitts" }));
    equip(h, 'w');
    const note = { treasure: 'kilnMothersMitts' as never, rank: 2, ilvl: [27, 33] as [number, number] };
    expect(chestPick(rewards([], { treasures: [note] }), h).up).toBe('Your spare gloves go up: iLvl 27 to 33 (you wear 47)');
    equip(h, 't');
    expect(chestPick(rewards([], { treasures: [note] }), h).up).toBe('Your gloves go up: iLvl 27 to 33');
  });
});
