// Batch L step L5 (docs/design/loot-chase.md 2c, roadmap row L5): the best-in-slot line, checked against the drop tables.
import { describe, expect, it } from 'vitest';
import { CHESTS, CHEST_KINDS } from '../sim/content/chests';
import { AMULET, LOOT, RARITIES, SLOTS, TREASURES, rarityOdds, type Item } from '../sim/content/items';
import { keyIlvl, keyTier } from '../sim/content/keys';
import { MAX_TIER } from '../sim/content/scaling';
import { keyLevelOf, newHero, rollLoot, type HeroProfile } from '../sim/hero';
import { BIS_RARITY, bestInSlot, bisGaps, bisIlvl, bisMet, ilvlAt, topTier } from '../sim/bis';
import { DUNGEONS } from '../sim/content/dungeon';
import type { RunSummary } from '../sim/world';

const win = (tier: number, more: Partial<RunSummary> = {}): RunSummary =>
  ({ victory: true, tier, time: 300, kills: 200, level: 10, damageDealt: 50000, talents: {}, fightsCleared: 5, dungeon: 'kiln', ...more });

const hero = (level: number, maxTier: number, more: Partial<HeroProfile> = {}): HeroProfile => {
  const h = newHero();
  h.level = level;
  h.maxTier = maxTier;
  h.cls = 'emberwright';
  return Object.assign(h, more);
};

const wear = (h: HeroProfile, it: Item) => { h.inventory.push(it); h.equipped[it.slot] = it.id; };

describe('best rarity is the top of the drop tables', () => {
  it('Mythic is the highest rarity, and only a Hoard chest rolls it', () => {
    expect(BIS_RARITY).toBe(RARITIES[RARITIES.length - 1]);
    for (const k of CHEST_KINDS) expect(!!CHESTS[k].rarity.mythic).toBe(k === 'hoard');
  });

  it('a boss rolls Mythic only from LOOT.mythicFromTier, the line says so only from there', () => {
    expect(rarityOdds('boss', LOOT.mythicFromTier - 1)[5]).toBe(0);
    expect(rarityOdds('boss', LOOT.mythicFromTier)[5]).toBeGreaterThan(0);
    expect(bestInSlot(hero(5, LOOT.mythicFromTier - 1), 'head').where).not.toContain('boss');
    expect(bestInSlot(hero(5, LOOT.mythicFromTier), 'head').where).toContain('boss');
    // A Mythic ring is a Hoard's own ring only: never a boss.
    expect(bestInSlot(hero(20, 16), 'ring').where).not.toContain('boss');
  });
});

describe('best item level is what a won chest at the top tier rolls', () => {
  for (const [level, maxTier] of [[4, 3], [12, 9], [20, 16]] as const) {
    it(`level ${level}, max tier ${maxTier}: chest pieces roll the best line's iLvl give or take 1, and reach it`, () => {
      const h = hero(level, maxTier);
      const { ilvl } = bisIlvl(h, 'kiln');
      const tier = topTier(h);
      expect(tier).toBe(Math.min(MAX_TIER, maxTier));
      const seen = new Set<number>();
      let mythic = 0;
      for (let seed = 1; seed <= 4000; seed++) {
        for (const it of rollLoot(seed, win(tier), h, false).items) {
          seen.add(it.ilvl - ilvl);
          if (it.rarity === 'mythic') mythic++;
        }
      }
      expect([...seen].sort()).toEqual([-1, 0, 1]);
      expect(mythic).toBeGreaterThan(0);
    });
  }

  it('a lower tier never beats it', () => {
    const h = hero(12, 9);
    const { ilvl } = bisIlvl(h);
    for (let seed = 1; seed <= 500; seed++) for (const it of rollLoot(seed, win(5), h, false).items) expect(it.ilvl).toBeLessThanOrEqual(ilvl + 1);
  });

  it('a won Key at the Key the hero plays next is used when it drops higher, in the place that drops highest', () => {
    // keyLevelOf: a place's own Key, or the best Key won anywhere less KEYS.floorGap.
    const h = hero(20, 16, { keyBest: { kiln: 24 }, keys: { kiln: 25 } });
    const b = bisIlvl(h, 'foundry');
    expect(b.place).toBe('kiln');
    expect(b.key).toBe(keyLevelOf(h, 'kiln'));
    expect(b.ilvl).toBe(20 + 2 + (keyTier(16) - 1) + keyIlvl(keyLevelOf(h, 'kiln')));
    expect(ilvlAt(h, 'foundry').ilvl).toBeLessThan(b.ilvl);
    const seen = new Set<number>();
    for (let seed = 1; seed <= 2000; seed++) for (const it of rollLoot(seed, win(keyTier(16), { keyLevel: b.key }), h, false).items) seen.add(it.ilvl - b.ilvl);
    expect([...seen].sort()).toEqual([-1, 0, 1]);
    expect(bestInSlot(h, 'hands', 'foundry').where).toContain('The Kiln Depths, Key +25');
    // A party place has no Keys: never named past the caps when a Key drops higher.
    for (const slot of SLOTS) expect(DUNGEONS[bestInSlot(h, slot, 'hammerdeep').place].style).toBe('solo');
    // Keys not open yet: Keys are left out.
    expect(bisIlvl(hero(8, 5, { keyBest: { kiln: 24 }, keys: { kiln: 25 } })).key).toBeUndefined();
  });
});

