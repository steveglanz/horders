import { describe, expect, it } from 'vitest';
import { entryTier, tierGrowth } from '../sim/content/tiergrowth';
import { DUNGEONS } from '../sim/content/dungeon';
import { World } from '../sim/world';

describe('tier growth (CP5: halved above a place\'s entry tier)', () => {
  it('grows in full up to the entry tier, so every place opens as it was tuned', () => {
    for (const d of Object.values(DUNGEONS)) {
      const e = entryTier(d.unlockTier);
      for (let t = 1; t <= e; t++) {
        const g = tierGrowth(t, d.unlockTier);
        expect(g.hp).toBeCloseTo(1.22 ** (t - 1), 9);
        expect(g.dmg).toBeCloseTo(1.12 ** (t - 1), 9);
      }
    }
  });

  it('adds half a step (x1.11 health, x1.06 damage) on each tier above it', () => {
    expect(entryTier(1)).toBe(3);
    expect(entryTier(10)).toBe(10);
    const k15 = tierGrowth(15, 1);
    expect(k15.hp).toBeCloseTo(1.22 ** 2 * 1.11 ** 12, 9);
    expect(k15.dmg).toBeCloseTo(1.12 ** 2 * 1.06 ** 12, 9);
    const w15 = tierGrowth(15, 13);
    expect(w15.hp).toBeCloseTo(1.22 ** 12 * 1.11 ** 2, 9);
    for (let t = 4; t <= 15; t++) {
      expect(tierGrowth(t, 1).hp / tierGrowth(t - 1, 1).hp).toBeCloseTo(1.11, 9);
    }
  });

  it('World.tierDamage reads the place', () => {
    const dmg = (dungeon: 'kiln' | 'coldmarrow', tier: number) => new World({ seed: 1, dungeon, tier, omens: [], rules: [], cls: 'bulwark' }).tierDamage;
    expect(dmg('coldmarrow', 10)).toBeCloseTo(1.12 ** 9, 9);
    expect(dmg('coldmarrow', 12)).toBeCloseTo(1.12 ** 9 * 1.06 ** 2, 9);
    expect(dmg('kiln', 10)).toBeCloseTo(1.12 ** 2 * 1.06 ** 7, 9);
  });
});
