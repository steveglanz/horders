/**
 * Batch 16 step 5zn (20 Dec panel: co-op duo Flue t12, survivors fan Ashvents t9): holding "up" under a room's flat top
 * wall did nothing, the way out up and off to one side. Out of a fight a real hero pushing into a wall that holds a
 * doorway slides along it to that doorway (sim/halls.ts doorAssist, World.doorAssist).
 */
import { describe, expect, it } from 'vitest';
import { World, PLAYER_RADIUS } from '../sim/world';
import { HallsMap, clampHalls, doorAssist, roomAt, corridorAt } from '../sim/halls';
import { RunLog, quantize, replayRun } from '../sim/runlog';
import { ownRoomsOff } from './ownroomsoff';

const party = [{ cls: 'bulwark', name: 'b' }, { cls: 'lumen', name: 'l' }];
// Batch F step F7: an Ashvents run opens on Spark picks at the entrance (TWO_FIGHT_TUNE sparks, offered on the first
// tick), and a world in a draft doesn't move, so a still tick, then each hero takes the first option before the push.
// Its map rolls differently too: seed 2 (was 2) has a hall for the entrance room, with the flat top wall.
const ready = (w: World): World => {
  w.step(w.heroes.map(() => ({ x: 0, y: 0 })) as never);
  while (w.state === 'draft') w.choose(0, Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0)));
  return w;
};
const make = (seed: number, dungeon: string) => ready(new World({ seed, dungeon, tier: 9, cls: 'emberwright', halls: true, heroLevel: 12, unlockLevel: 12, party, partySize: 3, fillBots: 2 } as never));

describe('door assist (5zn)', () => {
  it('slides along a cross room\'s top wall toward its north doorway (Flue seed 959, the co-op duo\'s room)', () => {
    const m = make(959, 'flue').halls as HallsMap;
    const r3 = m.rooms.findIndex((r) => r.id === 'R3');
    expect(m.rooms[r3].shape).toBe('cross');
    // Pressed up under the top wall, left of the doorway: the slide is to the right. Batch F step F8: the raid's map lost
    // R1, so R3 moved; the start is taken from R3's middle (it was (-200, -3000) with R3 at (45, -2658)).
    const o = { x: m.rooms[r3].x - 245, y: m.rooms[r3].y - 342 };
    for (let k = 0; k < 20; k++) { o.y -= 8; clampHalls(m, o, PLAYER_RADIUS); }
    expect(doorAssist(m, o.x, o.y, 0, -1)).toEqual({ x: 1, y: 0 });
    // Not for a push away from every doorway (down into the room is open floor anyway; sideways has no doorway).
    expect(doorAssist(m, o.x, o.y, -1, 0)).toBeNull();
  });

  it('a hero holding up under the entrance room\'s flat top wall walks out of its doorway', () => {
    for (const [seed, dungeon] of [[2, 'ashvents'], [959, 'flue']] as [number, string][]) {
      const w = make(seed, dungeon);
      const m = w.halls as HallsMap;
      const r0 = m.rooms[0];
      const p = w.player;
      p.x = r0.x - 200; p.y = r0.y - 100;
      let left = false;
      for (let k = 0; k < 60 * 6 && !left; k++) {
        w.step([{ x: 0, y: -1, steer: true }, { x: 0, y: 0 }, { x: 0, y: 0 }]);
        left = roomAt(w.halls as HallsMap, p.x, p.y) < 0 && corridorAt(w.halls as HallsMap, p.x, p.y) >= 0;
      }
      expect(left, `${dungeon} seed ${seed}: hero at (${Math.round(p.x)}, ${Math.round(p.y)})`).toBe(true);
    }
  });

  it('a bot\'s push (no steer) is not slid, and the run log keeps steer so a resumed or checked run replays the same', () => {
    // A round opening room: the Ashvents' own cave (OWN_ROOMS) narrows to its doorway, so there any push finds it.
    const back = ownRoomsOff();
    const w = make(2, 'ashvents');
    const p = w.player, r0 = w.halls!.rooms[0];
    p.x = r0.x - 200; p.y = r0.y - 100;
    for (let k = 0; k < 60 * 6; k++) w.step([{ x: 0, y: -1 }, { x: 0, y: 0 }, { x: 0, y: 0 }]);
    expect(roomAt(w.halls as HallsMap, p.x, p.y)).toBe(0);
    expect(quantize({ x: 0.123, y: -1, steer: true, hold: 3 })).toEqual({ x: 0.12, y: -1, steer: true, hold: 3 });
    const log = new RunLog();
    log.step(quantize({ x: 0, y: -1, steer: true, hold: 3, cast: 2 }));
    expect(log.ops[0][3]).toBeLessThanOrEqual(255);
    // A solo run on the same map, played live and logged, then replayed from the log (pause/resume, Quick Delve check).
    const solo = () => ready(new World({ seed: 2, dungeon: 'ashvents', tier: 9, cls: 'emberwright', halls: true, heroLevel: 12, unlockLevel: 12 } as never));
    const live = solo(), again = solo();
    back();
    for (const v of [live, again]) { v.player.x = r0.x - 200; v.player.y = r0.y - 100; }
    const one = new RunLog();
    for (let k = 0; k < 60 * 4; k++) { const q = quantize({ x: 0, y: -1, steer: true }); one.step(q); live.step(q); }
    expect(roomAt(live.halls as HallsMap, live.player.x, live.player.y)).not.toBe(0);
    replayRun(again, one.ops, { op: 0, done: 0 });
    expect([again.player.x, again.player.y]).toEqual([live.player.x, live.player.y]);
  });
});
