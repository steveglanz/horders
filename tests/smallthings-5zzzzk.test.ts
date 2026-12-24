import { describe, expect, it } from 'vitest';
import { fightSoon, shareLine } from '../client/endbrief';
import { WORD_LINES } from '../client/coach';
import { HALLS, corridorEnds, floorNear, inside } from '../sim/halls';
import { SEEN_KIND_NOTE } from '../sim/seen';
import { World } from '../sim/world';

// Batch 16 step 5zzzzk (5zzzzg panel, 23 Dec 2026): small things; the screens are in tools/smallthings5zzzzk.cjs.
it('the countdown to a fight says it is one', () => {
  expect(fightSoon(3, 3, 0.4)).toBe('Boss fight in 1');
  expect(fightSoon(1, 3, 2.2)).toBe('Fight 1 of 3 in 3');
});

it('the Heat tip says the bar fills by itself too', () => {
  expect(WORD_LINES.heat(new World({ seed: 1, cls: 'emberwright' }))).toContain('fills on its own');
});

it('a tank reads the hits it took, not "soaked"', () => {
  expect(shareLine({ dmg: [20, 80], heal: [0, 0], soak: [61, 39] }, 0, true)).toBe('Your share: 20% damage, took 61% of hits');
});

it('the Journal says how boss versions and late moves differ', () => {
  expect(SEEN_KIND_NOTE.boss).toBeTruthy();
  expect(SEEN_KIND_NOTE.echo).not.toBe(SEEN_KIND_NOTE.boss);
});

describe('floorNear', () => {
  /** Non-zero winding of the outlines round a point. */
  const winding = (loops: number[][], x: number, y: number) => {
    let n = 0;
    for (const l of loops) for (let k = 0; k < l.length; k += 2) {
      const j = (k + 2) % l.length, [x1, y1, x2, y2] = [l[k], l[k + 1], l[j], l[j + 1]];
      if ((y1 <= y) !== (y2 <= y) && x < x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)) n += y2 > y1 ? 1 : -1;
    }
    return n;
  };
  it('holds the floor round a corridor, its doorways too, and none of the dark beside it', () => {
    for (const seed of [1, 2, 3]) {
      const m = new World({ seed, tier: 4, cls: 'emberwright', dungeon: 'coldmarrow', halls: true, heroLevel: 6 } as never).halls!;
      for (const c of m.corridors) {
        const e = corridorEnds(m, c), d = Math.hypot(e.x2 - e.x1, e.y2 - e.y1), nx = -(e.y2 - e.y1) / d, ny = (e.x2 - e.x1) / d;
        for (const t of [0, 0.25, 0.5, 0.75, 1]) for (const off of [-1.6, -0.9, 0, 0.9, 1.6]) {
          const x = e.x1 + (e.x2 - e.x1) * t + nx * off * HALLS.corridor / 2, y = e.y1 + (e.y2 - e.y1) * t + ny * off * HALLS.corridor / 2;
          // (An island in a room is solid stone that the 3D view stands over the light: not cut out.)
          if (inside(m, x, y)) expect(winding(floorNear(m, x, y, 300), x, y)).not.toBe(0);
          else if (t === 0.5 && Math.abs(off) > 1 && m.rooms.every((r) => Math.hypot(r.x - x, r.y - y) > r.r)) expect(winding(floorNear(m, x, y, 300), x, y)).toBe(0);
        }
      }
    }
  });
});
