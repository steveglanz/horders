import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { HALLS, roomGap } from '../sim/halls';
import { hallsGrates } from '../client/hallsgrates';
import { wallSpot } from '../client/hd2d/landmarkplace';
import { STAND_BOSS } from '../client/hd2d/standing';

describe('Standing props at the wall (batch 18 step 2, client/hd2d/landmarkplace.ts)', () => {
  it('stand on the floor by the far wall, clear of every doorway, in every room', () => {
    let rooms = 0, none = 0;
    for (const dungeon of ['hoard', 'hammerdeep'] as const) for (let seed = 1; seed <= 25; seed++) {
      const m = new World({ seed, tier: 10, halls: true, dungeon }).halls!, door = m.rooms.findIndex((r) => r.id === 'door');
      const doors = hallsGrates(m, HALLS.corridor, door);
      expect(wallSpot(m, door, HALLS.corridor, door)).toBeNull();
      m.rooms.forEach((rm, i) => {
        if (i === door || roomGap(rm, rm.x, rm.y) < 0) return; // a Ring room keeps its prop on the island
        rooms++;
        const s = wallSpot(m, i, HALLS.corridor, door);
        if (!s) { none++; return; }
        expect(roomGap(rm, s.x, s.y)).toBeGreaterThan(0);
        expect(s.y).toBeLessThan(rm.y); // the far half
        for (const g of doors) if (g.room === i) expect(Math.hypot(g.x - s.x, g.y - s.y)).toBeGreaterThan(g.hw + s.half * 0.7);
      });
    }
    expect(rooms).toBeGreaterThan(100);
    expect(none).toBe(0);
  });
  it('stand off the fight in the boss rooms', () => {
    for (const [place, at] of Object.entries(STAND_BOSS)) for (const p of at) expect(Math.hypot(p.x, p.z), place).toBeGreaterThan(7.5);
  });
});
