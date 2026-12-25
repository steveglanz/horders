import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { equip, equipPreview, equippedItems, gearScore, gearUpgrades, repairItemIds, type HeroProfile, type RunRewards } from '../sim/hero';
import { statSwap } from '../sim/content/words5n';
import { critFull, heroSheet } from '../sim/statsheet';
import { chestPick } from '../client/winflow';

// Batch 16 step 5zzzc: an item card compares a piece as it would be worn, with the slot's Forge levels carried over.
const load = (f: string): HeroProfile => {
  const h: HeroProfile = JSON.parse(readFileSync(`tools/heroes/${f}.json`, 'utf8'));
  repairItemIds(h); // as the game does on load: the hour-10 save holds repeated ids
  return h;
};
const wornIn = (h: HeroProfile, slot: string) => equippedItems(h).find((i) => i.slot === slot)!;

describe('batch 16 step 5zzzc', () => {
  it("the veteran's spare ring shows the gain it gives, not a loss", () => {
    const h = load('hero-h15-rings');
    const spare = h.inventory.find((i) => i.id === 'i1516')!, cur = wornIn(h, 'ring');
    const p = equipPreview(h, spare).item;
    expect([spare.ilvl, p.ilvl, cur.ilvl]).toEqual([58, 85, 85]);
    expect(statSwap(spare, cur).find((d) => d.stat === 'power')!.text).toBe('-21.9% damage');
    expect(statSwap(p, cur).find((d) => d.stat === 'power')!.text).toBe('+7.8% damage');
  });

  it('for every spare piece in five saves, the preview is what equip does, and it changes nothing', () => {
    let n = 0, carried = 0;
    for (const f of ['hero-t4', 'hero-t6', 'hero-t8', 'hero-h10-keys', 'hero-h15-rings']) {
      const h = load(f);
      const worn = new Set(Object.values(h.equipped));
      for (const it of h.inventory.filter((i) => !worn.has(i.id))) {
        const before = JSON.stringify(h);
        const p = equipPreview(h, it);
        expect(JSON.stringify(h)).toBe(before);
        const real: HeroProfile = JSON.parse(before);
        equip(real, it.id);
        expect(p.item).toEqual(wornIn(real, it.slot));
        expect(gearScore(p.hero)).toBe(gearScore(real));
        expect(heroSheet(p.hero)).toEqual(heroSheet(real));
        expect(critFull(p.hero, p.item)).toBe(critFull(real, wornIn(real, it.slot)));
        n++;
        if (p.item.ilvl > it.ilvl) carried++;
      }
    }
    expect(n).toBeGreaterThan(0);
    expect(carried).toBeGreaterThan(0);
  });

  it("the chest's \"better\" line gives the numbers of the piece as it goes on", () => {
    const h = load('hero-h15-rings');
    const cur = wornIn(h, 'ring');
    // A worn ring under the Forge cap (77 here), so the piece can go on above it.
    cur.ilvl = 70;
    const drop = { ...cur, id: 'drop', ilvl: 66, forged: 0, stats: cur.stats.map((s) => ({ ...s, value: s.value * 1.5 })) };
    h.inventory.push(drop);
    expect(gearUpgrades(h, [drop]).map((u) => u.item.id)).toEqual(['drop']);
    const on = equipPreview(h, drop).item.ilvl;
    expect(on).toBeGreaterThan(cur.ilvl);
    expect(chestPick({ items: [drop] } as unknown as RunRewards, h).up).toBe('Better than your worn ring: +238 health, +24.1% firepower');
  });
});
