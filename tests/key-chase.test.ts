import { describe, expect, it } from 'vitest';
import { keyChase, keyChaseLine, keyLootTop, keyUpgradeOdds, PROGRESS_LINE_MAX } from '../sim/progressline';
import { applyRun, equippedItems, gearUpgrades, heroMaxLevel, itemScore, makeItem, newHero, pickKey } from '../sim/hero';
import { KEYS, keyIlvl } from '../sim/content/keys';
import { MAX_TIER } from '../sim/content/scaling';
import { SLOTS } from '../sim/content/items';
import { Rng } from '../sim/rng';

// Batch 14 fix 7c (18 Dec 2026): past the caps, "none better" names the next Key here and what a win brings.
describe('Key chase past the caps', () => {
  // The hour-10 panel save: level 20, tier 15 beaten, Kiln Key +10, worn pieces at iLvl 47 and 48.
  const capped = (worn = [47, 48]) => {
    const h = newHero();
    h.level = heroMaxLevel();
    h.maxTier = MAX_TIER + 1;
    h.keys = { kiln: 10 };
    h.keyBest = { kiln: 9 };
    worn.forEach((ilvl, k) => {
      const it = makeItem(new Rng(k + 3), `w${k}`, k ? 'head' : 'ring', 'mythic', ilvl);
      h.inventory.push(it);
      h.equipped[it.slot] = it.id;
    });
    return h;
  };

  it('a Key win drops at most hero level + Key tier - 1 + keyIlvl + 3 (the chest +2, its roll +1)', () => {
    const h = capped();
    expect(keyLootTop(h, 10)).toBe(20 + 14 + keyIlvl(10) + 3);
    expect(keyLootTop(h, 10)).toBe(42); // the panel's Kiln +10 drops: iLvl 38-42 (tools/keyloot.ts)
  });

  // Batch 16 step 5zzh: main said "Win at Key +22 here" for this hero, whose every win at +10 already brings better gear.
  it("names the hero's own Key, where every win brings a piece over worn gear", () => {
    const h = capped();
    const c = keyChase(h, 'kiln')!;
    expect(c).toEqual({ key: 10, odds: 100 });
    expect(keyChaseLine(c)).toBe('Win at Key +10 here: better gear');
  });

  it('is true: every own-Key win betters a worn slot', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const h = capped();
      SLOTS.filter((sl) => !h.equipped[sl]).forEach((sl, k) => {
        const it = makeItem(new Rng(k + 9), `f${k}`, sl, 'mythic', 48);
        h.inventory.push(it);
        h.equipped[sl] = it.id;
      });
      const before = new Map(equippedItems(h).map((i) => [i.id, itemScore(i)]));
      const r = applyRun(h, seed, { victory: true, tier: 15, time: 200, kills: 200, level: 15, damageDealt: 50000, talents: {}, fightsCleared: 3, dungeon: 'kiln', keyLevel: keyChase(h, 'kiln')!.key }, false);
      const raised = equippedItems(h).some((i) => itemScore(i) > (before.get(i.id) ?? Infinity));
      expect(raised || gearUpgrades(h, r.items).length > 0, `seed ${seed}`).toBe(true);
    }
  });

  it('on a lower picked Key it names that Key and the odds the Key sheet shows', () => {
    const h = capped();
    h.keys = { kiln: 46 };
    pickKey(h, 'kiln', 20);
    const c = keyChase(h, 'kiln')!;
    expect(c).toEqual({ key: 20, odds: 43 });
    expect(c.odds).toBe(keyUpgradeOdds(h, 'kiln', 20));
    expect(keyChaseLine(c)).toBe('Win Key +20: 43% for better gear');
    pickKey(h, 'kiln', 1);
    expect(keyChase(h, 'kiln')).toEqual({ key: 1, odds: 2 });
    for (const odds of [1, 99, 100]) expect(keyChaseLine({ key: KEYS.maxLevel, odds }).length).toBeLessThanOrEqual(PROGRESS_LINE_MAX);
  });

  it('counts the floor under the best Key won anywhere', () => {
    const h = capped();
    h.keyBest = { kiln: 9, coldmarrow: 30 };
    expect(keyChase(h, 'kiln')).toEqual({ key: 30 - KEYS.floorGap, odds: 100 });
  });

  it('says nothing below the caps, in a place with no Key, or with nothing worn', () => {
    const h = capped();
    expect(keyChase(h, 'hammerdeep')).toBeUndefined();
    expect(keyChase(h, undefined)).toBeUndefined();
    expect(keyChase(capped([]), 'kiln')).toBeUndefined();
    h.maxTier = MAX_TIER;
    expect(keyChase(h, 'kiln')).toBeUndefined();
    expect(keyUpgradeOdds(h, 'kiln', 10)).toBe(0);
  });
});
