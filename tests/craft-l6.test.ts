// Batch L step L6 (docs/design/loot-chase.md 2g, roadmap row L6): Delver's Craft, a five-rank town track for the chest.
import { describe, expect, it } from 'vitest';
import { CHEST_KINDS, chestPieces } from '../sim/content/chests';
import { CRAFT, CRAFT_RANKS, buyCraft, craftRank, hasCraft, nextCraft } from '../sim/content/craft';
import { applyRun, newHero, peekChest, PITY_LIMIT, rollChest, rollLoot, type HeroProfile } from '../sim/hero';
import { Rng } from '../sim/rng';
import type { RunSummary } from '../sim/world';

const win = (tier: number, more: Partial<RunSummary> = {}): RunSummary =>
  ({ victory: true, tier, time: 300, kills: 200, level: 10, damageDealt: 50000, talents: {}, fightsCleared: 5, dungeon: 'kiln', ...more });
const ranked = (n: number, more: Partial<HeroProfile> = {}): HeroProfile => ({ ...newHero(), level: 12, craft: n, ...more });
const at = (k: string) => CHEST_KINDS.indexOf(k as (typeof CHEST_KINDS)[number]);

describe('buying ranks', () => {
  it('goes in order, costs embers, stops at five', () => {
    const h = newHero();
    expect(buyCraft(h)).toBeUndefined();
    h.embers = CRAFT_RANKS.reduce((a, r) => a + r.cost, 0) + 5;
    for (const r of CRAFT_RANKS) {
      expect(nextCraft(h)).toBe(r);
      expect(hasCraft(h, r.id)).toBe(false);
      expect(buyCraft(h)).toBe(r);
      expect(hasCraft(h, r.id)).toBe(true);
    }
    expect(craftRank(h)).toBe(5);
    expect(h.embers).toBe(5);
    expect(buyCraft(h)).toBeUndefined();
  });

  it('each rank costs more than the last', () => {
    for (let i = 1; i < CRAFT_RANKS.length; i++) expect(CRAFT_RANKS[i].cost).toBeGreaterThan(CRAFT_RANKS[i - 1].cost);
  });
});

describe('no rank, no change', () => {
  it('rollLoot is the same with craft 0 as with no field', () => {
    const a = newHero(); a.level = 12;
    const b = { ...a, craft: 0, hoardDry: 39 };
    for (let seed = 1; seed <= 300; seed++) expect(rollLoot(seed, win(10), b, true)).toEqual(rollLoot(seed, win(10), a, true));
  });

});

describe('Chest Luck (rank 1)', () => {
  it('moves about 1 chest in 10 from Wooden to Iron', () => {
    const count = (h: HeroProfile) => {
      const n: Record<string, number> = { wooden: 0, iron: 0, gilded: 0, hoard: 0 };
      for (let seed = 1; seed <= 20000; seed++) n[rollChest(new Rng(seed), { victory: true, tier: 1 }, false, h).kind]++;
      return n;
    };
    const base = count(ranked(0));
    const luck = count(ranked(1));
    expect((base.wooden - luck.wooden) / 20000).toBeCloseTo(CRAFT.luck, 1);
    expect((luck.iron - base.iron) / 20000).toBeCloseTo(CRAFT.luck, 1);
    expect(luck.gilded).toBe(base.gilded);
    expect(luck.hoard).toBe(base.hoard);
  });
});

describe('Door Peek (rank 2)', () => {
  it('is nothing without the rank', () => {
    expect(peekChest(5, win(9), ranked(1))).toBeUndefined();
  });

  it('a win opens the peeked chest or a better one, never a worse one', () => {
    let same = 0;
    for (let seed = 1; seed <= 2000; seed++) {
      const h = ranked(2, { pity: seed % 40 });
      const s = win(1 + (seed % 15), { forkHard: seed % 3 === 0, keyLevel: seed % 7 === 0 ? 12 : undefined });
      const peek = peekChest(seed, s, h)!;
      const got = rollLoot(seed, s, h, true).chest!.kind;
      expect(at(got)).toBeGreaterThanOrEqual(at(peek));
      // Only the Epic pity ("Long wait") can raise it after the peek.
      if (h.pity + 1 < PITY_LIMIT) { expect(got).toBe(peek); same++; }
    }
    expect(same).toBeGreaterThan(1000);
  });
});

