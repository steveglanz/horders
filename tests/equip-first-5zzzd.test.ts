import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { equip, repairItemIds, type HeroProfile } from '../sim/hero';
import { asWorn, canUpgrade, forgeCarry, raisedStats, upgradeItem } from '../sim/forge';
import type { Item } from '../sim/content/items';

// Batch 16 step 5zzzd: the Forge won't take embers for a level that Equip would give a spare piece for free.
const load = (f: string): HeroProfile => {
  const h: HeroProfile = JSON.parse(readFileSync(`tools/heroes/${f}.json`, 'utf8'));
  repairItemIds(h);
  h.embers = 1e6;
  return h;
};
const raised = (it: Item): Item => ({ ...it, stats: raisedStats(it), ilvl: it.ilvl + 1, forged: (it.forged ?? 0) + 1 });

describe('batch 16 step 5zzzd', () => {
  it("the veteran's spare ring: no embers taken, and Equip opens the Forge for it again", () => {
    const h = load('hero-h15-rings');
    const ring = h.inventory.find((i) => i.id === 'i1516')!;
    expect(canUpgrade(h, ring)).toMatchObject({ ok: false, equipFirst: true });
    expect(upgradeItem(h, ring.id)).toBe(false);
    expect([h.embers, ring.ilvl]).toEqual([1e6, 58]);
    equip(h, ring.id);
    expect(ring.ilvl).toBe(85);
    expect(upgradeItem(h, ring.id)).toBe(true);
    expect(ring.ilvl).toBe(86);
  });

  it('in five saves, exactly the raises that Equip would swallow are refused', () => {
    let refused = 0, allowed = 0;
    for (const f of ['hero-t4', 'hero-t6', 'hero-t8', 'hero-h10-keys', 'hero-h15-rings']) {
      const h = load(f);
      const worn = new Set(Object.values(h.equipped));
      for (const it of h.inventory) {
        const c = canUpgrade(h, it);
        const first = !c.ok && !!c.equipFirst;
        if (worn.has(it.id)) { expect(first).toBe(false); continue; }
        const wasted = asWorn(h, raised(it)).ilvl === asWorn(h, it).ilvl;
        expect(first).toBe(wasted);
        expect(first).toBe(forgeCarry(h, it) > 0);
        if (first) refused++; else allowed++;
      }
    }
    expect(refused).toBeGreaterThan(0);
    expect(allowed).toBeGreaterThan(0);
  });
});
