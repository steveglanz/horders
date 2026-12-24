import { readdirSync, readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import {
  HeroProfile, applyRun, equippedItems, loadoutFrom, makeItem, newHero, rollDrop, salvageAllPlan, toTreasures, treasureLine, treasureLines,
} from '../sim/hero';
import { Rng } from '../sim/rng';
import { Item, RARITY, TREASURES, TREASURE_IDS, TreasureId, ruleId, treasurePool, treasureValue } from '../sim/content/items';
import { ACHIEVEMENTS } from '../sim/content/achievements';
import { entriesOf } from '../sim/content/collections';
import type { ClassId } from '../sim/content/emberwright';

const CLASSES: ClassId[] = ['emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder'];

/** A Treasure as makeItem makes it, at `rarity` and item level `ilvl`. */
function treasureItem(id: TreasureId, itemId: string, rarity: Item['rarity'] = 'epic', ilvl = 10): Item {
  const t = TREASURES[id];
  // Batch L step L3: a ring Treasure comes only as a chest's ring, so name it outright (same rolls as a found one).
  if (t.slot === 'ring') return makeItem(new Rng(1), itemId, 'ring', rarity, ilvl, t.cls ?? 'emberwright', t.place, t);
  for (let n = 0; n < 50; n++) {
    const it = makeItem(new Rng(n + 1), itemId, 'ring', rarity, ilvl, t.cls ?? 'emberwright', t.place);
    if (it.treasure === id) return it;
    // The pick follows the slot roll and the id; try other slots for the same id.
    for (const slot of ['weapon', 'head', 'chest', 'hands', 'trinket'] as const) {
      const o = makeItem(new Rng(n + 1), itemId, slot, rarity, ilvl, t.cls ?? 'emberwright', t.place);
      if (o.treasure === id) return o;
    }
  }
  throw new Error(`no ${id} for ${itemId}`);
}

const run = (dungeon = 'kiln' as const) => ({ victory: false, fightsCleared: 2, tier: 2, time: 200, kills: 10, level: 3, damageDealt: 3000, talents: {}, dungeon });

function hero(cls: ClassId = 'emberwright'): HeroProfile {
  const h = newHero();
  h.cls = cls;
  h.achieved = ACHIEVEMENTS.map((a) => a.id);
  return h;
}

describe('Treasures (CP6, docs/design/treasures.md)', () => {
  it('the Kiln has its 6, each rule a rank-1 number equal to the old literal', () => {
    expect(TREASURE_IDS.filter((t) => TREASURES[t].place === 'kiln')).toHaveLength(6);
    expect(treasureValue('gluttonsGem', 1)).toBe(0.25);
    expect(treasureValue('kilnbreaker', 1)).toBe(1);
    expect(treasureValue('tetheredShield', 1)).toBe(4);
    expect(treasureValue('bankedFlame', 1)).toBe(2.5);
    expect(treasureValue('castCutter', 1)).toBe(1.35);
    expect(treasureValue('rebukingLight', 1)).toBe(1.25);
    expect(treasureValue('bankedFlame', 3)).toBe(3.75);
    expect(treasureValue('bankedFlame', 9)).toBe(3.75);
  });

  it('every class can find something in the Kiln; the Slagbinder only the shared two', () => {
    for (const cls of CLASSES) expect(treasurePool('kiln', cls).length).toBe(cls === 'slagbinder' ? 2 : 3);
    expect(treasurePool('ashvents', 'lumen').map((t) => t.id)).toEqual(['forksHood', 'ventKeepersRing']);
  });

  it('rule 1: an Epic-or-better Kiln drop is a Treasure for that class, and the random stream is unchanged', () => {
    for (const cls of CLASSES) {
      for (let k = 0; k < 40; k++) {
        for (const rarity of ['rare', 'epic', 'legendary', 'mythic'] as const) {
          const a = new Rng(k + 7);
          const b = new Rng(k + 7);
          const kiln = rollDrop(a, `i${k}`, 12, 1, rarity, cls, 5, 'boss', 'kiln');
          const elsewhere = rollDrop(b, `i${k}`, 12, 1, rarity, cls, 5, 'boss');
          // The next roll is the same either way: no new random call.
          expect(a.next()).toBe(b.next());
          expect(kiln.rarity).toBe(elsewhere.rarity);
          if (kiln.rarity === 'rare' || kiln.rarity === 'common' || kiln.rarity === 'uncommon') {
            expect(kiln.treasure).toBeUndefined();
            continue;
          }
          const t = TREASURES[kiln.treasure!];
          expect(t).toBeDefined();
          expect(!t.cls || t.cls === cls).toBe(true);
          expect(kiln.slot).toBe(t.slot);
          expect(kiln.name).toBe(t.name);
          expect(kiln.rank).toBe(1);
          // One rule only: the Treasure's.
          const rules = [kiln.mythic, kiln.weaponFx, kiln.set].filter(Boolean);
          expect(rules).toEqual([ruleId(t.rule)]);
        }
      }
    }
  });

  it('rank 1 is today: a Treasure gives the same loadout as an item with the same rule', () => {
    for (const id of TREASURE_IDS) {
      const t = TREASURES[id];
      const tre = treasureItem(id, 'i6');
      const plain: Item = { ...tre };
      delete plain.treasure;
      delete plain.rank;
      const a = loadoutFrom({}, [tre]);
      const b = loadoutFrom({}, [plain]);
      if ('set' in t.rule) {
        // A set Treasure is the 2-piece at rank 1 (a lone old piece did nothing).
        expect(a.sets[t.rule.set]).toBe(2);
        expect(b.sets[t.rule.set]).toBe(1);
        continue;
      }
      const { ranks, ...rest } = a;
      expect(ranks).toEqual({ [ruleId(t.rule)]: 1 });
      expect(rest).toEqual(b);
    }
  });

  it('a rank-2 set Treasure turns on both bonuses; ranks raise the main number in the world', () => {
    const mitts = { ...treasureItem('kilnMothersMitts', 'i2'), rank: 2 };
    expect(loadoutFrom({}, [mitts]).sets.kilnbreaker).toBe(3);
    const tongs = { ...treasureItem('stokersLastTongs', 'i4'), rank: 3 };
    const w = new World({ seed: 1, cls: 'emberwright', tier: 1, omens: [], gear: [tongs] });
    expect(w.treasureNum('bankedFlame')).toBe(3.75);
    const w1 = new World({ seed: 1, cls: 'emberwright', tier: 1, omens: [], gear: [{ ...tongs, rank: 1 }] });
    expect(w1.treasureNum('bankedFlame')).toBe(2.5);
    // A rule worn with no Treasure plays at rank 1.
    expect(new World({ seed: 1, cls: 'emberwright', tier: 1, omens: [] }).treasureNum('castCutter')).toBe(1.35);
    const gem = { ...treasureItem('tastersRing', 'i5'), rank: 2 };
    expect(loadoutFrom({}, [gem]).xpMult).toBeCloseTo(1.31, 10);
  });

  it('rule 3: a second copy raises the held one to rank 2 and never lands in the bags', () => {
    const h = hero();
    const held = treasureItem('tastersRing', 'i1');
    h.inventory.push(held);
    h.equipped.ring = held.id;
    h.nextItemId = 2;
    const copy = treasureItem('tastersRing', 'i2', 'epic', 4);
    const r = applyRun(h, 9, run(), false, [copy], []);
    expect(h.inventory.filter((i) => i.treasure === 'tastersRing')).toHaveLength(1);
    expect(held.rank).toBe(2);
    expect(held.ilvl).toBe(10); // the copy was worse, so the held one keeps its stats
    expect(r.treasures).toEqual([{ treasure: 'tastersRing', rank: 2 }]);
    expect(r.items.some((i) => i.id === copy.id)).toBe(false);
    expect(treasureLine(r.treasures![0])).toBe("A second Taster's Ring: yours is now rank 2.");
  });

  it('a better copy gives the held one its rarity, item level and more of its stats, and a worn copy is swapped for the held one', () => {
    const h = hero();
    const held = treasureItem('tastersRing', 'i1', 'epic', 5);
    const had = structuredClone(held.stats);
    h.inventory.push(held);
    h.nextItemId = 2;
    const copy = treasureItem('tastersRing', 'i2', 'mythic', 12);
    applyRun(h, 9, run(), false, [copy], [copy.id]);
    expect(held.rarity).toBe('mythic');
    expect(held.ilvl).toBe(12);
    // Batch 16 step 5zzzzzg: nothing the held one gave goes down, and it has a mythic's five stats.
    expect(held.stats).toHaveLength(copy.stats.length);
    for (const s of had) expect(held.stats.find((x) => x.stat === s.stat)!.value).toBeGreaterThanOrEqual(s.value);
    expect(h.equipped.ring).toBe(held.id);
    expect(h.inventory.some((i) => i.id === copy.id)).toBe(false);
  });

  it('a copy of a rank-3 Treasure breaks down for its salvage embers', () => {
    const h = hero();
    const held = { ...treasureItem('wheelKnife', 'i1'), rank: 3 };
    h.cls = 'duskblade';
    h.inventory.push(held);
    h.nextItemId = 2;
    const copy = treasureItem('wheelKnife', 'i2', 'epic', 3);
    const before = h.embers;
    const r = applyRun(h, 9, run(), false, [copy], []);
    expect(held.rank).toBe(3);
    expect(r.treasures).toEqual([{ treasure: 'wheelKnife', rank: 3, embers: RARITY.epic.salvage }]);
    expect(h.embers - before - (r.carriedEmbers ?? 0)).toBe(RARITY.epic.salvage);
    expect(treasureLine(r.treasures![0])).toBe(`Your Wheel Knife is at its best. ${RARITY.epic.salvage} embers instead.`);
  });

  // Batch 14 fix 7c: past the caps a Treasure copy over the worn one's item level is the drop that beats worn gear.
  it('a rank-3 copy with a higher item level raises the held one and says so', () => {
    const h = hero();
    const held = { ...treasureItem('wheelKnife', 'i1', 'epic', 47), rank: 3 };
    h.cls = 'duskblade';
    h.inventory.push(held);
    h.nextItemId = 2;
    const copy = treasureItem('wheelKnife', 'i2', 'epic', 48);
    const r = applyRun(h, 9, run(), false, [copy], []);
    expect(held.ilvl).toBe(48);
    expect(r.treasures).toEqual([{ treasure: 'wheelKnife', rank: 3, embers: RARITY.epic.salvage, ilvl: [47, 48], moves: expect.any(Array) }]);
    expect(treasureLines(r.treasures!)).toEqual([`Your Wheel Knife took a better copy: iLvl 47 to 48, +${RARITY.epic.salvage} embers.`]);
    // A copy at or under the held one's item level stays the plain maxed line.
    const low = treasureItem('wheelKnife', 'i3', 'epic', 40);
    h.nextItemId = 3;
    const r2 = applyRun(h, 10, run(), false, [low], []);
    expect(r2.treasures![0].ilvl).toBeUndefined();
    expect(held.ilvl).toBe(48);
  });

  it('two copies in one run: the first is kept, the second ranks it up', () => {
    const h = hero();
    h.nextItemId = 1;
    const a = treasureItem('tastersRing', 'i1');
    const b = treasureItem('tastersRing', 'i2');
    const r = applyRun(h, 9, run(), false, [a, b], []);
    expect(h.inventory.filter((i) => i.treasure === 'tastersRing').map((i) => i.rank)).toEqual([2]);
    expect(r.treasures).toHaveLength(1);
  });

  it('salvage all keeps a Treasure and a plain Legendary', () => {
    const h = hero();
    const t = treasureItem('tastersRing', 'i1', 'epic', 1);
    const leg = makeItem(new Rng(2), 'i2', 'ring', 'legendary', 1);
    const worn = makeItem(new Rng(3), 'i3', 'ring', 'rare', 90);
    h.inventory.push(t, leg, worn);
    h.equipped.ring = worn.id;
    const plan = salvageAllPlan(h);
    expect(plan.items.map((i) => i.id)).toEqual([]);
    expect(plan.kept).toBe(2);
  });

  it('a set Treasure fills its whole page in the Collection book', () => {
    expect(entriesOf(treasureItem('kilnMothersMitts', 'i1'))).toEqual(['set:kilnbreaker:head', 'set:kilnbreaker:hands', 'set:kilnbreaker:trinket']);
  });

  describe('old saves', () => {
    it('items with a Kiln rule become its Treasure; extra copies become plain; set pieces give rank n - 1', () => {
      const h = hero();
      const g1 = makeItem(new Rng(1), 'i1', 'ring', 'mythic', 10);
      g1.mythic = 'gluttonsGem';
      const g2 = makeItem(new Rng(2), 'i2', 'hands', 'mythic', 14);
      g2.mythic = 'gluttonsGem';
      const s = (['head', 'hands', 'trinket'] as const).map((slot, k) => ({ ...makeItem(new Rng(9 + k), `s${k}`, slot, 'rare', 8), set: 'kilnbreaker' as const }));
      // Every Mythic has a Treasure since CP6 step 3, and every set since batch 7 (the Ventwalker is Cousin Fork's Hood).
      const pf = { ...makeItem(new Rng(3), 'i3', 'trinket', 'rare', 10), set: 'ventwalker' as const };
      h.inventory.push(g1, g2, ...s, pf);
      h.equipped.ring = g1.id;
      h.equipped.hands = s[1].id;
      toTreasures(h);
      // Worn first: g1 is the Treasure even though g2 is a higher item level.
      expect(g1.treasure).toBe('tastersRing');
      expect(g1.rank).toBe(2);
      expect(g1.name).toBe("The Taster's Ring");
      expect(g1.slot).toBe('ring');
      expect(g2.treasure).toBeUndefined();
      expect(g2.mythic).toBeUndefined();
      expect(s[1].treasure).toBe('kilnMothersMitts');
      expect(s[1].rank).toBe(2);
      expect(s.filter((p) => p.set)).toHaveLength(1);
      // One lone piece becomes its set's Treasure at rank 1.
      expect(pf.treasure).toBe('forksHood');
      expect(pf.rank).toBe(1);
      expect(pf.set).toBe('ventwalker');
      // Safe on every load.
      const again = JSON.stringify(h.inventory);
      toTreasures(h);
      expect(JSON.stringify(h.inventory)).toBe(again);
    });

    it("the reference heroes keep their loadout: same stats, Mythics and weapon effects, sets never weaker", () => {
      const root = new URL('../tools/heroes/matrix/', import.meta.url);
      let files = 0;
      for (const cls of readdirSync(root)) {
        for (const f of readdirSync(new URL(`${cls}/`, root)).filter((x) => x.endsWith('.json'))) {
          const raw = readFileSync(new URL(`${cls}/${f}`, root), 'utf8');
          const before = loadoutFrom({}, equippedItems(JSON.parse(raw)));
          const after = loadoutFrom({}, equippedItems(toTreasures(JSON.parse(raw))));
          expect(after.dmgMult).toBe(before.dmgMult);
          expect(after.maxHpBonus).toBe(before.maxHpBonus);
          expect(after.hasteMult).toBe(before.hasteMult);
          expect(after.mythics).toEqual(before.mythics);
          expect(after.weaponFx).toEqual(before.weaponFx);
          expect(after.xpMult).toBeGreaterThanOrEqual(before.xpMult);
          for (const [set, n] of Object.entries(before.sets)) expect(after.sets[set as 'kilnbreaker']).toBeGreaterThanOrEqual(n ?? 0);
          files++;
        }
      }
      expect(files).toBeGreaterThan(10);
    });
  });
});

describe('batch 10 fix 9e: one line per Treasure at its best', () => {
  it('merges maxed copies of one Treasure and keeps rank-ups one line each', () => {
    const lines = treasureLines([
      { treasure: 'tastersRing', rank: 3, embers: 20 },
      { treasure: 'tastersRing', rank: 3, embers: 20 },
    ]);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/is at its best\. 2 copies: 40 embers instead\.$/);
    expect(treasureLines([{ treasure: 'tastersRing', rank: 3, embers: 20 }])).toEqual([treasureLine({ treasure: 'tastersRing', rank: 3, embers: 20 })]);
  });
});
