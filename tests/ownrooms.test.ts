import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { BOT_WALK_STEP, OWN_ROOMS, OwnShape, WAY_NONE, WayMemo, clampHalls, corridorAt, genFaults, genHalls, HALLS, hallsStart, layoutFrame, hallsWay, roomAt, roomGap } from '../sim/halls';
import { botChoose, botInput } from '../sim/bot';
import { inRoom } from '../client/hallsshape';
import type { DungeonId } from '../sim/content/dungeon';

// Batch 18 step 4: each place opens on a room shape of its own (OWN_ROOMS), and its first fight room rolls from two.
const PLACES = Object.keys(OWN_ROOMS) as DungeonId[];

describe('each place\'s own opening room', () => {
  it('no two places open on the same shape', () => {
    const shapes = PLACES.map((d) => OWN_ROOMS[d]!.entrance);
    expect(new Set(shapes).size).toBe(PLACES.length);
    expect(shapes).not.toContain('round');
  });

  it('every seed opens on the place\'s shape, passes the checker without the template, and rolls both first fight rooms', () => {
    for (const d of PLACES) {
      const first = new Set<string>();
      for (let seed = 1; seed <= 100; seed++) {
        const g = genHalls(seed, d);
        expect(g.tries, `${d} ${seed}`).toBeGreaterThanOrEqual(0);
        expect(genFaults(g), `${d} ${seed}`).toEqual([]);
        expect(g.rooms[0].shape, `${d} ${seed}`).toBe(OWN_ROOMS[d]!.entrance);
        first.add(g.rooms.find((r) => r.id === 'R3')!.shape!);
      }
      expect([...first].sort(), d).toEqual([...OWN_ROOMS[d]!.first].sort());
    }
  });

  it('the drawn outline is the floor the sim walks', () => {
    for (const d of PLACES) for (let seed = 1; seed <= 6; seed++) for (const rm of genHalls(seed, d).rooms) {
      for (let x = rm.x - rm.r; x <= rm.x + rm.r; x += 23) for (let y = rm.y - rm.r; y <= rm.y + rm.r; y += 23) {
        const g = roomGap(rm, x, y);
        // The outline of a curved wall is drawn in straight pieces, so leave a hair at the wall.
        if (Math.abs(g) > 6) expect(inRoom(rm.edge!, x, y), `${d} ${seed} ${rm.id} ${rm.shape} ${Math.round(x - rm.x)},${Math.round(y - rm.y)}`).toBe(g > 0);
      }
    }
  });

  it('a run starts in the opening room or its way out', () => {
    for (const d of PLACES) for (let seed = 1; seed <= 20; seed++) {
      const m = new World({ seed, dungeon: d, tier: 10, cls: 'emberwright', halls: true }).halls!;
      const s = hallsStart(m);
      expect(roomAt(m, s.x, s.y) === 0 || corridorAt(m, s.x, s.y) === 0, `${d} ${seed}`).toBe(true);
    }
  });

  it('a Glarewell fight in the cut lens room stands its pillars on the floor, clear of the doorways', () => {
    let met = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const w = new World({ seed, dungeon: 'glarewell', tier: 7, cls: 'emberwright', halls: true, heroLevel: 20 });
      const m = w.halls!, p = m.packs.find((q) => m.rooms[q.room].id === 'R3')!, rm = m.rooms[p.room];
      if (rm.shape !== 'facet') continue;
      w.step({ x: 0, y: 0 });
      while (w.state === 'draft') w.choose(botChoose(w));
      Object.assign(w.player, { x: p.x, y: p.y, px: p.x, py: p.y });
      for (let j = 0; j < 30 && p.state === 'asleep'; j++) w.step({ x: 0, y: 0 });
      expect(p.state, `${seed}`).not.toBe('asleep');
      const f = layoutFrame(rm);
      expect([w.lightX, w.lightY]).toEqual([f.x, f.y]);
      expect(w.pillars.length, `${seed}`).toBe(4);
      const doors = m.corridors.flatMap((c) => (c.a === p.room ? [[c.ax!, c.ay!]] : c.b === p.room ? [[c.bx!, c.by!]] : []));
      for (const c of w.pillars) {
        expect(roomGap(rm, c.x, c.y)).toBeGreaterThanOrEqual(c.r + 20);
        for (const [x, y] of doors) expect(Math.hypot(x - c.x, y - c.y)).toBeGreaterThan(HALLS.corridor / 2 + c.r + 40);
      }
      met++;
    }
    expect(met).toBeGreaterThan(5);
  });

  it('every room has a look, and a bot walks each place\'s map to the boss', () => {
    for (const d of PLACES) for (const seed of [1, 2]) {
      const w = new World({ seed, dungeon: d, tier: 10, cls: 'bulwark', halls: true, heroLevel: 20, invulnerable: true });
      for (const rm of w.halls!.rooms) expect(rm.theme, `${d} ${seed} ${rm.id}`).toBeTruthy();
      while (w.state !== 'ended' && w.hallsOn && w.time < 600) { if (w.state === 'draft') w.choose(botChoose(w)); else w.step(botInput(w)); }
      expect(w.hallsOn, `${d} ${seed}`).toBe(false);
    }
  }, 60000);

  it('nobody gets stuck: a foe walks from anywhere to anywhere in the new shapes', () => {
    const OWN: OwnShape[] = ['vats', 'facet', 'chapel', 'press', 'cave'];
    let walks = 0;
    const stuck: string[] = [];
    for (const d of PLACES) for (let seed = 1; seed <= 3; seed++) {
      const m = new World({ seed, dungeon: d, tier: 10, cls: 'emberwright', halls: true }).halls!;
      for (const rm of m.rooms) {
        if (!OWN.includes(rm.shape as OwnShape)) continue;
        const pts: [number, number][] = [];
        for (let x = rm.x - rm.r; x <= rm.x + rm.r; x += 190) for (let y = rm.y - rm.r; y <= rm.y + rm.r; y += 190) if (roomGap(rm, x, y) > 16) pts.push([x, y]);
        for (const from of pts) for (const to of pts) {
          if (from === to) continue;
          // The biggest foe in a room has radius 26.
          for (const r of [20, 26]) {
            const o = { x: from[0], y: from[1] }, memo: WayMemo = { to: WAY_NONE, r };
            clampHalls(m, o, r);
            let k = 0;
            for (; k < 350 && Math.hypot(to[0] - o.x, to[1] - o.y) > r + 30; k++) {
              const wp = hallsWay(m, o.x, o.y, to[0], to[1], BOT_WALK_STEP, false, memo);
              const dx = wp.x - o.x, dy = wp.y - o.y, l = Math.hypot(dx, dy) || 1;
              o.x += (dx / l) * Math.min(8, l);
              o.y += (dy / l) * Math.min(8, l);
              clampHalls(m, o, r);
            }
            walks++;
            if (k >= 350) stuck.push(`${d} ${seed} ${rm.id} ${rm.shape} r${r} ${from.map(Math.round)} -> ${to.map(Math.round)}`);
          }
        }
      }
    }
    expect(stuck).toEqual([]);
    expect(walks).toBeGreaterThan(1000);
  }, 60000);
});
