// Batch 16 step 5zzzh: one set of words on your hero. The browser half is tools/bosswords5zzzh.cjs.
import { describe, expect, it } from 'vitest';
import { clearSpot, overlaps } from '../client/besidehero';
import { longNightLine, NAME_HOLD, oneWord, takesName } from '../client/heroline';
import type { World } from '../sim/world';

describe('one set of words on the hero', () => {
  it('names the newest hit, but a lighter one waits out a worse one', () => {
    expect(takesName(undefined, { amount: 1, at: 0 }, false)).toBe(true);
    const up = { amount: 90, at: 10 };
    expect(takesName(up, { amount: 3, at: 10.4 }, false)).toBe(false);
    expect(takesName(up, { amount: 120, at: 10.1 }, false)).toBe(true);
    expect(takesName(up, { amount: 3, at: 10.9 }, false)).toBe(true);
    expect(takesName(up, { amount: 3, at: 10.1 }, true), 'the blow that fells you always speaks').toBe(true);
  });

  it('one word near your hero: the newest, but a hit\'s name is read first (5zzzp)', () => {
    const name = { name: true, age: 0.3 }, call = { age: 0.1 };
    expect(oneWord([name, call])).toBe(name);
    expect(oneWord([{ ...name, age: NAME_HOLD }, call])).toBe(call);
    expect(oneWord([{ age: 0.9 }, call])).toBe(call);
    expect(oneWord([])).toBeUndefined();
  });

  it('the Long Night line says what the coal is, and only what can widen it now', () => {
    const w = (o: object) => ({ player: { coal: 0.5 }, driftEmbers: [], enemies: [], ...o }) as unknown as World;
    const snuffers = [{ alive: true, kind: 'snuffer' }];
    expect(longNightLine(w({ enemies: snuffers }))).toMatch(/light round you.*Kill Snuffers/);
    expect(longNightLine(w({ enemies: snuffers, driftEmbers: [{ x: 0, y: 0 }] }))).toMatch(/Walk over embers/);
    expect(longNightLine(w({ enemies: [{ alive: false, kind: 'snuffer' }] }))).not.toMatch(/Snuffers|embers/);
    expect(longNightLine(w({ enemies: snuffers, player: { coal: 1 } }))).not.toMatch(/Snuffers/);
  });
});

describe('where a hit\'s name goes', () => {
  const me = { l: 145, r: 175, t: 262, b: 300 }, view = { l: 0, r: 320, t: 160, b: 568 }, bar = { l: 160, r: 320, t: 315, b: 568 };
  const word = (hw: number, y: number) => ({ l: 160 - hw, r: 160 + hw, t: y - 11, b: y + 11 });
  it('over your head with room there, else beside you, never on you or the banner', () => {
    expect(clearSpot(word(55, 200), me, [bar], view, 2)).toEqual({ x: 160, y: 200 });
    const banner = { l: 8, r: 312, t: 168, b: 245 }, at = clearSpot(word(55, 200), me, [banner, bar], view, 2)!;
    expect(at.x + 55).toBeLessThanOrEqual(me.l);
    expect(at.y - 11).toBeGreaterThanOrEqual(banner.b);
    // A second word stands clear of the first, of you and of the banner.
    const first = { l: at.x - 55, r: at.x + 55, t: at.y - 11, b: at.y + 11 }, two = clearSpot(word(25, 250), me, [banner, bar, first], view, 2)!;
    const box = { l: two.x - 25, r: two.x + 25, t: two.y - 11, b: two.y + 11 };
    for (const q of [me, banner, bar, first]) expect(overlaps(box, q)).toBe(false);
  });
});
