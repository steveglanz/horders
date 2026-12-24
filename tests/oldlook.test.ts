import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RELIC_PIX } from '../client/relicpix';
import { PIX_PAL } from '../client/pixicons';
import { SCENE_H, SCENE_W, TownPainter, WAKE_SPOT } from '../client/townscene';
import { wakeLayout } from '../client/wakescene';
import { RELIC_IDS } from '../sim/content/relics';

describe('Relic pictures', () => {
  it('has one 14 x 14 picture a Relic, in the palette', () => {
    expect(Object.keys(RELIC_PIX).sort()).toEqual([...RELIC_IDS].sort());
    for (const [id, g] of Object.entries(RELIC_PIX)) {
      expect(g.length, id).toBe(14);
      for (const row of g) { expect(row.length, id).toBe(14); for (const c of row) expect(c === '.' || c in PIX_PAL, `${id} ${c}`).toBe(true); }
    }
    expect(new Set(Object.values(RELIC_PIX).map((g) => g.join())).size).toBe(RELIC_IDS.length);
  });
});

describe('the title scene', () => {
  it('covers the screen at whole screen pixels, with her on it', () => {
    for (const [w, h, d] of [[390, 844, 3], [320, 568, 2], [430, 932, 3], [412, 915, 2.625], [768, 1024, 2], [568, 320, 2], [844, 390, 3], [1440, 900, 1], [1920, 1080, 1]]) {
      const { s, x, y, padX, padTop } = wakeLayout(w, h, d), at = `${w}x${h}`;
      expect(Math.abs(s * d - Math.round(s * d)), at).toBeLessThan(1e-9);
      expect(x - padX * s, at).toBeLessThanOrEqual(0);
      expect(x + (SCENE_W + padX) * s, at).toBeGreaterThanOrEqual(w);
      expect(y - padTop * s, at).toBeLessThanOrEqual(0);
      expect(y + SCENE_H * s, at).toBeGreaterThanOrEqual(h - 1);
      const kx = x + WAKE_SPOT.keeper.x * s, ky = y + WAKE_SPOT.keeper.y * s;
      expect(kx > 40 && kx < w - 20 && ky > 100 && ky < h, at).toBe(true);
    }
  });
  it('paints every pixel of the dark town, and less light than a lit one', () => {
    const off = { forge: false, trade: false, long: false, board: false, journal: false }, sum = (heat: 0 | 4) => {
      const px = new TownPainter(4, 60).frame({ lit: off, heat }, 3);
      let n = 0;
      for (let i = 0; i < px.length; i += 4) { if (px[i + 3] !== 255) throw new Error(`clear pixel ${i}`); n += px[i] + px[i + 1] + px[i + 2]; }
      return n;
    };
    expect(sum(0)).toBeLessThan(sum(4));
  });
});

describe('the delve sheets and the end screen', () => {
  const css = (f: string) => readFileSync(new URL(`../client/${f}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  it('opens every chip sheet in a hand, on every screen', () => {
    const hub = readFileSync(new URL('../client/hub.ts', import.meta.url), 'utf8');
    expect(hub).toMatch(/openSheet\(titles\[kind\], body, kind === 'board' \? 'board'/);
    expect(hub).not.toContain('prep-full');
  });
  it('has no round corner, and only the palette\'s fonts', () => {
    for (const f of ['prephand.css', 'endhand.css']) {
      expect([...css(f).matchAll(/border-radius: ([^;]+);/g)].filter((m) => m[1] !== '0'), f).toEqual([]);
      expect(css(f), f).not.toMatch(/system-ui|sans-serif|radial-gradient/);
    }
  });
});
