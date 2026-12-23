import { describe, expect, it } from 'vitest';
import { edgeMark, inClear, type ClearView } from '../client/kilnhint';
import { fightBellows, themeProp } from '../client/hd2d/hallsthemes';

/** Batch 16 step 5zzzzi: a phone at 430x932 with the boss frame over it and the action bar in its corner. */
const phone: ClearView = { w: 430, h: 932, top: 172, bar: { left: 230, top: 622 } };

describe('the chevron that points at a hidden Kiln Bellows', () => {
  const hero = { x: 215, y: 495 };

  it('stands in the clear view and points at a bellows off any side of the screen', () => {
    for (const to of [{ x: 700, y: 495 }, { x: -300, y: 480 }, { x: 215, y: 60 }, { x: 215, y: 1200 }, { x: 600, y: 1100 }, { x: 600, y: -50 }]) {
      const m = edgeMark(hero, to, phone);
      expect(inClear(m.x, m.y, phone, 29)).toBe(true);
      // On the line from your hero, so it points the way you would walk.
      expect(Math.abs(Math.sin(m.a - Math.atan2(to.y - hero.y, to.x - hero.x)))).toBeLessThan(0.02);
    }
  });

  it('stops short of the buttons for a bellows behind them', () => {
    const m = edgeMark(hero, { x: 330, y: 760 }, phone);
    expect(inClear(330, 760, phone, 8)).toBe(false);
    expect(m.x < phone.bar!.left - 29 || m.y < phone.bar!.top - 29).toBe(true);
  });

  it('still finds a clear spot when your hero is behind the buttons too', () => {
    const m = edgeMark({ x: 330, y: 700 }, { x: 380, y: 800 }, phone);
    expect(inClear(m.x, m.y, phone, 29)).toBe(true);
  });
});

describe('the bellows prop', () => {
  it('stands on the floor, longer than it is wide, its nozzle to +z', () => {
    const g = themeProp('bellows'); g.computeBoundingBox();
    const b = g.boundingBox!;
    expect(b.min.y).toBeGreaterThanOrEqual(-0.001);
    expect(b.max.z - b.min.z).toBeGreaterThan(b.max.x - b.min.x);
    // The snout is thin: nothing wide past z = 0.5.
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0.5) expect(Math.abs(p.getX(i))).toBeLessThan(0.15);
    expect(fightBellows().attributes.position.count).toBeLessThan(6000);
  });
});
