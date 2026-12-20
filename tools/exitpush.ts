/**
 * Batch 16 step 5zn (20 Dec panel: co-op duo Flue t12, survivors fan Ashvents t9, "move up does nothing" under a party
 * room's top wall, its way out up and off to one side). From every spot of each main-path room (30-unit grid, a hero's
 * width from the walls), a hero holds the stick one way, moving as World.updatePlayer does (8-unit steps, clampHalls
 * with PLAYER_RADIUS, then World.doorAssist's slide), and must reach the next main-path room within 1200 steps.
 *   PUSH=up      hold up (north, the way every main path runs; what the testers did)
 *   PUSH=line    hold the straight line to the next room's centre
 *   PUSH=arrow   hold the way the edge arrow points (arrowWay with its memo, as client/hallsview.ts drawArrow)
 *   ASSIST=0     without the slide (main before 5zn)
 * Stops are sorted by what held the hero: wall (the room's wall), pillar (a cross's pillar or a ring's island, which
 * the arrow walks round), mouth (a doorway's edge), corridor.
 *
 *   npx tsx tools/exitpush.ts                 (DUNGEONS=ashvents,flue N=40: group maps share one generator, Hammerdeep and
 *                                             the Pressworks roll Ashvents' maps; raids share Flue's; SHOW=wall prints stops)
 */
import { World, PLAYER_RADIUS } from '../sim/world';
import { ArrowMemo, DOOR_ASSIST, HallsMap, arrowWay, clampHalls, corridorAt, doorAssist, inside, mainRooms, roomAt } from '../sim/halls';

const DUNGEONS = (process.env.DUNGEONS ?? 'ashvents,flue').split(','), N = Number(process.env.N ?? 40), TIER = Number(process.env.TIER ?? 12);
const ASSIST = process.env.ASSIST !== '0', PUSH = process.env.PUSH ?? 'up';
let failed = 0;
for (const dg of DUNGEONS) {
  let st = 0, bad = 0, shown = 0;
  const seeds = new Set<number>(), why: Record<string, number> = {};
  for (let seed = 1; seed <= N; seed++) {
    const w = new World({
      seed, dungeon: dg, tier: TIER, cls: 'emberwright', halls: true, heroLevel: 12, unlockLevel: 12,
      party: [{ cls: 'bulwark', name: 'b' }, { cls: 'lumen', name: 'l' }, { cls: 'duskblade', name: 'd' }], partySize: 4, fillBots: 3,
    } as never);
    const m = w.halls as HallsMap, main = mainRooms(m);
    for (let g = 1; g < main.length; g++) {
      const prev = main[g - 1], pr = m.rooms[prev], gr = m.rooms[main[g]];
      const goal = { x: gr.x, y: gr.y };
      for (let x = pr.x - pr.r; x <= pr.x + pr.r; x += 30) for (let y = pr.y - pr.r; y <= pr.y + pr.r; y += 30) {
        if (!inside(m, x, y, PLAYER_RADIUS) || roomAt(m, x, y) !== prev) continue;
        st++;
        const o = { x, y }, memo: ArrowMemo = { x: NaN, y: NaN, gx: NaN, gy: NaN };
        let ok = false, slide: number | undefined;
        for (let k = 0; k < 1200; k++) {
          if (roomAt(m, o.x, o.y) === main[g]) { ok = true; break; }
          let ux = 0, uy = -1;
          if (PUSH !== 'up') {
            const t = PUSH === 'arrow' ? arrowWay(m, o.x, o.y, goal, memo) : goal;
            const d = Math.hypot(t.x - o.x, t.y - o.y) || 1;
            ux = (t.x - o.x) / d; uy = (t.y - o.y) / d;
          }
          const bx = o.x, by = o.y;
          o.x += ux * 8; o.y += uy * 8;
          clampHalls(m, o, PLAYER_RADIUS);
          if (!ASSIST) continue;
          // World.doorAssist, step for step.
          const head = ((o.x - bx) * ux + (o.y - by) * uy) / 8, ang = Math.atan2(uy, ux);
          const held = slide !== undefined && Math.abs(Math.atan2(Math.sin(slide - ang), Math.cos(slide - ang))) < DOOR_ASSIST.hold;
          slide = undefined;
          if (head >= (held ? DOOR_ASSIST.touch : DOOR_ASSIST.blocked)) continue;
          const s = doorAssist(m, o.x, o.y, ux, uy);
          if (!s) continue;
          o.x = bx + s.x * 8; o.y = by + s.y * 8;
          clampHalls(m, o, PLAYER_RADIUS);
          slide = ang;
        }
        if (ok) continue;
        const rm = m.rooms[roomAt(m, o.x, o.y)];
        const hole = rm?.holes?.some((h) => ('c' in h ? Math.hypot(o.x - h.c[0], o.y - h.c[1]) - h.c[2] : Math.max(Math.abs(o.x - h.b[0]) - h.b[2], Math.abs(o.y - h.b[1]) - h.b[3])) < PLAYER_RADIUS + 3);
        const c = !rm ? 'corridor' : hole ? 'pillar' : corridorAt(m, o.x, o.y, -PLAYER_RADIUS - 3) >= 0 ? 'mouth' : 'wall';
        why[c] = (why[c] ?? 0) + 1;
        bad++; seeds.add(seed);
        if (c === process.env.SHOW && shown++ < 8) console.log(`  ${c}: ${dg} seed ${seed} ${pr.id} (${pr.shape}) -> ${gr.id}: from (${x | 0}, ${y | 0}) stopped at (${o.x | 0}, ${o.y | 0})`);
      }
    }
  }
  const walls = (why.wall ?? 0) + (why.mouth ?? 0);
  if (walls) failed++;
  console.log(`${dg} t${TIER} push=${PUSH} assist=${ASSIST}: ${st - bad}/${st} reach the next room; stopped on ${seeds.size}/${N} seeds`, why, walls ? 'FAIL (stopped at a wall)' : 'pass');
}
console.log(failed ? `FAIL: ${failed} place(s) leave a hero stopped at a wall` : 'ALL PASS: no hero stopped at a room wall (pillars are walked round)');
process.exit(failed ? 1 : 0);
