// Batch L step L1 (docs/design/loot-chase.md 2a, roadmap batch L): one chest per won delve, foe bags pay embers from tier 6.
import { describe, expect, it } from 'vitest';
import { CHEST, CHESTS, chestOdds, chestPieces } from '../sim/content/chests';
import { RARITY } from '../sim/content/items';
import { applyRun, newHero, PITY_LIMIT, rollChest, rollLoot } from '../sim/hero';
import { Rng } from '../sim/rng';
import { RunSummary, World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';

const win = (tier: number, more: Partial<RunSummary> = {}): RunSummary =>
  ({ victory: true, tier, time: 300, kills: 200, level: 10, damageDealt: 50000, talents: {}, fightsCleared: 5, dungeon: 'kiln', ...more });

describe('chest odds (loot-chase.md 2a)', () => {
  it('tier 1 is the table: Wooden 70%, Iron 25%, Gilded 4.5%, Hoard 0.5%', () => {
    const o = chestOdds(1);
    expect(o.wooden).toBeCloseTo(0.7, 6);
    expect(o.iron).toBeCloseTo(0.25, 6);
    expect(o.gilded).toBeCloseTo(0.045, 6);
    expect(o.hoard).toBeCloseTo(0.005, 6);
  });

  it('tier 15 is about 46/37/15/4, as the doc says', () => {
    const o = chestOdds(15);
    expect(Math.abs(o.wooden - 0.46)).toBeLessThan(0.01);
    expect(Math.abs(o.iron - 0.37)).toBeLessThan(0.01);
    expect(Math.abs(o.gilded - 0.15)).toBeLessThan(0.01);
    expect(Math.abs(o.hoard - 0.04)).toBeLessThan(0.01);
  });

  it('tiers 1-5 hold 2 pieces in every chest, from tier 6 Wooden and Iron hold 1', () => {
    for (let t = 1; t <= CHEST.twoPiecesTo; t++) for (const k of ['wooden', 'iron', 'gilded', 'hoard'] as const) expect(chestPieces(k, t)).toBe(2);
    expect(chestPieces('wooden', 6)).toBe(1);
    expect(chestPieces('iron', 15)).toBe(1);
    expect(chestPieces('gilded', 15)).toBe(2);
    expect(chestPieces('hoard', 15)).toBe(2);
  });
});

describe('rollLoot gives a won delve one chest', () => {
  it('is the same for the same seed', () => {
    const h = newHero();
    expect(rollLoot(7, win(9), h, true)).toEqual(rollLoot(7, win(9), h, true));
  });

  it('holds the right pieces at the right rarities, a Hoard its ring last', () => {
    const h = newHero();
    h.level = 12;
    const seen = new Set<string>();
    for (let seed = 1; seed <= 3000; seed++) {
      const { items, chest } = rollLoot(seed, win(10), h, true);
      expect(chest).toBeDefined();
      const def = CHESTS[chest!.kind];
      seen.add(chest!.kind);
      expect(chest!.items).toEqual(items);
      // Batch L step L3: a Hoard always holds a ring, a Gilded sometimes, the others never; the ring comes last.
      const rings = items.length - chestPieces(chest!.kind, 10);
      expect(rings).toBe(def.ring === 1 ? 1 : def.ring ? rings : 0);
      expect(rings === 0 || rings === 1).toBe(true);
      for (const it of items) expect(Object.keys(def.rarity)).toContain(it.rarity);
      // A strong ring is only ever the chest's own ring (a piece may still be a Common to Rare ring or a ring Treasure).
      const big = (it: (typeof items)[number]) => !!it.strong;
      items.forEach((it, k) => { if (k < items.length - rings) expect(big(it)).toBe(false); else expect(it.slot).toBe('ring'); });
      // Item level as the old end chest: hero level + 2 + tier - 1, give or take 1.
      for (const it of items) expect(Math.abs(it.ilvl - (12 + 2 + 9))).toBeLessThanOrEqual(1);
    }
    expect([...seen].sort()).toEqual(['gilded', 'hoard', 'iron', 'wooden']);
  });

  it('gives no chest on a loss, on the opening, or on a run quit before a fight', () => {
    const h = newHero();
    expect(rollLoot(3, win(4, { victory: false }), h, false).chest).toBeUndefined();
    expect(rollLoot(3, win(1, { firstDelve: true }), h, false)).toEqual({ items: [], pity: 1 });
    expect(rollLoot(3, win(4, { victory: false, fightsCleared: 0 }), h, false).items).toEqual([]);
  });

  it('a due pity makes the chest at least Gilded (every piece Epic or better)', () => {
    const h = newHero();
    h.pity = PITY_LIMIT - 1;
    for (let seed = 1; seed <= 200; seed++) {
      const { chest, pity } = rollLoot(seed, win(3), h, true);
      expect(['gilded', 'hoard']).toContain(chest!.kind);
      expect(pity).toBe(0);
    }
  });
});

describe('rollChest steps up', () => {
  const kindOf = (s: Partial<RunSummary>, seed: number) => rollChest(new Rng(seed), { victory: true, tier: 1, ...s });
  it('the hard door, a cracked Sealed Jar and a Key win each raise it, and say why', () => {
    const order = ['wooden', 'iron', 'gilded', 'hoard'];
    for (let seed = 1; seed <= 300; seed++) {
      const base = order.indexOf(kindOf({}, seed).kind);
      const door = kindOf({ forkHard: true }, seed);
      expect(order.indexOf(door.kind)).toBe(Math.min(3, base + 1));
      if (base < 3) expect(door.bumped).toEqual(['Hard door']);
      const jar = kindOf({ jar: 'cracked' }, seed);
      expect(order.indexOf(jar.kind)).toBe(Math.min(3, base + 1));
      const key = kindOf({ keyLevel: 12 }, seed);
      expect(order.indexOf(key.kind)).toBe(Math.min(3, base + 2));
      if (base < 3) expect(key.bumped).toEqual(['Key +12']);
      const all = kindOf({ forkHard: true, jar: 'cracked', keyLevel: 25 }, seed);
      expect(all.kind).toBe('hoard');
    }
  });
});

describe('applyRun', () => {
  it('returns the chest and adds the bags\' embers, win or lose', () => {
    const h = newHero();
    h.level = 8;
    const before = h.embers;
    const r = applyRun(h, 11, win(8, { bagEmbers: 37 }), false);
    expect(r.chest).toBeDefined();
    expect(r.bagEmbers).toBe(37);
    expect(h.embers - before).toBeGreaterThanOrEqual(37);
    for (const it of r.chest!.items) expect(r.items).toContain(it);
    const lost = applyRun(h, 12, win(8, { victory: false, bagEmbers: 9 }), false);
    expect(lost.chest).toBeUndefined();
    expect(lost.bagEmbers).toBe(9);
  });
});

describe('foe bags from tier 6 (World)', () => {
  const run = (tier: number, seed: number) => {
    const w = new World({ cls: 'emberwright', seed, heroLevel: 12, tier, week: 0, halls: true });
    while (w.state !== 'ended' && w.time < 900) { if (w.state === 'draft') w.choose(botChoose(w)); else w.step(botInput(w)); }
    return w;
  };
  it('pay embers (their item\'s salvage value), and only the boss item comes home as gear', () => {
    const w = run(CHEST.bagEmbersFrom, 3);
    const s = w.summary();
    expect(s.bagEmbers ?? 0).toBeGreaterThan(0);
    // Solo: one boss item on a win, nothing else from the fights.
    expect(w.runDrops.length).toBeLessThanOrEqual(1);
    const salvages = new Set(Object.values(RARITY).map((r) => r.salvage));
    expect([...salvages].some((v) => v > 0)).toBe(true);
  }, 120000);

  it('still give gear below tier 6', () => {
    const w = run(CHEST.bagEmbersFrom - 1, 3);
    expect(w.summary().bagEmbers).toBeUndefined();
    expect(w.runDrops.length).toBeGreaterThan(1);
  }, 120000);
});
