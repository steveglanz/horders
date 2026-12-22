// Batch 16 step 5zzb: the lower Key picker (Steve's pick, 22 Dec 2026). A picked Key is played and moves by itself; the
// hero's own Key never moves for it, and it pays less.
import { describe, expect, it } from 'vitest';
import { applyRun, equippedItems, HeroProfile, keyLevelOf, keyPlayed, makeItem, newHero, pickKey, rollLoot } from '../sim/hero';
import { KEYS, keyEmbers, keyPieceShare } from '../sim/content/keys';
import { SLOTS } from '../sim/content/items';
import { Rng } from '../sim/rng';

const run = (more: object) => ({ victory: true, tier: 15, time: 100, kills: 200, level: 15, damageDealt: 50000, talents: {}, fightsCleared: 3, dungeon: 'kiln' as const, ...more });

/** Capped, Kiln own +44 lifted to +46 by a Wrackline best of +49 (the 5zzb hour-15.5 save's Keys). */
function hero(): HeroProfile {
  const h = newHero();
  h.level = 20;
  h.maxTier = 16;
  h.keys = { kiln: 44, wrackline: 49 };
  h.keyBest = { kiln: 43, wrackline: 46 + KEYS.floorGap };
  SLOTS.forEach((sl, i) => {
    const it = makeItem(new Rng(500 + i), `w${i}`, sl, 'mythic', 77, h.cls);
    h.inventory.push(it);
    h.equipped[sl] = it.id;
  });
  return h;
}

describe('the lower Key picker (5zzb)', () => {
  it('plays the own Key until a lower one is picked, and holds the pick between +1 and the own Key', () => {
    const h = hero();
    expect(keyPlayed(h, 'kiln')).toBe(46);
    pickKey(h, 'kiln', 30);
    expect(keyPlayed(h, 'kiln')).toBe(30);
    expect(keyPlayed(h, 'wrackline')).toBe(49);
    pickKey(h, 'kiln', -4);
    expect(keyPlayed(h, 'kiln')).toBe(1);
    pickKey(h, 'kiln', 46);
    expect(h.keyPick).toBeUndefined();
    h.keyPick = { kiln: 90 };
    expect(keyPlayed(h, 'kiln')).toBe(46);
  });

  it('a run on a picked Key moves the pick, never the own Key', () => {
    const h = hero();
    pickKey(h, 'kiln', 30);
    const lost = applyRun(h, 1, run({ keyLevel: 30, victory: false }), false);
    expect([lost.keyFrom, lost.keyTo, lost.keyNext, lost.keyOwn]).toEqual([30, 29, undefined, 46]);
    expect(keyPlayed(h, 'kiln')).toBe(29);
    const won = applyRun(h, 2, run({ keyLevel: 29 }), false);
    expect(won.keyTo).toBe(31);
    expect(won.keyEmbers).toBe(keyEmbers(29, true));
    expect(keyPlayed(h, 'kiln')).toBe(31);
    expect(h.keys).toEqual({ kiln: 44, wrackline: 49 });
    expect(h.keyBest?.kiln).toBe(43);
    expect(keyLevelOf(h, 'kiln')).toBe(46);
  });

  it('a pick that climbs back to the own Key is dropped, and own-Key runs move the own Key as before', () => {
    const h = hero();
    pickKey(h, 'kiln', 45);
    applyRun(h, 1, run({ keyLevel: 45 }), false);
    expect(h.keyPick).toBeUndefined();
    const r = applyRun(h, 2, run({ keyLevel: 46 }), false);
    expect(r.keyOwn).toBeUndefined();
    expect(h.keys?.kiln).toBe(47);
  });

  it('the chest piece over worn gear comes in proportion on a lower Key, always on the own one', () => {
    expect(keyPieceShare(46, 46)).toBe(1);
    expect(keyPieceShare(23, 46)).toBe(0.5);
    const h = hero();
    const over = (keyLevel: number) => {
      let n = 0;
      for (let seed = 1; seed <= 400; seed++) if (rollLoot(seed, run({ keyLevel }), h, false).items.some((i) => i.ilvl > 77)) n++;
      return n / 400;
    };
    expect(Math.min(...equippedItems(h).map((i) => i.ilvl))).toBe(77);
    expect(over(46)).toBe(1);
    expect(over(23)).toBeGreaterThan(0.42);
    expect(over(23)).toBeLessThan(0.58);
    expect(over(1)).toBeLessThan(0.06);
  });
});
