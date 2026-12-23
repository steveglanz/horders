/**
 * The Kiln run's two doors in words (batch 16 step 5zzzza; 5zzzt veteran: "Hard: extra rare loot · Easy: ... does not say
 * which door is which"). A run starts midway between the two doors (sim/halls.ts hallsStart, step 5zzzzc), so the line says
 * which side each is on; should it only come up inside a door, it says which one and where the other is. Kept free of the
 * DOM so tests can check it. Words open to Steve's veto.
 */
import { corridorEnds, roomAt, type HallsMap } from '../sim/halls';

/** `at`: the door whose corridor the hero stands in, if any. `gives`: what the easy door holds ("Carry the ember"). */
export function forkLine(hardX: number, easyX: number, at: 'hard' | 'easy' | undefined, gives: string): { title: string; sub: string } {
  const hard = 'extra rare loot', easy = `${gives} + a Spark`;
  if (at) {
    const here = at === 'hard' ? hard : easy, there = at === 'hard' ? easy : hard;
    const side = (at === 'hard' ? easyX < hardX : hardX < easyX) ? 'left' : 'right';
    return {
      title: `Two doors: this is ${at === 'hard' ? 'Hard' : 'Easy'}`,
      sub: `${here[0].toUpperCase()}${here.slice(1)} · ${at === 'hard' ? 'Easy' : 'Hard'} is back and ${side}: ${there}`,
    };
  }
  const h = `Hard: ${hard}`, e = `Easy: ${easy}`;
  return { title: 'Two doors: pick one', sub: hardX < easyX ? `Left is ${h}\nRight is ${e}` : `Left is ${e}\nRight is ${h}` };
}

/**
 * Batch 16 step 5zzzzc: whether a hero at (x, y) stands before the two doors with neither taken. The gold way-on arrow
 * waits then: it follows the hard door's path, so it said "go right" under "Two doors: pick one". Off in a side room, or
 * across the entrance from the doors, it shows the way as before.
 */
export function atFork(m: HallsMap, x: number, y: number): boolean {
  const doors = m.packs.filter((p) => p.fork && p.state === 'asleep' && !p.skipped);
  if (doors.length !== 2 || roomAt(m, x, y) !== 0) return false;
  return doors.every((p) => {
    const c = m.corridors.find((q) => q.a === 0 && q.b === p.room);
    if (!c) return false;
    const e = corridorEnds(m, c);
    return Math.hypot(e.x1 - x, e.y1 - y) < 480;
  });
}
