import { describe, expect, it } from 'vitest';
import { Rng } from '../sim/rng';
import { World } from '../sim/world';
import { loadoutFrom, makeItem, rollDrop } from '../sim/hero';
import type { ClassId } from '../sim/content/emberwright';
import { GROUP_HOARD, ITEM_LINES, Item, PLACE_ITEMS, RARITY_PREFIX, SLOTS, TREASURES, TREASURE_IDS, hoardPool, treasurePool, treasureValue } from '../sim/content/items';
import { SET_TUNING } from '../sim/content/sets';
import { harderOff } from './harderoff';

harderOff();

// CP6 Treasures step 4 (docs/design/group-items.md): the Hammerdeep's and the Strongroom's written gear and set Treasures,
// and half their Epic-or-better drops come from the solo places' Treasures.
const CLASSES: ClassId[] = ['emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder'];
const GROUP = ['hammerdeep', 'hoard'] as const;

describe('group places items and Treasures (CP6 Treasures step 4)', () => {
  it('both group places have written plain gear: 4 names per slot and 4 weapons per class', () => {
    for (const p of GROUP) {
      const n = PLACE_ITEMS[p]!;
      for (const s of SLOTS) if (s !== 'weapon') expect(n.plain[s]).toHaveLength(4);
      for (const c of CLASSES) expect(n.weapon[c]).toHaveLength(4);
      expect(n.court).toBeUndefined();
      // The voice guide (as the other places' tests): no banned words or fire prefixes, and no name used twice anywhere.
      const banned = /\b(ancient|eldritch|arcane|void|titan|shadow|doom|abyss|celestial|infernal|primal|mystic|essence|realm|cursed|soul|blood|eternal|ember|cinder|ash|smolder)|heart\b|breaker\b|bane\b|born\b|forged\b|sworn\b/i;
      const mine = [...Object.values(n.plain).flat(), ...Object.values(n.weapon).flat(), ...TREASURE_IDS.filter((t) => TREASURES[t].place === p).map((t) => TREASURES[t].name)];
      for (const name of mine) expect(name).not.toMatch(banned);
      const others = Object.entries(PLACE_ITEMS).filter(([q]) => q !== p).flatMap(([, o]) => [...Object.values(o!.plain).flat(), ...Object.values(o!.weapon).flat()]);
      const all = [...mine, ...others];
      expect(new Set(all).size).toBe(all.length);
      const it = makeItem(new Rng(4), 'i1', 'head', 'common', 5, 'bulwark', p);
      expect(n.plain.head).toContain(it.name);
      expect(RARITY_PREFIX.common).not.toContain(it.name.split(' ')[0]);
    }
  });

  it('the Treasures are built; each group place has its set Treasure with a line', () => {
    expect(TREASURE_IDS).toHaveLength(43);
    expect(TREASURES.ironUnclesMail).toMatchObject({ place: 'hammerdeep', slot: 'chest', rule: { set: 'deepguard' } });
    expect(TREASURES.glutsToothpick).toMatchObject({ place: 'hoard', slot: 'trinket', rule: { set: 'crawsplitter' } });
    for (const id of ['ironUnclesMail', 'glutsToothpick'] as const) {
      expect(ITEM_LINES[TREASURES[id].name]).toBeTruthy();
      expect(TREASURES[id].cls).toBeUndefined();
    }
    // Batch 7 step 1: every group place and raid holds the Hoard the same way.
    for (const p of GROUP) expect(GROUP_HOARD).toContain(p);
    expect(GROUP_HOARD).toHaveLength(7);
    // Rank 1 is today's set bonus (no multiplier); rank 3 raises both numbers by x1.25.
    expect(treasureValue('deepguard', 1)).toBe(1);
    expect(treasureValue('crawsplitter', 3)).toBe(1.25);
  });

  it('half the Epic-or-better drops are the place\'s own, half any solo Treasure the class can find; the stream is unchanged', () => {
    for (const p of GROUP) {
      for (const cls of CLASSES) {
        const own = treasurePool(p, cls).map((t) => t.id);
        const hoard = hoardPool(cls).map((t) => t.id);
        expect(own).toHaveLength(2); // its set Treasure and, since batch 7, one more
        expect(hoard.length).toBeGreaterThanOrEqual(13);
        const seen = new Set<string>();
        for (let k = 0; k < 80; k++) {
          const a = new Rng(k + 3);
          const b = new Rng(k + 3);
          const it = rollDrop(a, `i${k}`, 12, 1, 'epic', cls, 5, 'boss', p);
          const plain = rollDrop(b, `i${k}`, 12, 1, 'epic', cls, 5, 'boss');
          expect(a.next()).toBe(b.next());
          expect(it.rarity).toBe(plain.rarity);
          const t = TREASURES[it.treasure!];
          expect(t).toBeDefined();
          expect(!t.cls || t.cls === cls).toBe(true);
          expect(it.slot).toBe(t.slot);
          expect(k % 2 === 0 ? own : hoard).toContain(t.id);
          seen.add(t.id);
        }
        // Over 80 drops the hoard side reaches most of the class's solo Treasures.
        expect(seen.size).toBeGreaterThanOrEqual(10);
      }
    }
  });

  it('a set Treasure in a group place replaces the boss\'s set pieces', () => {
    const w = new World({ seed: 3, dungeon: 'hammerdeep', omens: [], party: [{ cls: 'lumen' }] });
    const withSet = (w as unknown as { withSet(it: Item): Item }).withSet.bind(w);
    const it: Item = { id: 'i9', slot: 'chest', rarity: 'rare', ilvl: 10, name: 'Hoop-Iron Vest', stats: [] };
    for (let n = 0; n < 20; n++) expect(withSet({ ...it, id: `i${n}` }).set).toBeUndefined();
  });

  it('a rank-3 Iron Uncle\'s Mail raises the cut and the guard by x1.25', () => {
    const mail = (rank: number): Item => ({ id: 'i2', slot: 'chest', rarity: 'epic', ilvl: 10, name: TREASURES.ironUnclesMail.name, stats: [], set: 'deepguard', treasure: 'ironUnclesMail', rank });
    expect(loadoutFrom({}, [mail(1)]).sets.deepguard).toBe(2);
    expect(loadoutFrom({}, [mail(2)]).sets.deepguard).toBe(3);
    const party = (me: number, ally: number) => {
      const w = new World({ seed: 3, dungeon: 'hammerdeep', omens: [], gear: [mail(me)], party: [{ cls: 'lumen', gear: [mail(ally)] }] });
      Object.assign(w.hero(1).player, { x: w.player.x + 60, y: w.player.y });
      return w;
    };
    const taken = (w: World) => {
      w.player.hp = w.player.maxHp; w.player.windUsed = true;
      const h0 = w.player.hp;
      (w as unknown as { hurtPlayer(a: number): void }).hurtPlayer(100);
      return h0 - w.player.hp;
    };
    expect(taken(party(2, 2))).toBeCloseTo(100 * (1 - SET_TUNING.dgCut) * (1 - SET_TUNING.dgAura), 3);
    expect(taken(party(3, 3))).toBeCloseTo(100 * (1 - SET_TUNING.dgCut * 1.25) * (1 - SET_TUNING.dgAura * 1.25), 3);
    // The guard is the ally's rank.
    expect(taken(party(3, 2))).toBeCloseTo(100 * (1 - SET_TUNING.dgCut * 1.25) * (1 - SET_TUNING.dgAura), 3);
  });
});