describe('which piece, and where', () => {
  it('names the slot\'s Treasure in the picked place, for the hero\'s class', () => {
    const h = hero(10, 4);
    expect(bestInSlot(h, 'hands', 'kiln').treasure?.id).toBe('kilnMothersMitts');
    expect(bestInSlot(h, 'weapon', 'kiln').treasure?.id).toBe('stokersLastTongs');
    expect(bestInSlot(h, 'hands', 'kiln').where).toBe('Hoard chests in The Kiln Depths, tier 4, or very rarely a boss');
    // The Urn Warden's Lid is a Bulwark's.
    expect(bestInSlot(h, 'head', 'kiln').treasure?.cls ?? 'emberwright').toBe('emberwright');
    h.cls = 'bulwark';
    expect(bestInSlot(h, 'head', 'kiln').treasure?.id).toBe('urnWardensLid');
  });

  it('every named Treasure is one the hero can find: its slot, its class, an open place', () => {
    for (const cls of ['emberwright', 'bulwark', 'lumen', 'duskblade', 'slagbinder'] as const) {
      const h = hero(20, 16);
      h.cls = cls;
      for (const slot of SLOTS) {
        const t = bestInSlot(h, slot, 'kiln').treasure;
        if (!t) continue;
        expect(t.slot).toBe(slot);
        expect(!t.cls || t.cls === cls).toBe(true);
        expect(TREASURES[t.id]).toBe(t);
      }
    }
  });

  it('a ring names no Treasure (half a Hoard\'s rings are effect rings) and asks for a strong one', () => {
    const b = bestInSlot(hero(20, 16), 'ring', 'kiln');
    expect(b.treasure).toBeUndefined();
    expect(b.needs).toContain('1.6x');
  });

  it('an amulet asks for a Mythic skill buff', () => {
    expect(bestInSlot(hero(20, 16), 'trinket').needs).toContain(`${AMULET.pct.mythic![0]}-${AMULET.pct.mythic![1]}%`);
  });
});

describe('marked when worn', () => {
  const piece = (slot: Item['slot'], more: Partial<Item> = {}): Item =>
    ({ id: `w-${slot}`, slot, rarity: 'mythic', ilvl: 40, name: 'x', stats: [{ stat: 'power', value: 1 }], ...more });

  it('a Mythic at the iLvl or above is best; a Forge-raised one too', () => {
    expect(bisMet(piece('head'), 40)).toBe(true);
    expect(bisMet(piece('head', { ilvl: 45 }), 40)).toBe(true);
    expect(bisMet(piece('head', { ilvl: 39 }), 40)).toBe(false);
    expect(bisMet(piece('head', { rarity: 'legendary' }), 40)).toBe(false);
    expect(bisMet(undefined, 1)).toBe(false);
  });

  it('a Treasure needs top rank, a plain ring must be strong, an amulet needs its buff', () => {
    expect(bisMet(piece('hands', { treasure: 'kilnMothersMitts', rank: 2 }), 40)).toBe(false);
    expect(bisMet(piece('hands', { treasure: 'kilnMothersMitts', rank: 3 }), 40)).toBe(true);
    expect(bisMet(piece('ring'), 40)).toBe(false);
    expect(bisMet(piece('ring', { strong: true }), 40)).toBe(true);
    expect(bisMet(piece('trinket'), 40)).toBe(false);
    expect(bisMet(piece('trinket', { amulet: { slot: 0, kind: 'cd', pct: 13 } }), 40)).toBe(true);
  });

  it('bestInSlot reads the worn piece and says what is missing', () => {
    const h = hero(10, 4);
    const { ilvl } = bisIlvl(h);
    expect(bisGaps(bestInSlot(h, 'head'))).toEqual(['a piece']);
    wear(h, piece('head', { ilvl: ilvl - 2, rarity: 'epic' }));
    const b = bestInSlot(h, 'head');
    expect(b.met).toBe(false);
    expect(bisGaps(b)).toEqual(['Mythic', `iLvl ${ilvl}`]);
    h.inventory[0].rarity = 'mythic';
    h.inventory[0].ilvl = ilvl;
    expect(bestInSlot(h, 'head').met).toBe(true);
    expect(bisGaps(bestInSlot(h, 'head'))).toEqual([]);
  });
});
