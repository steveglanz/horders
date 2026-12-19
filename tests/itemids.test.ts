// Batch 15 step 13f: the min-maxer's 20-hour save held 25 pairs of items under one id ("6 equipped" over 8 worn tiles,
// a ring in the head slot). The World numbers every item it rolls, a bag left on the floor too, so a run's drops can skip
// ids; the end chest counted only the drops that came home and took a skipped-over id again.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { applyRun, equippedItems, newHero, nextIdAfter, repairItemIds, type HeroProfile } from '../sim/hero';
import { World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';

const dupes = (h: HeroProfile) => h.inventory.length - new Set(h.inventory.map((i) => i.id)).size;

describe('item ids (batch 15 step 13f)', () => {
  it('the end chest never reuses an id a run drop holds, with a bag left behind', () => {
    const h = newHero();
    h.level = 6; h.maxTier = 3; h.wins = 3; h.runs = 3; h.nextItemId = 100;
    const w = new World({ seed: 11, tier: 3, gear: equippedItems(h), passives: h.passives, heroLevel: h.level, nextItemId: h.nextItemId });
    while (w.state !== 'ended' && w.time < 600) { if (w.state === 'draft') w.choose(botChoose(w)); else w.step(botInput(w)); }
    // A bag left on the floor: keep only the last drop, as if the earlier ones were never picked up.
    const drops = w.runDrops.slice(-1);
    expect(drops.length).toBe(1);
    const s = { ...w.summary(), victory: true, fightsCleared: Math.max(1, w.summary().fightsCleared ?? 1) };
    applyRun(h, 11, s, true, drops, []);
    expect(dupes(h)).toBe(0);
    expect(h.nextItemId).toBe(nextIdAfter({ ...h, nextItemId: 100 }, drops) + h.inventory.length - drops.length);
    for (const it of h.inventory) expect(Number(it.id.slice(1))).toBeLessThan(h.nextItemId);
  });

  it('repairs the min-maxer\'s save: one id per item, each slot wears an item of that slot', () => {
    const h = JSON.parse(readFileSync('tools/heroes/hero-h10-keys.json', 'utf8')) as HeroProfile;
    expect(dupes(h)).toBe(25);
    const before = { ...h.equipped };
    const fixed = repairItemIds(h);
    expect(fixed).toBe(25);
    expect(dupes(h)).toBe(0);
    // Every slot keeps its id, now naming the piece of that slot (head i234 was a ring's id too).
    expect(h.equipped).toEqual(before);
    for (const [slot, id] of Object.entries(h.equipped)) expect(h.inventory.find((i) => i.id === id)?.slot).toBe(slot);
    expect(new Set(Object.values(h.equipped)).size).toBe(equippedItems(h).length);
    // Clean now: a second pass changes nothing.
    expect(repairItemIds(h)).toBe(0);
  });
});
