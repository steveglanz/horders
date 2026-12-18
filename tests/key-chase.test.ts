import { describe, expect, it } from 'vitest';
import { keyChase, keyChaseLine, keyLootTop, PROGRESS_LINE_MAX } from '../sim/progressline';
import { heroMaxLevel, makeItem, newHero } from '../sim/hero';
import { KEYS, keyIlvl } from '../sim/content/keys';
import { MAX_TIER } from '../sim/content/scaling';
import { Rng } from '../sim/rng';

// Batch 14 fix 7c (18 Dec 2026): past the caps, "none better" names the Key whose loot passes your lowest worn piece.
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

  it('names the lowest Key here whose loot reaches one past the lowest worn piece', () => {
    const h = capped();
    const c = keyChase(h, 'kiln')!;
    expect(c.ilvl).toBe(48);
    expect(keyLootTop(h, c.key)).toBeGreaterThanOrEqual(48);
    expect(keyLootTop(h, c.key - 1)).toBeLessThan(48);
    expect(c.key).toBe(22);
    expect(keyChaseLine(c)).toBe('Next: Key +22 here drops iLvl 48');
    expect(keyChaseLine(c).length).toBeLessThanOrEqual(PROGRESS_LINE_MAX);
    expect(keyChaseLine({ key: KEYS.maxLevel, ilvl: 199 }).length).toBeLessThanOrEqual(PROGRESS_LINE_MAX);
  });

  it('says nothing below the caps, in a place with no Key, with nothing worn, or when this Key already drops that high', () => {
    const h = capped();
    expect(keyChase(h, 'hammerdeep')).toBeUndefined();
    expect(keyChase(h, undefined)).toBeUndefined();
    expect(keyChase(capped([40]), 'kiln')).toBeUndefined();
    expect(keyChase(capped([]), 'kiln')).toBeUndefined();
    h.maxTier = MAX_TIER;
    expect(keyChase(h, 'kiln')).toBeUndefined();
  });

  it('counts the floor under the best Key won anywhere', () => {
    const h = capped();
    // A Coldmarrow +30 lifts the Kiln's Key to +27 (floorGap 3), whose loot already reaches iLvl 48 (37 + 13).
    h.keyBest = { kiln: 9, coldmarrow: 30 };
    expect(keyLootTop(h, 30 - KEYS.floorGap)).toBeGreaterThanOrEqual(48);
    expect(keyChase(h, 'kiln')).toBeUndefined();
  });

  it('gives up past the top Key', () => {
    expect(keyChase(capped([400]), 'kiln')).toBeUndefined();
  });
});
