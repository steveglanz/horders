import { describe, expect, it } from 'vitest';
import { newHero, makeItem } from '../sim/hero';
import { Rng } from '../sim/rng';
import { canTemper, canUpgrade, forgeCost, maxForgeLevel, pastCaps, REFIRE, refireOpen, temperCost, temperItem, upgradeCost, upgradeItem } from '../sim/forge';

function heroWith(rarity: 'common' | 'rare' | 'epic', ilvl = 3, embers = 1000) {
  const h = newHero();
  h.level = 5;
  h.embers = embers;
  const it = makeItem(new Rng(7), 'i1', 'weapon', rarity, ilvl);
  h.inventory.push(it);
  return { h, it };
}

describe('forge', () => {
  it('upgrade raises item level, scales stats and spends embers', () => {
    const { h, it } = heroWith('rare');
    const before = it.stats.map((s) => s.value);
    const cost = upgradeCost(it);
    expect(upgradeItem(h, it.id)).toBe(true);
    expect(it.ilvl).toBe(4);
    expect(h.embers).toBe(1000 - cost);
    it.stats.forEach((s, k) => expect(s.value).toBeGreaterThan(before[k]));
    expect(h.forged).toBe(1);
  });

  it('upgrade stops at the forge cap', () => {
    const { h, it } = heroWith('epic');
    while (upgradeItem(h, it.id));
    expect(it.ilvl).toBe(maxForgeLevel(h));
    expect(canUpgrade(h, it).ok).toBe(false);
  });

  it('refuses without enough embers and changes nothing', () => {
    const { h, it } = heroWith('rare', 3, 2);
    expect(upgradeItem(h, it.id)).toBe(false);
    expect(it.ilvl).toBe(3);
    expect(h.embers).toBe(2);
  });

  it('temper rerolls one bonus stat into a new one, deterministically', () => {
    const a = heroWith('epic');
    const b = heroWith('epic');
    const r1 = temperItem(a.h, a.it.id);
    const r2 = temperItem(b.h, b.it.id);
    expect(r1).not.toBeNull();
    expect(r1).toEqual(r2);
    expect(a.it.stats).toEqual(b.it.stats);
    expect(new Set(a.it.stats.map((s) => s.stat)).size).toBe(a.it.stats.length);
    expect(a.h.embers).toBe(1000 - temperCost(a.it));
  });

  it('commons cannot be tempered', () => {
    const { h, it } = heroWith('common');
    expect(canTemper(h, it).ok).toBe(false);
    expect(temperItem(h, it.id)).toBeNull();
  });

  // Batch 7 fix step 5b: Refire, the ember sink past the caps.
  // Batch 17 step 12g: at any level (it waited for level 20 too, hours with nothing to buy). The rest still waits for it.
  it('refire opens with tier 15 beaten, at any level; past the caps still needs level 20', () => {
    const { h } = heroWith('epic');
    expect(refireOpen(h)).toBe(false);
    h.level = 20; h.maxTier = 15;
    expect(refireOpen(h)).toBe(false);
    expect(pastCaps(h)).toBe(false);
    h.level = 11; h.maxTier = 16;
    expect(refireOpen(h)).toBe(true);
    expect(pastCaps(h)).toBe(false);
    h.level = 20;
    expect(pastCaps(h)).toBe(true);
  });

  it('below level 20 a Refire goes past the cap, and the next level makes the one after it cheaper', () => {
    const { h, it } = heroWith('epic', 3, 1e6);
    h.level = 11; h.maxTier = 16;
    const cap = maxForgeLevel(h);
    while (it.ilvl < cap) expect(upgradeItem(h, it.id)).toBe(true);
    expect(canUpgrade(h, it)).toMatchObject({ ok: true, refire: true });
    expect(upgradeItem(h, it.id)).toBe(true);
    expect(it.ilvl).toBe(cap + 1);
    const dear = forgeCost(h, it);
    h.level = 12;
    expect(maxForgeLevel(h)).toBe(cap + 1);
    expect(forgeCost(h, it)).toBeLessThan(dear);
  });

  it('refire raises a piece past the forge cap, each level a quarter Upgrade dearer', () => {
    const { h, it } = heroWith('epic', 3, 1e6);
    h.level = 20; h.maxTier = 16;
    const cap = maxForgeLevel(h);
    while (it.ilvl < cap) expect(upgradeItem(h, it.id)).toBe(true);
    const c1 = canUpgrade(h, it);
    expect(c1.ok && c1.refire).toBe(true);
    expect(c1.cost).toBe(Math.ceil(upgradeCost(it) * (1 + REFIRE.step)));
    const e0 = h.embers;
    expect(upgradeItem(h, it.id)).toBe(true);
    expect(it.ilvl).toBe(cap + 1);
    expect(h.embers).toBe(e0 - c1.cost);
    expect(forgeCost(h, it)).toBe(Math.ceil(upgradeCost(it) * (1 + 2 * REFIRE.step)));
  });

  it('below the caps the forge still stops at its cap', () => {
    const { h, it } = heroWith('epic', 3, 1e6);
    h.level = 20; h.maxTier = 12;
    while (upgradeItem(h, it.id));
    expect(it.ilvl).toBe(maxForgeLevel(h));
    const c = canUpgrade(h, it);
    expect(c.ok).toBe(false);
    expect(c.refire).toBeUndefined();
  });

  it('refire needs its embers', () => {
    const { h, it } = heroWith('epic', 3, 1e6);
    h.level = 20; h.maxTier = 16;
    while (it.ilvl < maxForgeLevel(h)) upgradeItem(h, it.id);
    h.embers = forgeCost(h, it) - 1;
    const c = canUpgrade(h, it);
    expect(c.ok).toBe(false);
    expect(!c.ok && c.reason).toBe(`Refire needs ${c.cost} embers`);
  });
});