describe('Gap Finder (rank 3)', () => {
  it('aims the first piece at a beaten slot more often', () => {
    // A hero wearing Rare everywhere but empty in no slot: an Iron chest's Epic beats every slot, a Rare beats none, so
    // count how often a Rare-or-Uncommon first piece lands in... simpler: count first pieces that beat the worn rarity.
    const wearing = (n: number): HeroProfile => {
      const h = ranked(n);
      const slots = ['weapon', 'head', 'chest', 'hands', 'ring', 'trinket'] as const;
      slots.forEach((sl, i) => {
        const rarity = i < 3 ? 'legendary' : 'uncommon';
        h.inventory.push({ id: `w${i}`, slot: sl, rarity, ilvl: 30, stats: [] } as unknown as HeroProfile['inventory'][number]);
        h.equipped[sl] = `w${i}`;
      });
      h.nextItemId = 100;
      return h;
    };
    const hits = (h: HeroProfile) => {
      let n = 0;
      for (let seed = 1; seed <= 3000; seed++) {
        const first = rollLoot(seed, win(10, { dungeon: undefined }), h, true).items[0];
        const worn = h.inventory.find((i) => i.id === h.equipped[first.slot]);
        if (worn && worn.rarity === 'uncommon' && first.rarity !== 'uncommon') n++;
      }
      return n;
    };
    expect(hits(wearing(3))).toBeGreaterThan(hits(wearing(2)) * 1.1);
  });
});

describe('Hoard Promise (rank 4)', () => {
  it('opens a Hoard on the 40th won delve in a row without one', () => {
    for (let seed = 1; seed <= 200; seed++) {
      expect(rollLoot(seed, win(8), ranked(4, { hoardDry: CRAFT.promise - 1 }), true).chest!.kind).toBe('hoard');
      expect(rollLoot(seed, win(8), ranked(3, { hoardDry: CRAFT.promise - 1 }), true).chest!.kind)
        .toBe(rollLoot(seed, win(8), ranked(3), true).chest!.kind);
    }
    expect(rollLoot(3, win(8), ranked(4, { hoardDry: CRAFT.promise - 1 }), true).chest!.bumped).toContain('Hoard Promise');
  });

  it('applyRun counts won delves since the last Hoard', () => {
    const h = ranked(0);
    let hoards = 0;
    let dry = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const r = applyRun(h, seed, win(8), true);
      if (r.chest?.kind === 'hoard') { hoards++; dry = 0; } else dry++;
      expect(h.hoardDry).toBe(dry);
    }
    expect(hoards).toBeLessThan(60);
  });
});

describe('Twin Find (rank 5)', () => {
  it('gives about 1 Iron chest in 4 a second piece from tier 6, and changes nothing else', () => {
    let iron = 0, twins = 0;
    for (let seed = 1; seed <= 4000; seed++) {
      const a = rollLoot(seed, win(10), ranked(4), true);
      const b = rollLoot(seed, win(10), ranked(5), true);
      expect(b.chest!.kind).toBe(a.chest!.kind);
      expect(b.items.slice(0, a.items.length)).toEqual(a.items);
      if (a.chest!.kind !== 'iron') { expect(b.items.length).toBe(a.items.length); continue; }
      iron++;
      expect(a.items.length).toBe(chestPieces('iron', 10));
      if (b.items.length === 2) twins++;
    }
    expect(twins / iron).toBeCloseTo(CRAFT.twin, 1);
  });
});
