import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { quantize } from '../sim/runlog';
import { BOT_WALK_STEP, HALLS, WAY_NONE, WayMemo, clampHalls, hallsWay } from '../sim/halls';
import type { DungeonId } from '../sim/content/dungeon';
import { ownRoomsOff } from './ownroomsoff';

// The stuck spots below are on the maps of that day; tests/ownrooms.test.ts walks each place's own rooms.
ownRoomsOff();

// 23 Dec 2026: a 20-hour bot run hit a delve that never ended (Glarewell, a ring room): the last two foes shook on the
// spot between two ways round the island, and the bot stood shooting the island.
// The delve that truly never ended was another fault, in a cleared room: a bag lay right behind a pillar, and the bot
// changed its mind every tick about which side to pass it on.

const map = (seed: number, dungeon: DungeonId) =>
  new World({ seed, dungeon, tier: 15, cls: 'emberwright', halls: true, heroLevel: 20 }).halls!;

/** Walks a foe of radius `r` at a hero who stands still, `speed` units a tick; the ticks it took, or -1. */
function walk(m: ReturnType<typeof map>, from: [number, number], to: [number, number], r: number, speed: number, ticks: number, memo?: WayMemo): number {
  const o = { x: from[0], y: from[1] };
  for (let k = 0; k < ticks; k++) {
    if (Math.hypot(to[0] - o.x, to[1] - o.y) < 40) return k;
    const wp = hallsWay(m, o.x, o.y, to[0], to[1], BOT_WALK_STEP, false, memo);
    const dx = wp.x - o.x, dy = wp.y - o.y, l = Math.hypot(dx, dy) || 1;
    o.x += (dx / l) * Math.min(speed, l);
    o.y += (dy / l) * Math.min(speed, l);
    clampHalls(m, o, r);
  }
  return -1;
}

describe('nobody gets stuck on the way round a wall', () => {
  // [place, map seed, from, hero, foe radius]: walks that never arrived before the memo.
  const WALKS: [DungeonId, number, [number, number], [number, number], number][] = [
    ['glarewell', 3, [-906, -1057], [-51, -1732], 20],
    ['glarewell', 3, [-837, -1201], [-113, -1402], 20],
    ['wrackline', 7, [-1886, 231], [-1171, 300], 20],
    ['pressworks', 4, [1289, -711], [1241, -1479], 20],
    ['kiln', 1, [-1447, -1414], [-384, -1016], 20],
    ['kiln', 1, [-1312, -1505], [-724, -1127], 20],
  ];
  it('a foe reaches a hero who stands still', () => {
    for (const [place, seed, from, to, r] of WALKS) {
      const m = map(seed, place);
      expect(walk(m, from, to, r, 1.5, 3000, { to: WAY_NONE, r }), `${place} ${seed}`).toBeGreaterThan(0);
    }
  });

  it('an Emberwright bot walks round a sealed ring room\'s island instead of shooting it', () => {
    const w = new World({ seed: 378, dungeon: 'glarewell', tier: 15, cls: 'emberwright', halls: true, heroLevel: 20 });
    const m = w.halls!;
    const k = m.rooms.findIndex((rm) => rm.shape === 'ring' && rm.main && Math.abs(rm.y + 2535) < 2);
    expect(k).toBeGreaterThan(0);
    const pack = m.packs.find((p) => p.room === k)!;
    // Wake the room and let its grates drop.
    Object.assign(w.player, { x: -72, y: -2268, px: -72, py: -2268 });
    for (let t = 0; t < 90 && (m.rooms[k].lock ?? -1) < HALLS.lockDelay; t++) w.step({ x: 0, y: 0 });
    expect(pack.state).toBe('awake');
    expect(m.rooms[k].lock!).toBeGreaterThanOrEqual(HALLS.lockDelay);
    // Its last foe stands across the island.
    let last = -1;
    w.enemies.forEach((e, i) => { if (!e.alive) return; if (last < 0) last = i; else e.alive = false; });
    Object.assign(w.enemies[last], { x: -147, y: -2732, px: -147, py: -2732, castId: '' });
    for (const t of w.telegraphs) t.alive = false;
    Object.assign(w.player, { x: -72, y: -2268, px: -72, py: -2268 });
    const inp = botInput(w, 1);
    expect(Math.hypot(inp.x, inp.y)).toBeGreaterThan(0.5);
    // With the foe on its own side of the island it plants and shoots.
    Object.assign(w.enemies[last], { x: -300, y: -2300, px: -300, py: -2300 });
    const near = botInput(w, 1);
    expect(Math.hypot(near.x, near.y)).toBe(0);
  });

  // The spot of the endless delve itself.
  it('a bot fetches a bag that lies right behind a pillar', () => {
    const w = new World({ seed: 373, dungeon: 'glarewell', tier: 15, cls: 'emberwright', halls: true, heroLevel: 20 });
    w.step({ x: 0, y: 0 });
    while (w.state === 'draft') w.choose(botChoose(w));
    // One far pack still sleeps, so the boss does not start.
    w.halls!.packs.forEach((p, i) => { if (i) p.state = 'cleared'; });
    w.jar = null;
    w.stones = [];
    w.pillars = [{ x: -174, y: -2807, r: 26, cracked: false }];
    Object.assign(w.player, { x: -211, y: -2800, px: -211, py: -2800 });
    Object.assign(w.drops[0], { alive: true, x: -131, y: -2807, item: null });
    let t = 0;
    while (t < 300 && Math.hypot(w.player.x + 131, w.player.y + 2807) > 36) { w.step(quantize(botInput(w, 1))); t++; }
    expect(t).toBeLessThan(300);
  });
});
