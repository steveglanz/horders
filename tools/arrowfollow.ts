/**
 * Batch 16 step 5n (20 Dec panel, new player: "the goal arrow points the straight line to the door, not along the
 * corridor", 2 of 3 corridors). On the opening's map (Kiln tier 1, firstDelve), for every main-path goal the arrow can
 * show (arrowGoal: the next main room past the furthest seen), every walkable spot on a 40-unit grid that is in a
 * corridor or a room behind the goal is a start. From each start a walker holds the stick the way the arrow points
 * (arrowWay with its memo, as client/hallsview.ts drawArrow) in 8-unit steps; it must reach the goal room within 16000 units.
 * Also counts the starts where the arrow is NOT the straight line to the goal (it bends along the way).
 *
 *   npx tsx tools/arrowfollow.ts            (seed 1: the opening's map is the same on every seed; SEEDS=1,2; exits 1 if any walker doesn't arrive)
 */
import { World } from '../sim/world';
import { arrowWay, ArrowMemo, HallsMap, inside, mainRooms, roomAt, corridorAt } from '../sim/halls';

const SEEDS = (process.env.SEEDS ?? '1').split(',').map(Number);
let bad = 0, total = 0, bent = 0;
for (const seed of SEEDS) {
  const w = new World({ seed, dungeon: 'kiln', tier: 1, cls: 'emberwright', firstDelve: true, halls: true, unlockLevel: 1 });
  const m = w.halls as HallsMap;
  const main = mainRooms(m);
  let sb = 0, st = 0, sbent = 0;
  for (let g = 1; g < main.length; g++) {
    const gr = m.rooms[main[g]];
    const goal = { x: gr.x, y: gr.y };
    const behind = new Set(main.slice(0, g));
    for (let x = -3000; x <= 3000; x += 40) for (let y = -6000; y <= 1000; y += 40) {
      if (!inside(m, x, y, 14)) continue;
      const r = roomAt(m, x, y);
      if (r >= 0 && !behind.has(r)) continue; // a corridor, or a room already walked
      if (r < 0 && corridorAt(m, x, y) < 0) continue;
      st++;
      const memo: ArrowMemo = { x: NaN, y: NaN, gx: NaN, gy: NaN };
      const wp0 = arrowWay(m, x, y, goal, memo);
      const a = Math.atan2(wp0.y - y, wp0.x - x), s = Math.atan2(goal.y - y, goal.x - x);
      if (Math.abs(Math.atan2(Math.sin(a - s), Math.cos(a - s))) > 0.35) sbent++;
      let px = x, py = y, ok = false;
      for (let k = 0; k < 2000; k++) {
        if (roomAt(m, px, py) === main[g]) { ok = true; break; }
        const wp = arrowWay(m, px, py, goal, memo);
        const d = Math.hypot(wp.x - px, wp.y - py) || 1;
        const nx = px + ((wp.x - px) / d) * 8, ny = py + ((wp.y - py) / d) * 8;
        if (!inside(m, nx, ny, 0)) break; // the arrow walked the hero into a wall
        px = nx; py = ny;
      }
      if (!ok) { sb++; if (sb <= 3) console.log(`  seed ${seed} goal ${gr.id}: from (${x}, ${y}) the arrow walker stopped at (${Math.round(px)}, ${Math.round(py)})`); }
    }
  }
  console.log(`seed ${seed}: ${st - sb}/${st} starts reach the goal by the arrow; arrow bends off the straight line at ${sbent}`);
  bad += sb; total += st; bent += sbent;
}
console.log(`${bad ? 'FAIL' : 'ALL PASS'}: ${total - bad}/${total} arrive; arrow not the straight line at ${bent}/${total} starts`);
process.exit(bad ? 1 : 0);
