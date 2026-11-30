import { describe, expect, it } from 'vitest';
import { bossesFelled, journalOpen, journalPlaces, journalTreasures, JOURNAL_BOSSES, JOURNAL_FIRST_LINE, JOURNAL_PAGES, JOURNAL_PAGE_NAME } from '../sim/journal';
import { TREASURE_IDS, type Item } from '../sim/content/items';

// CP6 Journal (docs/design/journal.md): lights on the first kill of a second boss (unlock-curve.md).
describe('journal', () => {
  it('stays dark until a second place has fallen', () => {
    expect(JOURNAL_BOSSES).toBe(2);
    expect(journalOpen({})).toBe(false);
    expect(journalOpen({ deeds: { bosses: { kiln: 9 } } })).toBe(false);
    expect(journalOpen({ deeds: { bosses: { kiln: 9, foundry: 0 } } })).toBe(false);
    expect(journalOpen({ deeds: { bosses: { kiln: 1, foundry: 1 } } })).toBe(true);
  });
  it('counts first kills and deeds together, once per place', () => {
    expect(bossesFelled({ deeds: { bosses: { kiln: 2 } }, bpBosses: ['kiln'] })).toEqual(['kiln']);
    expect(journalOpen({ deeds: { bosses: { kiln: 2 } }, bpBosses: ['foundry'] })).toBe(true);
    expect(bossesFelled({ bpBosses: ['nowhere'] })).toEqual([]);
  });
  it('lists only places where something was met, in place order', () => {
    expect(journalPlaces({})).toEqual([]);
    expect(journalPlaces({ seen: ['foundry:wave:ring', 'kiln:boss:draw', 'kiln:mark:Swift'] })).toEqual(['kiln', 'foundry']);
  });
  it('lists a place whose boss fell even with nothing in the Seen log (backfilled old saves)', () => {
    const old = { seen: ['foundry:wave:ring'], deeds: { bosses: { kiln: 1 } } };
    expect(journalOpen({ ...old, deeds: { bosses: { kiln: 1, foundry: 1 } } })).toBe(true);
    expect(journalPlaces(old)).toEqual(['kiln', 'foundry']);
    expect(journalPlaces({ bpBosses: ['glarewell', 'kiln'] })).toEqual(['kiln', 'glarewell']);
    expect(journalPlaces({ deeds: { bosses: { kiln: 0 } } })).toEqual([]);
  });
  it('has three named pages and a short Hearthkeeper line', () => {
    expect(JOURNAL_PAGES.map((p) => JOURNAL_PAGE_NAME[p])).toEqual(['Places', 'Treasures', 'Deeds']);
    expect(JOURNAL_FIRST_LINE.split(/\s+/).length).toBeLessThanOrEqual(15);
    expect(JOURNAL_FIRST_LINE).not.toMatch(/!/);
  });
  it('lists reached places only, with found and the best rank any class holds', () => {
    const none = journalTreasures({}, new Set());
    expect(none.total).toBe(TREASURE_IDS.length);
    expect(none.total).toBe(31);
    expect(none.places).toEqual([]);
    expect(none.unseen).toBe(31);
    const ring = (rank: number): Item => ({ id: `r${rank}`, slot: 'ring', rarity: 'epic', ilvl: 5, name: "The Taster's Ring", stats: [], mythic: 'gluttonsGem', treasure: 'tastersRing', rank });
    const book = journalTreasures(
      { seen: ['kiln:boss:draw'], deeds: { bosses: { foundry: 1 } }, inventory: [ring(1)], roster: { lumen: { inventory: [ring(3)] } as never } },
      new Set(['fx:castCutter', 'set:kilnbreaker:head']),
    );
    expect(book.places.map((p) => p.place)).toEqual(['kiln', 'foundry']);
    const kiln = book.places[0].treasures;
    expect(kiln.length).toBe(6);
    expect(kiln.find((r) => r.def.id === 'tastersRing')).toMatchObject({ found: true, rank: 3 });
    // Found once (in the Collection) but no longer held: found, no rank.
    expect(kiln.find((r) => r.def.id === 'wheelKnife')).toMatchObject({ found: true, rank: 0 });
    // A set Treasure needs its whole set page (one old plain piece is not it).
    expect(kiln.find((r) => r.def.id === 'kilnMothersMitts')?.found).toBe(false);
    expect(book.found).toBe(2);
    expect(book.unseen).toBe(31 - 12);
  });
  it('marks the group places as holding the whole Hoard', () => {
    const book = journalTreasures({ seen: ['hammerdeep:boss:draw', 'hoard:boss:draw'] }, new Set());
    expect(book.places.map((p) => [p.place, p.hoard, p.treasures.length])).toEqual([['hammerdeep', true, 1], ['hoard', true, 1]]);
  });
});
