import { describe, expect, it } from 'vitest';
import { END_BRIEF_LINES, endBrief, keyLine } from '../client/endbrief';

// Batch 6 step 3 (15 Dec 2026): the end screen's Key line in plain words, and the short phone screen's few lines.
describe('end screen key line', () => {
  it('says up, kept or down in words, never "+1 → +1"', () => {
    expect(keyLine(1, 1, false)).toEqual({ short: 'Key kept at +1', full: "Delver's Key kept at +1 (it never drops lower)" });
    expect(keyLine(3, 2, false)).toEqual({ short: 'Key down to +2', full: "Delver's Key down to +2" });
    expect(keyLine(2, 3, true)).toEqual({ short: 'Key up to +3', full: "Delver's Key up to +3" });
    expect(keyLine(2, 4, true).full).toBe("Delver's Key up to +4 (fast clear!)");
    expect(keyLine(4, 4, true).full).toBe("Delver's Key kept at +4 (win faster to climb)");
    for (const [a, b, v] of [[1, 1, false], [3, 2, false], [2, 3, true], [4, 4, true]] as const) {
      expect(keyLine(a, b, v).full).not.toContain('→');
    }
  });
});

describe('short end screen lines', () => {
  const busyWin = {
    victory: true, level: { level: 10, skill: 'Combustion' }, blueprint: { name: 'Cinder Tide', relic: false },
    deeds: ['Twice-Burned'], key: { from: 2, to: 3 }, carried: 18, finds: ['Kilnstopper set'], cache: true,
  };
  it('a busy win shows two lines, the level first', () => {
    expect(endBrief(busyWin)).toEqual(['Level 10! New skill: Combustion', 'New Spark: Cinder Tide']);
    expect(END_BRIEF_LINES).toBe(2);
  });
  it('a loss leads with what felled you, then the Key in words', () => {
    expect(endBrief({ victory: false, blow: 'Felled by Cousin Fork', key: { from: 1, to: 1 }, carried: 6 })).toEqual(['Felled by Cousin Fork', 'Key kept at +1']);
    expect(endBrief({ victory: false, carried: 1, grit: 2 })).toEqual(['Grit ×2: +10% on your next try', 'Kept your 1 ember']);
  });
  it('a short loss shows the Grit it built, not only embers (batch 6 fix step 6b)', () => {
    expect(endBrief({ victory: false, blow: 'Felled by Aunt Ebb', carried: 5, grit: 1 })).toEqual(['Felled by Aunt Ebb', 'Grit ×1: +5% on your next try']);
    expect(endBrief({ victory: false, blow: 'Felled by Aunt Ebb', best: 'Your closest try here yet', carried: 5, grit: 3 })).toEqual(['Felled by Aunt Ebb', 'Your closest try here yet']);
  });
  it('every line is short enough for one line on a 320 px phone', () => {
    const all = endBrief({ ...busyWin, best: 'New best time: 12:34', treasures: ['Your Kilnstopper is now rank 3'], grit: 3, quickTime: '3:21', noLoot: true }, 99);
    expect(all.length).toBeGreaterThan(8);
    for (const l of all) expect(l.length, l).toBeLessThanOrEqual(34);
  });
});
