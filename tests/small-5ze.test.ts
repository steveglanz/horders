import { describe, expect, it } from 'vitest';
import { heroBehindBoss, placeBeside } from '../client/overlap5ze';
import { endBrief } from '../client/endbrief';
import { blowLine } from '../sim/mastery';
import { keyChaseLine, PROGRESS_LINE_MAX } from '../sim/progressline';
import { COLLECTION_TUNING } from '../sim/content/collections';

// Batch 16 step 5ze (5z panel, small things).
describe('batch 16 step 5ze', () => {
  it('two fork signs slid to one edge stand side by side, or stacked when the screen is too narrow', () => {
    const a = { x: 60, y: 300, half: 50, h: 30 };
    const b = { x: 55, y: 300, half: 45, h: 30 };
    const q = placeBeside(a, b, 0, 390, 6);
    expect(q.x - 45).toBeGreaterThanOrEqual(a.x + a.half + 6 - 0.01);
    expect(q.y).toBe(300);
    // Clamped to the right edge: the second goes to the left of the first.
    const r = placeBeside({ x: 340, y: 300, half: 50, h: 30 }, { x: 345, y: 300, half: 45, h: 30 }, 0, 390, 6);
    expect(r.x + 45).toBeLessThanOrEqual(340 - 50 - 6 + 0.01);
    // No room either side: stacked above.
    const s = placeBeside({ x: 100, y: 300, half: 90, h: 30 }, { x: 100, y: 300, half: 90, h: 30 }, 0, 200, 6);
    expect(s).toEqual({ x: 100, y: 300 - 30 - 6 });
    // Apart already: unchanged.
    expect(placeBeside(a, { x: 300, y: 300, half: 45, h: 30 }, 0, 390, 6)).toEqual({ x: 300, y: 300 });
  });

  it('your hero inside a boss sorts behind her only with feet above hers', () => {
    // Boss 160 x 180 drawn at (500, 500), radius 60: feet at 551.
    expect(heroBehindBoss(500, 501, 500, 500, 160, 180, 60)).toBe(true); // dist 1: feet 523 above hers
    expect(heroBehindBoss(500, 560, 500, 500, 160, 180, 60)).toBe(false); // in front of her
    expect(heroBehindBoss(700, 500, 500, 500, 160, 180, 60)).toBe(false); // not touching
  });

  it('a set found says the embers it paid, before the carried line', () => {
    const lines = endBrief({ victory: false, blow: 'Felled by Empty Vent Flare', grit: 1, carried: 12, finds: [{ name: 'Kilnstopper set', embers: COLLECTION_TUNING.setEmbers }] }, 99);
    expect(lines).toContain('+80 embers: Kilnstopper set found');
    expect(lines.indexOf('+80 embers: Kilnstopper set found')).toBeLessThan(lines.indexOf('Kept 12 embers for the Forge'));
    for (const l of lines) expect(l.length, l).toBeLessThanOrEqual(34);
  });

  it("Cousin Fork's flare names the empty vent", () => {
    expect(blowLine('Cousin Fork', 'Empty Vent Flare')).toBe('Felled by Empty Vent Flare');
  });

  it('the Key chase line reads Win at Key', () => {
    const l = keyChaseLine({ key: 22, odds: 100 });
    expect(l).toBe('Win at Key +22 here: better gear');
    expect(l.length).toBeLessThanOrEqual(PROGRESS_LINE_MAX);
  });
});
