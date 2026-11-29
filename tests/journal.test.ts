import { describe, expect, it } from 'vitest';
import { bossesFelled, journalOpen, journalPlaces, JOURNAL_BOSSES, JOURNAL_FIRST_LINE, JOURNAL_PAGES, JOURNAL_PAGE_NAME } from '../sim/journal';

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
  it('has three named pages and a short Hearthkeeper line', () => {
    expect(JOURNAL_PAGES.map((p) => JOURNAL_PAGE_NAME[p])).toEqual(['Places', 'Finds', 'Deeds']);
    expect(JOURNAL_FIRST_LINE.split(/\s+/).length).toBeLessThanOrEqual(15);
    expect(JOURNAL_FIRST_LINE).not.toMatch(/!/);
  });
});
