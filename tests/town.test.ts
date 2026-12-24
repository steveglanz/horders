import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { newHero } from '../sim/hero';
import { along, TownPainter } from '../client/townscene';
import { BUILDINGS, darkLine, HOME_TAP_LINES, hearthHeat, lightingState, TOWN_H, TOWN_SPOTS, TOWN_W, townScale, townState } from '../client/town';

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

  it('scales so an art pixel is a whole number of screen pixels: x2 on a 390 px phone, x1.5 on a 320 px one', () => {
    expect(townScale(390, 480, 39, 6, 3)).toBe(2);
    expect(townScale(375, 460, 39, 6, 2)).toBe(2);
    expect(townScale(320, 275, 60, 6, 2)).toBe(1.5);
    expect(townScale(100, 100)).toBe(1);
    for (const dpr of [1, 2, 2.625, 3]) for (const w of [320, 360, 393, 430]) {
      const k = townScale(w, 460, 39, 6, dpr) * dpr;
      expect(Math.abs(k - Math.round(k))).toBeLessThan(1e-6);
    }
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

  const all = { forge: true, trade: true, long: true, board: true, journal: true };
  const none = { forge: false, trade: false, long: false, board: false, journal: false };
  const bright = (px: Uint8ClampedArray): number => { let n = 0; for (let i = 0; i < px.length; i += 4) n += px[i]; return n / (px.length / 4); };

  it('paints every pixel, the same picture for the same moment, and moves', () => {
    const st = { lit: all, heat: 4 as const, cls: 'lumen' as const };
    const a = new TownPainter(3, 40), b = new TownPainter(3, 40);
    expect(a.rgba.length).toBe((TOWN_W + 6) * (TOWN_H + 40) * 4);
    const one = a.frame(st, 50).slice();
    b.frame({ lit: none, heat: 1 }, 7);
    expect(Buffer.from(b.frame(st, 50)).equals(Buffer.from(one))).toBe(true);
    for (let i = 3; i < one.length; i += 4) if (one[i] !== 255) throw new Error(`clear pixel ${i}`);
    expect(Buffer.from(a.frame(st, 51)).equals(Buffer.from(one))).toBe(false);
  });

  it('grows lighter as the town wakes and the Hearth grows', () => {
    const p = new TownPainter(0, 0);
    const dark = bright(p.frame({ lit: none, heat: 1 }, 50)), woken = bright(p.frame({ lit: all, heat: 1 }, 50)), roaring = bright(p.frame({ lit: all, heat: 4 }, 50));
    expect(woken).toBeGreaterThan(dark);
    expect(roaring).toBeGreaterThan(woken);
  });

  it('walks people from stop to stop without a jump, and round again', () => {
    const stops = [{ x: 0, y: 0, wait: 3, face: 'd' as const }, { x: 20, y: 6, wait: 0, face: 'd' as const }, { x: 5, y: 30, wait: 5, face: 'u' as const }];
    let was = along(stops, 0);
    for (let f = 1; f < 200; f++) {
      const at = along(stops, f);
      expect(Math.max(Math.abs(at.x - was.x), Math.abs(at.y - was.y))).toBeLessThanOrEqual(1);
      was = at;
    }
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

describe("the game's own letters (client/lettering.css)", () => {
  it('no screen asks for the fonts they replaced', () => {
    for (const f of readdirSync('client').filter((n) => n.endsWith('.css'))) {
      expect(readFileSync(`client/${f}`, 'utf8'), f).not.toMatch(/'(Jersey 10|Pixelify Sans|Silkscreen)'/);
    }
  });
});
