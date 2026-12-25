// Batch 20 step 3 (three veterans, 25 Dec 2026): "-3.6% damage" over a ring whose card has more damage than the worn one, and
// "an effect lost" that didn't say which.
import { describe, expect, it } from 'vitest';
import { STATS, type Item } from '../sim/content/items';
import { ALL_DAMAGE, higherButWeaker, newHero, wearMoves, wearVerdict, wearWords, type HeroProfile } from '../sim/hero';

const piece = (id: string, ilvl: number, stats: Record<string, number>, more: Partial<Item> = {}): Item => ({
  id, slot: 'ring', name: `Piece ${id}`, rarity: 'epic', ilvl, score: 0, stats: Object.entries(stats).map(([stat, value]) => ({ stat, value })), ...more,
} as Item);
const hero = (worn: Item, spare: Item): HeroProfile => ({ ...newHero(), inventory: [worn, spare], equipped: { ring: worn.id } });

describe('batch 20 step 3: the chest\'s words', () => {
  it('more damage on the card with less attack speed never reads as less damage', () => {
    const on = piece('new', 9, { power: 11 }), h = hero(piece('old', 9, { power: 10, haste: 6 }), on);
    expect(STATS.power.format(11)).toBe('+11.0% damage');
    expect(wearMoves(h, [on]).down).toEqual([expect.stringMatching(/^-\d\.\d% firepower$/)]);
    expect(wearWords(h, [on])).not.toContain('damage');
    expect(ALL_DAMAGE).not.toContain('damage');
  });

  it('an effect that comes off is named, with or without one in its place', () => {
    const plain = piece('plain', 12, { power: 60 }), other = piece('other', 12, { power: 60 }, { ringFx: 'thickGlaze' });
    const worn = piece('old', 5, { power: 3 }, { ringFx: 'hotRim' });
    expect(wearWords(hero(worn, plain), [plain])).toMatch(/firepower, loses Hot Rim$/);
    expect(wearWords(hero(worn, other), [other])).toMatch(/firepower, a new effect, loses Hot Rim$/);
    expect(wearMoves(hero(worn, other), [other]).trade).toBe(true);
  });

  it('a Treasure\'s power is named, not the piece', () => {
    const plain = piece('plain', 5, { power: 3 }), worn = piece('old', 5, { power: 3 }, { mythic: 'splittingCinders', treasure: 'heirsPrism' });
    expect(wearVerdict(hero(worn, plain), plain)).toEqual({ kind: 'worse', word: 'Weaker', parts: ['loses Splitting Cinders'] });
  });

  it('a higher piece left in the bag says which effect it would cost', () => {
    const worn = piece('old', 5, { power: 10, crit: 100 }, { ringFx: 'hotRim' }), on = piece('new', 9, { power: 12, crit: 100 });
    expect(higherButWeaker(hero(worn, on), on)).toMatch(/loses Hot Rim|weaker stats/);
  });
});
