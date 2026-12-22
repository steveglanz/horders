// Batch 4 step 5: a hero walking into the wall beside the boss door's corridor slides along to it (doorwaySlide),
// the 14 Dec panel's "stuck on a wall below the Glarewell boss door".
import { describe, expect, it } from 'vitest';
import { DOORWAY_SLIDE, clampHalls, doorwaySlide, genHalls, inside, roomIx } from '../sim/halls';

const R = 12;
/** Pushes north from (x, y) for `ticks` steps of 8 units; returns the final point and its closest pass to the door. */
function push(m: ReturnType<typeof genHalls>, x: number, y: number, ticks: number, slide: boolean) {
  const o = { x, y, near: Infinity };
  for (let t = 0; t < ticks; t++) {
    const px = o.x, py = o.y;
    o.y -= 8;
    clampHalls(m, o, R);
    if (slide) { const q = doorwaySlide(m, px, py, o.x, o.y, 0, -1, 8, R); if (q) { o.x = q.x; o.y = q.y; clampHalls(m, o, R); } }
    o.near = Math.min(o.near, Math.hypot(o.x - m.door.x, o.y - m.door.y));
  }
  return o;
}

describe('doorway slide', () => {
  it('a push north beside the door corridor reaches the door; without it the hero sticks', () => {
    let tried = 0, stuckN = 0;
    for (const dungeon of ['glarewell', 'foundry', 'coldmarrow', 'kiln'] as const) for (let seed = 1; seed <= 10; seed++) {
      const m = genHalls(seed, dungeon);
      const c = m.corridors.find((c) => c.b === roomIx(m, 'door'))!;
      const ax = c.ax!, ay = c.ay!;
      for (const off of [-110, 110]) {
        // Just inside the room, south of the doorway's edge, off the corridor (half width 80).
        const x = ax + off, y = ay + 30;
        if (!inside(m, x, y, R)) continue;
        tried++;
        const stuck = push(m, x, y, 60, false), slid = push(m, x, y, 120, true);
        if (stuck.near > 80) stuckN++; // the wall holds it below the doorway (a curved wall may slide it there anyway)
        expect(slid.near).toBeLessThan(80); // the boss door's reach (HALLS.door)
      }
    }
    expect(tried).toBeGreaterThan(20);
    expect(stuckN).toBeGreaterThanOrEqual(tried / 4);
  });

  it('does nothing while the step goes ahead', () => {
    const m = genHalls(1, 'glarewell');
    const r = m.rooms[roomIx(m, 'R5')];
    expect(doorwaySlide(m, r.x, r.y, r.x, r.y - 8, 0, -1, 8, R)).toBeNull();
    expect(DOORWAY_SLIDE.reach).toBeLessThanOrEqual(120);
  });
});
