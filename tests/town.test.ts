import { describe, expect, it } from 'vitest';
import { newHero } from '../sim/hero';
import { BUILDINGS, darkLine, HOME_TAP_LINES, drawTownBase, drawTownLive, hearthHeat, lightingState, TOWN_H, TOWN_SPOTS, TOWN_W, townScale, townState } from '../client/town';

// Roadmap "Next batch" step 7, docs/design/town.md: the hub as the town of Wick.
const litSet = (h: ReturnType<typeof newHero>) => BUILDINGS.filter((b) => townState(h).lit[b]);

describe('the town of Wick', () => {
  it('lights the buildings at the moments the old tabs and chips appeared', () => {
    const h = newHero();
    // The opening won: the home hub, only the Forge.
    h.runs = 1; h.wins = 1;
    expect(litSet(h)).toEqual(['forge']);
    // Second delve: the Trade Hall (Hero) and the Long Hall (Group), two new at once.
    h.runs = 2;
    expect(litSet(h)).toEqual(['forge', 'trade', 'long']);
    // Third finished delve: the Notice Board.
    h.runs = 3;
    expect(litSet(h)).toEqual(['forge', 'trade', 'long', 'board']);
    // A second boss felled: the Journal.
    h.deeds = { ...(h.deeds ?? {}), bosses: { kiln: 1, foundry: 1 } } as never;
    expect(litSet(h)).toEqual(['forge', 'trade', 'long', 'board', 'journal']);
  });

  it('a new player meets Delve plus at most 2 new buildings at a time', () => {
    const h = newHero();
    let before = 0;
    for (let runs = 1; runs <= 4; runs++) {
      h.runs = runs; h.wins = 1;
      const n = litSet(h).length;
      expect(n - before).toBeLessThanOrEqual(2);
      before = n;
    }
  });

  it('the Hearth burns brighter with the top tier', () => {
    expect([1, 3, 4, 6, 7, 9, 10, 15].map(hearthHeat)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it('scales by whole numbers only: x3 on a 390 px phone, x2 on a 320 px one', () => {
    expect(townScale(390, 520)).toBe(3);
    expect(townScale(320, 340)).toBe(2);
    expect(townScale(100, 100)).toBe(1);
  });

  it('keeps every building and plate inside the scene', () => {
    for (const b of BUILDINGS) {
      const s = TOWN_SPOTS[b];
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x + s.w).toBeLessThanOrEqual(TOWN_W);
      expect(s.y + s.h).toBeLessThanOrEqual(TOWN_H);
      expect(s.px).toBeGreaterThan(s.x); expect(s.px).toBeLessThan(s.x + s.w);
    }
  });

  it('draws only inside the 128x160 grid, in whole pixels', () => {
    const st = { lit: { forge: true, trade: true, long: true, board: true, journal: true }, heat: 4 as const };
    let bad = 0;
    const ctx = { fillStyle: '', fillRect: (x: number, y: number, w: number, h: number) => {
      if (![x, y, w, h].every(Number.isInteger) || x < 0 || y < 0 || x + w > TOWN_W || y + h > TOWN_H) bad++;
    } };
    drawTownBase(ctx, st);
    for (let f = 0; f < 6; f++) drawTownLive(ctx, st, f);
    expect(bad).toBe(0);
  });

  it('first light shows the building dark, then lit', () => {
    const st = { lit: { forge: true, trade: true, long: true, board: false, journal: false }, heat: 1 as const };
    expect(lightingState(st, 'trade', 0).lit.trade).toBe(false);
    expect(lightingState(st, 'trade', 1).lit.trade).toBe(true);
  });
});

// Batch 15 step 13d: on the home hub the place pill, the Hearth and the dark buildings looked tappable and did nothing.
// Each now gets a Hearthkeeper line: her voice (world.md rule 8, no "!"; 15 words at most) and a true opening moment.
describe('town taps that answer before a building opens', () => {
  const words = (l: string) => l.split(/\s+/).length;
  it('every dark building and the home pill and Hearth have a short line in her voice', () => {
    const h = newHero();
    h.runs = 1; h.wins = 1;
    const lines = [...BUILDINGS.map((b) => darkLine(b, h)), HOME_TAP_LINES.pill, HOME_TAP_LINES.hearth];
    for (const l of lines) {
      expect(words(l)).toBeLessThanOrEqual(15);
      expect(l).not.toMatch(/!/);
    }
  });
  it('says when each opens, matching the lit set', () => {
    const h = newHero();
    h.runs = 1; h.wins = 1;
    expect(darkLine('trade', h)).toMatch(/after your next delve/);
    expect(darkLine('long', h)).toMatch(/after your next delve/);
    expect(darkLine('board', h)).toMatch(/after 2 more delves/);
    expect(darkLine('journal', h)).toMatch(/fell 2 more bosses/);
    h.runs = 2;
    expect(darkLine('board', h)).toMatch(/after 1 more delve\./);
    h.runs = 3;
    expect(townState(h).lit.board).toBe(true);
    h.deeds = { ...(h.deeds ?? {}), bosses: { kiln: 1 } } as never;
    expect(darkLine('journal', h)).toMatch(/fell one more boss/);
  });
});
