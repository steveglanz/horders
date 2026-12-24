/**
 * Batch 18 step 2 (23 Dec 2026): where a room's standing prop goes when it belongs at the wall (SOLID `wall`): against the
 * far wall, as near the middle of it as the doorways and the wall's own props (themeSpots) leave room for.
 */
import { roomGap, type HallsMap } from '../../sim/halls';
import { hallsGrates } from '../hallsgrates';
import { PROP_SCALE, themeOf, themeSpots } from '../hallsthemes';

/** Half the prop's depth as a share of its side: how close to the wall its middle can stand. */
const DEEP = 0.34;
/** The most half its side comes to (world units): in the largest rooms an anvil stood three heroes tall. */
const BIGGEST = 100;
/** Where a room's prop stands (world units), half its side, and its turn into the room (rad, 0 = facing the camera). */
export interface WallSpot { x: number; y: number; half: number; turn: number }

/** `null`: no prop (the boss door's alcove, or a room whose wall has no free stretch). */
export function wallSpot(m: HallsMap, i: number, corridor: number, doorRoom: number): WallSpot | null {
  if (i === doorRoom) return null;
  const rm = m.rooms[i], doors = hallsGrates(m, corridor, doorRoom).filter((g) => g.room === i);
  const props = themeSpots(m, i, corridor / 2, doorRoom), pr = 40 * PROP_SCALE[themeOf(m, i).id];
  let best: (WallSpot & { score: number }) | null = null;
  for (const half of [0.34, 0.28, 0.22].map((k) => Math.min(rm.r * k, BIGGEST))) {
    for (let k = 0; k <= 24; k++) {
      // North first, then a step either side in turn, as far as 1.2 rad round (never the near wall).
      const a = Math.ceil(k / 2) * 0.1 * (k % 2 ? 1 : -1), dx = Math.sin(a), dy = -Math.cos(a);
      let t = rm.r * 1.5; while (t > 0 && roomGap(rm, rm.x + dx * t, rm.y + dy * t) < half * 2 * DEEP) t -= 6;
      if (t < half * 1.3) continue; // a room so shallow there is only its middle
      const x = rm.x + dx * t, y = rm.y + dy * t;
      const door = Math.min(...doors.map((g) => Math.hypot(g.x - x, g.y - y) - g.hw), Infinity) - half;
      const prop = Math.min(...props.map((p) => Math.hypot(p.x - x, p.y - y)), Infinity) - half - pr;
      const score = Math.min(door, prop, 0);
      if (door < -half * 0.25) continue; // never across a doorway
      if (!best || score > best.score) best = { x, y, half, turn: -a * 0.5, score };
      if (score === 0) return best;
    }
  }
  return best;
}
