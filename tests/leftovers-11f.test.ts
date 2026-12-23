// Batch 17 step 11f: small leftovers from the five hand-played places. The browser half is tools/leftovers17s11f.cjs.
import { describe, expect, it } from 'vitest';
import { offButtons, overlaps } from '../client/besidehero';
import { FIRST_SIGHT } from '../sim/content/help';
import { RARITY } from '../sim/content/items';

const bar = { l: 160, r: 320, t: 315, b: 568 };
const box = (p: { x: number; y: number }, hw: number, hh: number) => ({ l: p.x - hw, r: p.x + hw, t: p.y - hh, b: p.y + hh });

describe('small leftovers from step 11', () => {
  it('a word under the buttons slides to their left, or goes above them when it does not fit there', () => {
    const m = { x: 170, y: 375, hw: 45, hh: 10 };
    const at = offButtons(m, bar, 4, 2, []);
    expect(at.y).toBe(375);
    expect(overlaps(box(at, 45, 10), bar)).toBe(false);
    // Too wide for the room beside them.
    const wide = offButtons({ ...m, hw: 100 }, bar, 4, 2, []);
    expect(wide.x).toBe(170);
    expect(overlaps(box(wide, 100, 10), bar)).toBe(false);
    // The room beside them is taken (the party frames).
    expect(offButtons(m, bar, 4, 2, [{ l: 0, r: 120, t: 230, b: 400 }]).y).toBeLessThan(315);
    // Clear of them already: it stays.
    expect(offButtons({ ...m, y: 200 }, bar, 4, 2, [])).toEqual({ x: 170, y: 200 });
  });

  it('the first loot line does not promise that a higher iLvl always wins, and what it says of rarity is true', () => {
    expect(FIRST_SIGHT.ilvl).not.toMatch(/the higher, the stronger/);
    expect(FIRST_SIGHT.ilvl).toMatch(/A rarer piece has more stats/);
    const n = (['common', 'uncommon', 'rare', 'epic', 'legendary'] as const).map((r) => RARITY[r].bonusStats);
    expect(n).toEqual([...n].sort((a, b) => a - b));
    expect(new Set(n).size).toBe(n.length);
  });
});
