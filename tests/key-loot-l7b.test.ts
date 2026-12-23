// Batch L step L7b (docs/design/loot-chase.md section 16): past the caps a Refire lifts worn pieces over every drop, so
// a won Key run's first chest piece is made for what you wear: a Mythic for the lowest worn slot, KEYS.lootOver item
// levels over it, a copy of the worn Treasure there (which then raises it) or a plain piece of that slot.
import { afterEach, describe, expect, it } from 'vitest';
import { KEYS } from '../sim/content/keys';
import { SLOTS, TREASURES, type Item, type Rarity, type Slot } from '../sim/content/items';
import { applyRun, equippedItems, gearUpgrades, heroScore, itemScore, makeItem, newHero, rollLoot, type HeroProfile } from '../sim/hero';
import { lootFoldLine } from '../client/endbrief';
import { Rng } from '../sim/rng';
import type { RunSummary } from '../sim/world';

const keyWin = (more: Partial<RunSummary> = {}): RunSummary =>
  ({ victory: true, tier: 15, time: 200, kills: 200, level: 15, damageDealt: 50000, talents: {}, fightsCleared: 3, dungeon: 'kiln', keyLevel: 43, ...more });

let nextId = 9000;
function give(h: HeroProfile, slot: Slot, rarity: Rarity, ilvl: number, treasure?: keyof typeof TREASURES): Item {
  const it = makeItem(new Rng(nextId), `i${nextId++}`, slot, rarity, ilvl, h.cls, undefined, treasure ? TREASURES[treasure] : undefined);
  if (treasure) it.rank = 3;
  h.inventory.push(it);
  h.equipped[slot] = it.id;
  return it;
}

/** A capped Emberwright wearing Refired Mythics at 77, the hands a Kiln Treasure at 76 (the lowest). */
function capped(): HeroProfile {
  const h = newHero();
  h.level = 20;
  h.maxTier = 16;
  h.nextItemId = 1;
  for (const sl of SLOTS) {
    if (sl === 'hands') give(h, sl, 'mythic', 76, 'kilnMothersMitts');
    else give(h, sl, 'mythic', 77);
  }
  h.nextItemId = nextId;
  return h;
}

afterEach(() => { KEYS.lootOver = 1; });

describe('a Key chest past the caps can beat Refired gear (L7b)', () => {
  it('the first piece is a Mythic for the lowest worn slot, one item level over it', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const h = capped();
      const first = rollLoot(seed, keyWin(), h, false).items[0];
      expect(first.slot).toBe('hands');
      expect(first.rarity).toBe('mythic');
      expect(first.ilvl).toBe(77);
      expect(first.treasure).toBe('kilnMothersMitts');
    }
  });

  it('a copy of the worn Treasure raises it and never lowers its score', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const h = capped();
      const mitts = equippedItems(h).find((i) => i.slot === 'hands')!;
      // Batch 16 step 5zzzo: its score for this hero, who always crits (more crit adds nothing).
      const before = heroScore(h, mitts);
      const rw = applyRun(h, seed, keyWin(), false);
      expect(mitts.ilvl).toBe(77);
      expect(heroScore(h, mitts)).toBeGreaterThan(before);
      expect(rw.treasures?.some((t) => t.treasure === 'kilnMothersMitts' && t.ilvl?.[1] === 77)).toBe(true);
    }
  });

  it('over a plain worn piece it is a plain piece of that slot (no Treasure moves it elsewhere)', () => {
    const h = capped();
    // Lowest is now the head, a plain Mythic.
    equippedItems(h).find((i) => i.slot === 'hands')!.ilvl = 80;
    const head = equippedItems(h).find((i) => i.slot === 'head')!;
    head.ilvl = 70;
    // L7e: a weak roll, so the piece made for the head always beats it there (else it aims at another slot).
    head.stats = head.stats.slice(0, 1);
    delete head.mythic;
    for (let seed = 1; seed <= 20; seed++) {
      const first = rollLoot(seed, keyWin(), h, false).items[0];
      expect(first.slot).toBe('head');
      expect(first.treasure).toBeUndefined();
      expect(first.ilvl).toBe(71);
    }
  });

  it('L7e: skips a lowest slot it cannot beat (a strong ring roll) and lifts another worn piece', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const h = capped();
      const ring = equippedItems(h).find((i) => i.slot === 'ring')!;
      ring.ilvl = 70;
      ring.strong = true;
      ring.ringFx = 'hotRim';
      delete ring.mythic;
      ring.stats = ring.stats.map((x) => ({ ...x, value: x.value * 10 }));
      const scores = new Map(equippedItems(h).map((i) => [i.slot, heroScore(h, i)]));
      const first = rollLoot(seed, keyWin(), h, false).items[0];
      expect(first.slot).not.toBe('ring');
      const rw = applyRun(h, seed, keyWin(), false);
      expect(rw.items!.length).toBeGreaterThan(0);
      expect(equippedItems(h).some((i) => heroScore(h, i) > (scores.get(i.slot) ?? Infinity))
        || gearUpgrades(h, rw.items!).length > 0).toBe(true);
    }
  });

  it('L7e: a copy that is not strong never lowers a strong worn Treasure', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const h = capped();
      const mitts = equippedItems(h).find((i) => i.slot === 'hands')!;
      mitts.strong = true;
      // A strong roll: its other stats well over a plain copy's (the main stat follows the item level, raisedStats).
      mitts.stats = mitts.stats.map((x, k) => ({ ...x, value: k ? x.value * 3 : x.value }));
      const before = itemScore(mitts);
      applyRun(h, seed, keyWin(), false);
      expect(itemScore(mitts)).toBeGreaterThanOrEqual(before);
    }
  });

  it('changes nothing below the caps, on plain wins, or with KEYS.lootOver -1', () => {
    const low = capped();
    low.level = 19;
    const plain = capped();
    for (let seed = 1; seed <= 30; seed++) {
      const a = rollLoot(seed, keyWin(), low, false).items;
      KEYS.lootOver = -1;
      const off = rollLoot(seed, keyWin(), low, false).items;
      const offCapped = rollLoot(seed, keyWin(), plain, false).items;
      KEYS.lootOver = 1;
      expect(a).toEqual(off);
      expect(rollLoot(seed, keyWin({ keyLevel: undefined }), plain, false).items[0].ilvl).toBeLessThan(77);
      expect(offCapped[0].ilvl).toBeLessThan(77);
    }
  });

  it('the end screen fold says a worn piece went up', () => {
    expect(lootFoldLine(2, 0, 0, 1)).toBe('2 pieces · a worn piece went up');
    expect(lootFoldLine(2, 0, 0, 2)).toBe('2 pieces · 2 worn pieces went up');
    expect(lootFoldLine(2, 1, 0, 1)).toBe('2 pieces, 1 better than yours');
  });
});
