import { describe, expect, it } from 'vitest';
import { cleanPiece, inspectHtml, pieceScore } from '../client/inspect';
import { TREASURES } from '../sim/content/items';

// Top ten step 16, "Look at your party": the view-only hero sheet (client/inspect.ts).
describe('party hero sheet', () => {
  const tre = Object.keys(TREASURES)[0];
  const gear = [
    { id: 'a', slot: 'weapon', rarity: 'epic', ilvl: 30, name: 'Kiln Hook', stats: [], treasure: tre, rank: 2 },
    { id: 'b', slot: 'head', rarity: 'common', ilvl: 10, name: '<img src=x onerror=alert(1)>', stats: [] },
  ];

  it('shows class, level, gear score, worn gear and Treasures', () => {
    const html = inspectHtml({ name: 'Ann', cls: 'bulwark', level: 7, gear });
    expect(html).toContain('Bulwark');
    expect(html).toContain('Level 7 · Tank');
    expect(html).toContain('<b>20.0</b><i>Gear score</i>');
    expect(html).toContain('2/6 worn · 1 Treasure');
    expect(html).toContain('Treasure · rank 2');
    expect(html).toContain('Nothing worn');
    expect(html).toContain('Sparks are picked in the delve.');
  });

  it('escapes and drops what a peer card could smuggle in', () => {
    const html = inspectHtml({ name: 'x', cls: 'nope' as never, level: 1e9, gear: [...gear, { slot: 'ring', rarity: 'bogus', ilvl: 99 }, null, 'x'] });
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
    expect(html).toContain('Level 999');
    expect(cleanPiece({ slot: 'ring', rarity: 'bogus', ilvl: 1 })).toBeUndefined();
    expect(cleanPiece({ slot: 'ring', rarity: 'rare', ilvl: 5, treasure: '__proto__' })?.treasure).toBeUndefined();
    expect(pieceScore([])).toBe(0);
  });

  it("lists this delve's Sparks with ranks, and marks bots", () => {
    const html = inspectHtml({ name: 'b', cls: 'lumen', level: 3, gear: [], bot: true, sparks: [{ name: 'Mend', n: 2, maxRank: 3, color: '#fff' }] });
    expect(html).toContain('Sparks this delve');
    expect(html).toContain('Mend 2');
    expect(html).toContain('Delve level 3');
    expect(html).toContain('Bot');
    expect(inspectHtml({ name: 'c', cls: 'lumen', level: 3, gear: [], sparks: [] })).toContain('No Sparks yet.');
  });
});
