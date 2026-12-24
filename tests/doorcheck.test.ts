import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { arrowWay, ArrowMemo, doorRoom, hallsWay, TWO_FIGHTS } from '../sim/halls';
import { DOOR_PLACES, doorFail, doorSeed } from '../tools/doorcheck';
import { ownRoomsOff } from './ownroomsoff';

/**
 * Batch 4 step 5 (roadmap.md, "Every boss door is easy to find"): tools/doorcheck.ts in `npm test`, so CI runs it.
 * From the door opening, the average bot and a hero following the room arrow reach the boss door inside 10 s, and a
 * hero walking straight at it gets there too, in the six launch places x 5 seeds, from where the hero stood and from 6
 * spots spread over the guard's room.
 */
describe('boss door: door opens to boss room (tools/doorcheck.ts)', () => {
  for (const p of DOOR_PLACES) {
    it(`${p.place} t${p.tier}, seeds 1-5`, () => {
      const fails: string[] = [];
      let walks = 0;
      for (let seed = 1; seed <= 5; seed++) {
        for (const r of doorSeed(p.place, p.tier, seed, p.hero)) {
          walks++;
          const f = doorFail(r);
          if (f) fails.push(f);
          // The check runs god-mode heroes, so every walk has a time: a missing one is a check that stopped measuring.
          if (r.secs === null && !f) fails.push(`${p.place} seed ${seed} ${r.walker}: no time (${r.why})`);
        }
      }
      expect(fails).toEqual([]);
      expect(walks).toBe(5 * 15);
    }, 120_000);
  }

  it('the arrow keeps its way point at a stone instead of swinging between two (Hammerdeep guard room, seed 1)', () => {
    // The stone this guards is on the Hammerdeep's full (four-fight) map; batch F step F5 made it two fights (TWO_FIGHTS).
    const at = TWO_FIGHTS.indexOf('hammerdeep');
    if (at >= 0) TWO_FIGHTS.splice(at, 1);
    let w: World;
    const back = ownRoomsOff(); // the stone's map is from before the Hammerdeep's own first rooms
    try { w = new World({ seed: 1, dungeon: 'hammerdeep', tier: 4, cls: 'emberwright', halls: true }); } finally { back(); if (at >= 0) TWO_FIGHTS.splice(at, 0, 'hammerdeep'); }
    const m = w.halls!;
    // Pressed on the stone at (-50, -4917): hallsWay's best nav point flips between two as the hero slides on it.
    const dr = m.rooms[doorRoom(m)];
    const goal = { x: dr.x, y: dr.y };
    const a = hallsWay(m, -17, -4885, goal.x, goal.y), b = hallsWay(m, -19, -4883, goal.x, goal.y);
    const memo: ArrowMemo = { x: 0, y: 0, gx: NaN, gy: NaN };
    const first = arrowWay(m, -17, -4885, goal, memo);
    const next = arrowWay(m, -19, -4883, goal, memo);
    expect(next).toEqual(first);
    // (and without the memo the two spots really do disagree, or this test guards nothing)
    expect(a.x !== b.x || a.y !== b.y).toBe(true);
  });
});
