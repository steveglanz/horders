import { describe, expect, it } from 'vitest';
import { makeItem } from '../sim/hero';
import { Rng } from '../sim/rng';
import { World } from '../sim/world';
import { GROUP_HOARD, ITEM_LINES, MYTHICS, PLACE_ITEMS, RARITIES, RARITY_PREFIX, SLOTS, TREASURES, TREASURE_IDS, WEAPON_FX, treasurePool, treasureValue, ruleId } from '../sim/content/items';
import type { ClassId } from '../sim/content/emberwright';

const CLASSES: ClassId[] = ['emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder'];
const PLACES = ['coldmarrow', 'wrackline'] as const;
const names = (p: (typeof PLACES)[number]) => [...Object.values(PLACE_ITEMS[p]!.plain).flat(), ...Object.values(PLACE_ITEMS[p]!.weapon).flat()];
const placeTreasures = (p: string) => TREASURE_IDS.map((t) => TREASURES[t]).filter((t) => t.place === p);

describe('Coldmarrow and Wrackline items and Treasures (CP6 step 3, docs/design/coldmarrow-wrackline-items.md)', () => {
  it('the Coldmarrow has 6 Treasures and the Wrackline 5, as in the treasures.md table', () => {
    const cm = placeTreasures('coldmarrow');
    expect(cm.map((t) => ruleId(t.rule))).toEqual(['giantsBane', 'hearthkeeper', 'bankedHeart', 'anchoredDawn', 'wardingSweep', 'clingingSlag']);
    const wr = placeTreasures('wrackline');
    expect(wr.map((t) => ruleId(t.rule))).toEqual(['wrackrider', 'redLedger', 'ringwallVow', 'clinkerCrown', 'tenderLight']);
    for (const t of [...cm, ...wr]) {
      expect(ITEM_LINES[t.name]).toBeTruthy();
      if ('weaponFx' in t.rule) expect(WEAPON_FX[t.rule.weaponFx].cls).toBe(t.cls);
      if ('mythic' in t.rule) expect(MYTHICS[t.rule.mythic].cls).toBe(t.cls);
    }
    // Every class can find something in both (the set at least).
    for (const p of PLACES) for (const cls of CLASSES) expect(treasurePool(p, cls).length).toBeGreaterThanOrEqual(1);
  });

  it('the 29 solo-place Treasures are built: every Mythic and weapon effect has its Treasure', () => {
    expect(TREASURE_IDS.filter((t) => !GROUP_HOARD.includes(TREASURES[t].place))).toHaveLength(29);
    const rules = new Set(TREASURE_IDS.map((t) => ruleId(TREASURES[t].rule)));
    for (const m of Object.keys(MYTHICS)) expect(rules.has(m)).toBe(true); // court rules too (batch 7)
    for (const f of Object.keys(WEAPON_FX)) expect(rules.has(f)).toBe(true);
  });

  it('rank 1 is the old literal for all 11 rules, and ranks raise it', () => {
    const old: Record<string, number> = {
      giantsBane: 1.3, hearthkeeper: 1, bankedHeart: 15, anchoredDawn: 1.5, wardingSweep: 0.015, clingingSlag: 6,
      wrackrider: 1, redLedger: 0.5, ringwallVow: 0.2, clinkerCrown: 2, tenderLight: 2,
    };
    for (const [rule, v] of Object.entries(old)) expect(treasureValue(rule, 1)).toBe(v);
    for (const rule of Object.keys(old)) {
      const [a, b, c] = [1, 2, 3].map((r) => treasureValue(rule, r));
      if (rule === 'hearthkeeper' || rule === 'wrackrider') expect([a, b, c]).toEqual([1, 1, 1.25]);
      else expect(a < b && b < c).toBe(true);
    }
  });

  it('a rank-3 Treasure reaches the world, and no Treasure plays at rank 1', () => {
    const item = makeItem(new Rng(1), 'i1', 'ring', 'mythic', 10, 'slagbinder', 'wrackline');
    const w3 = new World({ seed: 1, cls: 'slagbinder', tier: 1, omens: [], gear: [{ ...item, treasure: 'rustedShackle', mythic: 'clinkerCrown', rank: 3 }] });
    expect(w3.treasureNum('clinkerCrown')).toBe(3);
    expect(new World({ seed: 1, cls: 'slagbinder', tier: 1, omens: [] }).treasureNum('clinkerCrown')).toBe(2);
  });

  it('drops use the written names: plain gear Common to Rare, a Treasure from Epic up', () => {
    const prefixes = new Set(Object.values(RARITY_PREFIX).flat());
    for (const p of PLACES) {
      const all = names(p);
      const rng = new Rng(17);
      for (let k = 0; k < 600; k++) {
        const cls = CLASSES[k % 5];
        const rarity = RARITIES[k % RARITIES.length];
        const it = makeItem(rng, `i${k}`, SLOTS[k % SLOTS.length], rarity, 5, cls, p);
        // (An effect ring's plain name can start like a prefix: Coldmarrow's "Cracked Ice Band".)
        if (!it.ringFx) expect(prefixes.has(it.name.split(' ')[0])).toBe(false);
        if (RARITIES.indexOf(rarity) >= RARITIES.indexOf('epic') && it.ringFx) {
          // Batch L step L3: half of the Epic+ rings carry a ring effect and a plain ring name instead of a Treasure.
          expect(it.slot).toBe('ring');
          expect(all).toContain(it.name);
          expect(it.treasure).toBeUndefined();
        } else if (RARITIES.indexOf(rarity) >= RARITIES.indexOf('epic')) {
          expect(TREASURES[it.treasure!].place).toBe(p);
          expect(it.name).toBe(TREASURES[it.treasure!].name);
        } else {
          expect(all).toContain(it.name);
          expect(it.treasure).toBeUndefined();
        }
      }
    }
  });

  it("a place's names don't change the item's rolls", () => {
    for (const p of PLACES) for (const slot of SLOTS) {
      const a = makeItem(new Rng(9), 'x', slot, 'rare', 8, 'lumen');
      const b = makeItem(new Rng(9), 'x', slot, 'rare', 8, 'lumen', p);
      expect({ ...b, name: a.name }).toEqual(a);
    }
  });

  it('no name is a foe of either place', () => {
    const foes = /rimehound|frost jar|snuffer|weaver|dimhorn|lurker|hauler|bilge|bollard|conch/i;
    for (const p of PLACES) for (const n of [...names(p), ...placeTreasures(p).map((t) => t.name)]) expect(n).not.toMatch(foes);
  });
});
