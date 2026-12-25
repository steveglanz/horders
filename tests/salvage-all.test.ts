import { describe, expect, it } from 'vitest';
import { makeItem, newHero, salvageAll, salvageAllPlan } from '../sim/hero';
import { RARITY, type Item, type Stat } from '../sim/content/items';
import { Rng } from '../sim/rng';

/** A hero wearing a strong ring and head piece, with a bag of spares around them. */
function setup() {
  const h = newHero();
  h.embers = 0;
  const rng = new Rng(3);
  h.inventory = [];
  h.equipped = {};
  const ring = makeItem(rng, 'ring', 'ring', 'rare', 20);
  const head = makeItem(rng, 'head', 'head', 'rare', 20);
  h.inventory.push(ring, head);
  h.equipped.ring = ring.id;
  h.equipped.head = head.id;
  return { h, rng };
}

describe('salvage all', () => {
  it('breaks down weaker spares and pays their embers', () => {
    const { h, rng } = setup();
    h.inventory.push(makeItem(rng, 'r1', 'ring', 'common', 1), makeItem(rng, 'h1', 'head', 'uncommon', 1));
    const plan = salvageAllPlan(h);
    expect(plan.items.map((i) => i.id).sort()).toEqual(['h1', 'r1']);
    expect(plan.embers).toBe(RARITY.common.salvage + RARITY.uncommon.salvage);
    expect(salvageAll(h)).toEqual({ count: 2, embers: plan.embers });
    expect(h.embers).toBe(plan.embers);
    expect(h.inventory.map((i) => i.id).sort()).toEqual(['head', 'ring']);
  });

  it('keeps what you wear, set pieces, Epics, Mythics, class weapons, upgrades and empty-slot items', () => {
    const { h, rng } = setup();
    const set = makeItem(rng, 'set', 'head', 'common', 1); set.set = 'kilnbreaker';
    const epic = makeItem(rng, 'epic', 'ring', 'epic', 1);
    const myth = makeItem(rng, 'myth', 'ring', 'mythic', 1);
    const better = makeItem(rng, 'better', 'ring', 'rare', 60);
    const empty = makeItem(rng, 'empty', 'chest', 'common', 1);
    const fx = makeItem(rng, 'fx', 'ring', 'common', 1); fx.weaponFx = 'piercingCinders';
    h.inventory.push(set, epic, myth, better, empty, fx);
    const plan = salvageAllPlan(h);
    expect(plan.items).toEqual([]);
    expect(plan.kept).toBe(6);
    expect(salvageAll(h)).toEqual({ count: 0, embers: 0 });
    expect(h.inventory.length).toBe(8);
  });
});

/** After batch 19 step 6: weak Epic and better spares go too, all but the ones a player could still want. */
describe('salvage all and weak Epics', () => {
  const piece = (id: string, slot: Item['slot'], stats: Partial<Record<Stat, number>>, more: Partial<Item> = {}): Item =>
    ({ id, slot, rarity: 'epic', ilvl: 20, name: id, stats: Object.entries(stats).map(([stat, value]) => ({ stat: stat as Stat, value: value! })), ...more });
  const hero = (...spares: Item[]) => {
    const h = newHero();
    h.embers = 0;
    h.inventory = [piece('head', 'head', { vitality: 60, power: 20 }), piece('ring', 'ring', { crit: 10, power: 20 }, { ringFx: 'hotRim' }), piece('charm', 'trinket', { power: 30 }, { amulet: { slot: 0, kind: 'cd', pct: 10 } }), ...spares];
    h.equipped = { head: 'head', ring: 'ring', trinket: 'charm' };
    return h;
  };
  const broken = (h: ReturnType<typeof hero>) => salvageAllPlan(h).items.map((i) => i.id).sort();

  it('keeps the strongest spare of a slot and the one with the most of each number, and breaks the rest', () => {
    const h = hero(piece('strongest', 'head', { vitality: 55, power: 19 }), piece('health', 'head', { vitality: 90 }), piece('damage', 'head', { power: 25 }),
      piece('speed', 'head', { swiftness: 4 }), piece('lessHealth', 'head', { vitality: 80 }), piece('weak', 'head', { vitality: 5 }, { rarity: 'mythic' }));
    expect(broken(h)).toEqual(['lessHealth', 'weak']);
    salvageAll(h);
    expect(broken(h)).toEqual([]);
  });

  it('keeps the best ring of an effect and amulet of a skill buff the worn one lacks', () => {
    const fx = (id: string, ringFx: Item['ringFx'], power: number) => piece(id, 'ring', { power }, { ringFx });
    const buff = (id: string, slot: number, pct: number) => piece(id, 'trinket', { power: 1 }, { amulet: { slot, kind: 'cd', pct } });
    const h = hero(fx('best', 'thickGlaze', 9), fx('glaze', 'thickGlaze', 3), fx('score', 'firstScore', 4), fx('same', 'hotRim', 1), buff('q', 0, 8), buff('r8', 2, 8), buff('r9', 2, 9), buff('e', 1, 8));
    expect(broken(h)).toEqual(['glaze', 'q', 'r8', 'same']);
  });

  it('never takes a Treasure, a piece better at no cost, or one for an empty slot, whatever else the bag holds', () => {
    const h = hero(piece('treasure', 'head', { vitality: 1 }, { treasure: 'corkRing' as Item['treasure'] }), piece('better', 'head', { vitality: 62, power: 21 }), piece('best', 'head', { vitality: 99, power: 40, swiftness: 1 }), piece('gloves', 'hands', { haste: 1 }));
    expect(broken(h)).toEqual([]);
  });
});
