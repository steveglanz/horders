import { describe, expect, it } from 'vitest';
import { makeItem } from '../sim/hero';
import { Rng } from '../sim/rng';
import { World } from '../sim/world';
import { DUNGEONS, type DungeonId } from '../sim/content/dungeon';
import type { ClassId } from '../sim/content/emberwright';
import { MYTHIC_IDS } from '../sim/content/collections';
import { GROUP_HOARD, ITEM_LINES, Item, MYTHICS, MythicId, mythicPool, PLACE_ITEMS, RARITY_PREFIX, SLOTS, TREASURES, TREASURE_IDS, treasurePool, treasureValue, ruleId } from '../sim/content/items';
import { harderOff } from './harderoff';

harderOff();

// Batch 7 step 1 (docs/design/later-places-items.md): the Ashvents, Pressworks, Crucible, Smeltery and Flue get written
// gear and two Treasures each, and the Hammerdeep and the Strongroom one more each: 43 Treasures.
const CLASSES: ClassId[] = ['emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder'];
const LATER = ['ashvents', 'pressworks', 'crucible', 'smeltery', 'flue'] as const;
const COURT: MythicId[] = ['ventWard', 'pressTurn', 'ladleCool', 'frontGuard', 'decreeRelief', 'anvilBrace', 'crawExit'];
const banned = /\b(ancient|eldritch|arcane|void|titan|shadow|doom|abyss|celestial|infernal|primal|mystic|essence|realm|cursed|soul|blood|eternal|ember|cinder|ash|smolder)|heart\b|breaker\b|bane\b|born\b|forged\b|sworn\b/i;

describe('later places items and Treasures (batch 7 step 1)', () => {
  it('every place has written gear and at least 2 Treasures; 43 in all', () => {
    for (const d of Object.keys(DUNGEONS) as DungeonId[]) {
      expect(PLACE_ITEMS[d], d).toBeDefined();
      expect(TREASURE_IDS.filter((t) => TREASURES[t].place === d).length, d).toBeGreaterThanOrEqual(2);
    }
    expect(TREASURE_IDS).toHaveLength(43);
  });

  it('the five later places: 4 names per slot and per class weapon, voice rules, no name used twice anywhere', () => {
    const all = Object.values(PLACE_ITEMS).flatMap((o) => [...Object.values(o!.plain).flat(), ...Object.values(o!.weapon).flat()]);
    const treasureNames = TREASURE_IDS.map((t) => TREASURES[t].name);
    expect(new Set([...all, ...treasureNames]).size).toBe(all.length + treasureNames.length);
    for (const p of LATER) {
      const n = PLACE_ITEMS[p]!;
      for (const s of SLOTS) if (s !== 'weapon') expect(n.plain[s]).toHaveLength(4);
      for (const c of CLASSES) expect(n.weapon[c]).toHaveLength(4);
      expect(n.court).toBeUndefined();
      const mine = [...Object.values(n.plain).flat(), ...Object.values(n.weapon).flat(), ...treasurePool(p).map((t) => t.name)];
      for (const name of mine) expect(name).not.toMatch(banned);
      const it = makeItem(new Rng(4), 'i1', 'head', 'common', 5, 'bulwark', p);
      expect(n.plain.head).toContain(it.name);
      expect(RARITY_PREFIX.common).not.toContain(it.name.split(' ')[0]);
    }
  });

  it('each new Treasure has a line of 12 words or fewer, every class can find it, and no slot is used twice in a place', () => {
    const fresh = TREASURE_IDS.slice(31);
    expect(fresh).toHaveLength(12);
    for (const id of fresh) {
      const t = TREASURES[id];
      expect(ITEM_LINES[t.name], t.name).toBeTruthy();
      expect(ITEM_LINES[t.name].split(/\s+/).length).toBeLessThanOrEqual(12);
      expect(t.cls).toBeUndefined();
      expect(t.slot).not.toBe('weapon');
    }
    for (const p of GROUP_HOARD) {
      const slots = treasurePool(p).map((t) => t.slot);
      expect(new Set(slots).size, p).toBe(slots.length);
      for (const cls of CLASSES) expect(treasurePool(p, cls)).toHaveLength(2);
    }
  });

  it('the seven new rules: one Treasure each, never in the Mythic roll or the old Mythic book', () => {
    for (const m of COURT) {
      expect(MYTHICS[m].court).toBe(true);
      expect(TREASURE_IDS.filter((t) => ruleId(TREASURES[t].rule) === m)).toHaveLength(1);
      expect(MYTHIC_IDS).not.toContain(m);
      for (const cls of CLASSES) expect(mythicPool(cls)).not.toContain(m);
      // Ranks rise: about x1.25 and x1.5.
      const [a, b, c] = [1, 2, 3].map((r) => treasureValue(m, r));
      expect(b).toBeGreaterThan(a);
      expect(c).toBeGreaterThan(b);
    }
    // Every set has its Treasure now.
    for (const s of ['ventwalker', 'relay', 'kinbound', 'platewalker', 'handover']) expect(treasureValue(s, 3)).toBe(1.25);
  });

  const worn = (id: keyof typeof TREASURES, rank = 1): Item => {
    const t = TREASURES[id];
    return { id: 'i2', slot: t.slot, rarity: 'epic', ilvl: 10, name: t.name, stats: [], ...t.rule, treasure: id, rank };
  };
  type Priv = { relaySoak(took: number[]): void; releaseSwallowed(d: boolean): void; swallowed: number };

  it("the Vent-Keeper's Ring shields its wearer when a gold circle is filled", () => {
    for (const rank of [1, 3]) {
      const w = new World({ seed: 3, dungeon: 'ashvents', omens: [], gear: [worn('ventKeepersRing', rank)], party: [{ cls: 'lumen' }] });
      w.player.ward = 0;
      w.hero(1).player.ward = 0;
      (w as unknown as Priv).relaySoak([0, 1]);
      expect(w.player.ward).toBeCloseTo(w.player.maxHp * treasureValue('ventWard', rank), 5);
      expect(w.hero(1).player.ward).toBe(0);
    }
  });

  it("Uncle Glut's Swallowed Ring heals its wearer when the Craw spits them out, not when they are digested", () => {
    const run = (digested: boolean) => {
      const w = new World({ seed: 3, dungeon: 'hoard', omens: [], gear: [worn('glutsSwallowedRing')], party: [{ cls: 'lumen' }, { cls: 'bulwark' }, { cls: 'duskblade' }] });
      w.player.hp = 10;
      (w as unknown as Priv).swallowed = 0;
      (w as unknown as Priv).releaseSwallowed(digested);
      return w.player.hp;
    };
    const w0 = new World({ seed: 3, dungeon: 'hoard', omens: [], gear: [worn('glutsSwallowedRing')], party: [{ cls: 'lumen' }, { cls: 'bulwark' }, { cls: 'duskblade' }] });
    expect(run(false)).toBeCloseTo(10 + w0.player.maxHp * 0.2, 3);
    expect(run(true)).toBe(0);
  });
});
