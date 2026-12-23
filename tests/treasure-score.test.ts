import { describe, expect, it } from 'vitest';
import { EFFECT_SCORE, ITEM_WORD_RENAMES, TITLE_RENAMES, itemScore, newHero, toTree } from '../sim/hero';
import { Item, RARITY_PREFIX } from '../sim/content/items';
import { SETS } from '../sim/content/sets';
import { ACHIEVEMENTS } from '../sim/content/achievements';
import { COLLECTION_REWARDS } from '../sim/content/collections';

const stats: Item['stats'] = [{ stat: 'power', value: 10 }];
const base: Item = { id: 'i1', slot: 'hands', rarity: 'legendary', ilvl: 10, name: 'x', stats };

describe('Treasure gear score (30 Nov ruling)', () => {
  it('a Mythic scores its effect, and a Mythic Treasure at rank 1 scores the same as before', () => {
    expect(itemScore({ ...base, mythic: 'gluttonsGem' })).toBe(16 + 25);
    expect(itemScore({ ...base, mythic: 'gluttonsGem', treasure: 'tastersRing', rank: 1 })).toBe(16 + 25);
    expect(EFFECT_SCORE).toBe(25);
  });
  it('every Treasure scores its effect, raised by rank like its main number', () => {
    const t = { ...base, set: 'kilnbreaker' as const, treasure: 'kilnMothersMitts' as const };
    expect(itemScore({ ...t })).toBe(16 + 25);
    expect(itemScore({ ...t, rank: 2 })).toBeCloseTo(16 + 31.25);
    expect(itemScore({ ...t, rank: 3 })).toBeCloseTo(16 + 37.5);
    expect(itemScore({ ...t, rank: 9 })).toBeCloseTo(16 + 37.5);
    expect(itemScore(base)).toBe(16);
  });
  it('a rank 2 Treasure with stats as good no longer shows below an old Mythic', () => {
    const old = { ...base, rarity: 'mythic' as const, mythic: 'gluttonsGem' as const };
    const t = { ...base, weaponFx: 'castCutter' as const, treasure: 'wheelKnife' as const, rank: 2 };
    expect(itemScore(t)).toBeGreaterThan(itemScore(old));
  });
});

describe('banned name words (world.md) are gone', () => {
  const banned = /breaker|sworn|bane|titan|heart\b|forged/i;
  it('set names, collection titles, deed names/titles and generated prefixes', () => {
    for (const s of Object.values(SETS)) expect(s.name).not.toMatch(banned);
    for (const r of COLLECTION_REWARDS) if (r.title) expect(r.title).not.toMatch(banned);
    for (const a of ACHIEVEMENTS) { expect(a.name).not.toMatch(banned); expect(a.title).not.toMatch(banned); }
    for (const p of Object.values(RARITY_PREFIX).flat()) expect(p).not.toMatch(/breaker|sworn|bane|titan|heart$|forged/i);
    expect(SETS.kilnbreaker.name).toBe('Kilnstopper');
  });
  it('old saves are renamed on load: titles, worn title and item names', () => {
    const h = newHero();
    h.titles = ['the Kilnbreaker', 'Kiln-Breaker', 'Lockbreaker'];
    h.wear = { ...(h.wear ?? {}), title: 'Slagbane' };
    h.inventory = [
      { ...base, id: 'a', name: 'Furnace-Sworn Greatshield' },
      { ...base, id: 'b', name: 'Kilnbreaker Mitts' },
      { ...base, id: 'c', name: "Stoker's Hood" },
    ];
    toTree(h);
    expect(h.titles).toEqual(['the Kilnstopper', 'Kiln-Opener', 'the Lock-Turner']);
    expect(h.wear!.title).toBe('Slag-Skimmer');
    expect(h.inventory.map((i) => i.name)).toEqual(['Furnace-Kept Greatshield', 'Kilnstopper Mitts', "Stoker's Hood"]);
    // Batch 18 step 6: the "-proof" deeds, and the older names that led to one, all land on today's titles.
    const old = { ...newHero(), titles: ['the Lightproof', 'the Winterproof', 'the Ebbproof', 'the Hammerproof', 'the Pressproof', 'the Crawproof', 'Anvilbreaker', 'Crawbreaker'], wear: { title: 'the Ebbproof' } };
    toTree(old);
    expect(old.titles).toEqual(['Seldom Seen', 'Still Warm', 'High and Dry', 'Slightly Dented', 'Unstamped', 'Spat Out']);
    expect(old.wear.title).toBe('High and Dry');
    for (const v of Object.values(TITLE_RENAMES)) expect(v in TITLE_RENAMES).toBe(false);
    for (const v of [...Object.values(TITLE_RENAMES), ...Object.values(ITEM_WORD_RENAMES)]) expect(v).not.toMatch(banned);
  });
});
