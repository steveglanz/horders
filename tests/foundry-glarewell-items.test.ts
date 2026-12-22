import { describe, expect, it } from 'vitest';
import { makeItem } from '../sim/hero';
import { Rng } from '../sim/rng';
import { World } from '../sim/world';
import { ITEM_LINES, PLACE_ITEMS, RARITIES, RARITY_PREFIX, SLOTS, TREASURES, TREASURE_IDS, treasurePool, treasureValue, ruleId } from '../sim/content/items';
import { WEAPON_FX } from '../sim/content/items';
import type { ClassId } from '../sim/content/emberwright';

const CLASSES: ClassId[] = ['emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder'];
const PLACES = ['foundry', 'glarewell'] as const;
const names = (p: (typeof PLACES)[number]) => [...Object.values(PLACE_ITEMS[p]!.plain).flat(), ...Object.values(PLACE_ITEMS[p]!.weapon).flat()];

describe('Foundry and Glarewell items and Treasures (CP6 step 2, docs/design/foundry-glarewell-items.md)', () => {
  it('each place has its own 6 Treasures: a shared rule, its set, two class pieces and two class weapons', () => {
    for (const p of PLACES) {
      const ts = TREASURE_IDS.map((t) => TREASURES[t]).filter((t) => t.place === p);
      expect(ts).toHaveLength(6);
      expect(ts.filter((t) => !t.cls)).toHaveLength(2);
      expect(ts.filter((t) => 'set' in t.rule)).toHaveLength(1);
      expect(ts.filter((t) => t.slot === 'weapon' && t.cls)).toHaveLength(2);
      for (const t of ts) {
        expect(ITEM_LINES[t.name]).toBeTruthy();
        // A class weapon effect only drops for its own class.
        if ('weaponFx' in t.rule) expect(WEAPON_FX[t.rule.weaponFx].cls).toBe(t.cls);
      }
      // Every class can find something there (the shared two at least).
      for (const cls of CLASSES) expect(treasurePool(p, cls).length).toBeGreaterThanOrEqual(2);
    }
  });

  it('rank 1 is the old literal for all 12 rules', () => {
    const old: Record<string, number> = {
      phoenixFeather: 0.5, tidewalker: 1, wanderersWake: 0.5, moltenCore: 0.5, worryingEdge: 0.025, rallyingSweep: 2,
      splittingCinders: 0.15, glarewarden: 1, mirrorstep: 0.5, eclipseGlass: 1.4, piercingCinders: 1, temperedLob: 3,
    };
    for (const [rule, v] of Object.entries(old)) expect(treasureValue(rule, 1)).toBe(v);
    // Ranks raise the number (Wanderer's Wake is a recovery multiplier, so it falls); the Burning Glass passes whole foes.
    for (const rule of Object.keys(old)) {
      const [a, b, c] = [1, 2, 3].map((r) => treasureValue(rule, r));
      if (rule === 'wanderersWake') expect(a > b && b > c).toBe(true);
      else if ('set' in TREASURES[TREASURE_IDS.find((t) => ruleId(TREASURES[t].rule) === rule)!].rule) expect([a, b, c]).toEqual([1, 1, 1.25]);
      else expect(a < b && b < c).toBe(true);
    }
    for (const r of [1, 2, 3]) expect(Number.isInteger(treasureValue('piercingCinders', r))).toBe(true);
  });

  it('a rank-3 Treasure reaches the world, and no Treasure plays at rank 1', () => {
    const gun = { ...TREASURES.spyglassGun, rank: 3 };
    const item = makeItem(new Rng(1), 'i1', 'weapon', 'epic', 10, 'slagbinder', 'glarewell');
    const w3 = new World({ seed: 1, cls: 'slagbinder', tier: 1, omens: [], gear: [{ ...item, treasure: gun.id, weaponFx: 'temperedLob', rank: 3 }] });
    expect(w3.treasureNum('temperedLob')).toBe(5);
    expect(new World({ seed: 1, cls: 'slagbinder', tier: 1, omens: [] }).treasureNum('temperedLob')).toBe(3);
  });

  it('drops use the written names: plain gear Common to Rare, a Treasure from Epic up', () => {
    const prefixes = new Set(Object.values(RARITY_PREFIX).flat());
    for (const p of PLACES) {
      const all = names(p);
      const rng = new Rng(13);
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

  it('follows the voice guide, and no name repeats in any place or Treasure', () => {
    const banned = /\b(ancient|eldritch|arcane|void|titan|shadow|doom|abyss|celestial|infernal|primal|mystic|essence|realm|cursed|soul|blood|eternal|ember|cinder|ash|smolder)|heart\b|breaker\b|bane\b|born\b|forged\b|sworn\b/i;
    const placed = Object.keys(PLACE_ITEMS).flatMap((p) => {
      const n = PLACE_ITEMS[p as keyof typeof PLACE_ITEMS]!;
      return [...Object.values(n.plain).flat(), ...Object.values(n.weapon).flat(), ...Object.values(n.court ?? {}), ...Object.values(n.courtWeapon ?? {})];
    });
    const treasures = TREASURE_IDS.map((t) => TREASURES[t].name).filter((n) => !placed.includes(n));
    const all = [...placed, ...treasures];
    expect(new Set(all).size).toBe(all.length);
    for (const p of PLACES) for (const n of [...names(p), ...TREASURE_IDS.filter((t) => TREASURES[t].place === p).map((t) => TREASURES[t].name)]) {
      expect(n).not.toMatch(banned);
    }
    for (const line of Object.values(ITEM_LINES)) {
      expect(line).not.toMatch(banned);
      expect(line.split(' ').length).toBeLessThanOrEqual(12);
      expect(line).not.toMatch(/[!—…]/);
    }
  });
});
