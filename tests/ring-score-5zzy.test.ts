import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { effectScore, equipBest, losesEffect, lootUpgrades, salvageAllPlan, wearVerdict, type HeroProfile } from '../sim/hero';
import { effectsLost } from '../sim/content/words5n';
import type { Item, RingFxId } from '../sim/content/items';

// Batch 16 step 5zzy (5zzw panel, 22 Dec 2026): Equip best weighs what a ring's effect does for this hero.
// The save is the veteran's (hour 15, crits every hit): worn gear plus the ring Equip best used to swap in.
const save = (): HeroProfile => JSON.parse(readFileSync('tools/heroes/hero-h15-rings.json', 'utf8'));
const ring = (h: HeroProfile, id: string) => h.inventory.find((i) => i.id === id)!;
const withFx = (h: HeroProfile, fx: RingFxId, rarity: Item['rarity'] = 'mythic'): Item => ({ ...ring(h, 'i1431'), ringFx: fx, rarity });

describe('batch 16 step 5zzy', () => {
  it("Equip best keeps Hot Rim on the veteran's save, and the plan and Salvage all agree", () => {
    const h = save();
    expect(ring(h, 'i1431').ringFx).toBe('hotRim');
    expect(lootUpgrades(h, h.inventory)).toEqual([]);
    expect(equipBest(h).items).toEqual([]);
    expect(h.equipped.ring).toBe('i1431');
    // The other ring is an effect ring of Epic rarity or better: kept in the bags, never broken down.
    expect(salvageAllPlan(h).items).toEqual([]);
  });

  it('Hot Rim follows crit chance: most for a hero who always crits, little for one who seldom does', () => {
    const h = save();
    const always = effectScore(h, withFx(h, 'hotRim'));
    for (const fx of ['firstScore', 'thickGlaze', 'secondFiring'] as const) expect(always).toBeGreaterThan(effectScore(h, withFx(h, fx)) * 2);
    const fresh: HeroProfile = { ...h, passives: {}, inventory: [], equipped: {} };
    const plain: Item = { ...withFx(h, 'hotRim', 'epic'), stats: [{ stat: 'crit', value: 5 }] };
    // 10% crit, +0.3 on crits: 0.03 / 1.1 of the damage, as Power.
    expect(effectScore(fresh, plain)).toBeCloseTo((0.1 * 0.3 / 1.1) * 100 * 1.6, 5);
    expect(effectScore(fresh, plain)).toBeLessThan(effectScore(fresh, { ...plain, ringFx: 'thickGlaze' }) + 5);
    // Crit past 100% adds nothing to it.
    const more: Item = { ...withFx(h, 'hotRim'), stats: ring(h, 'i1431').stats.map((s) => (s.stat === 'crit' ? { ...s, value: s.value + 50 } : s)) };
    expect(effectScore(h, more)).toBeCloseTo(always, 5);
  });

  it('a higher rarity of the same effect scores more, and only a worn ring effect holds a piece back', () => {
    const h = save();
    for (const fx of ['hotRim', 'firstScore', 'thickGlaze', 'secondFiring'] as const) {
      expect(effectScore(h, withFx(h, fx))).toBeGreaterThan(effectScore(h, withFx(h, fx, 'epic')));
    }
    const other = ring(h, 'i1516');
    expect(losesEffect(h, other)).toBe(true);
    ring(h, 'i1431').ringFx = 'thickGlaze';
    expect(losesEffect(h, { ...other, ilvl: 85, stats: ring(h, 'i1431').stats.map((s) => ({ ...s, value: s.value + 5 })) })).toBe(false);
    ring(h, 'i1431').ringFx = undefined;
    expect(losesEffect(h, other)).toBe(false);
  });

  it('a clearly stronger ring is a trade for it, one Equip best leaves to you (step 5zzzzzs)', () => {
    const h = save();
    const strong: Item = { ...ring(h, 'i1516'), id: 'big', ilvl: 85, forged: 64, stats: ring(h, 'i1431').stats.map((s) => ({ ...s, value: s.value * 1.5 })) };
    h.inventory.push(strong);
    expect(lootUpgrades(h, h.inventory).map((u) => u.item.id)).toEqual(['big']);
    expect(wearVerdict(h, strong).kind).toBe('trade');
    expect(equipBest(h).items).toEqual([]);
  });

  it('the compare line names the effect you would lose, and only that', () => {
    const h = save();
    const worn = ring(h, 'i1431'), other = ring(h, 'i1516');
    expect(effectsLost(other, worn)).toEqual(['Hot Rim: Your crits hit 25% harder']);
    expect(effectsLost({ ...other, ringFx: 'hotRim' }, worn)).toEqual([]);
    expect(effectsLost(worn, { ...worn, ringFx: undefined, mythic: 'phoenixFeather', treasure: 'corkRing' })).toEqual(['Phoenix Feather']);
  });
});
