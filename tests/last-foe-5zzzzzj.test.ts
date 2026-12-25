import { describe, expect, it } from 'vitest';
import { LAST_FOE, World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { ENEMIES } from '../sim/content/enemies';

// Batch 16 step 5zzzzzj (docs/design/fight-danger.md): a room's last big foe, alone for LAST_FOE.after s with most of its
// health, cracks: it takes more damage and strikes sooner, so the room doesn't end on a long chew.

/** Plays to the first room with a big foe in it, then leaves only that foe standing. */
function room(o: object = {}): { w: World; i: number } {
  const w = new World({ seed: 4, dungeon: 'coldmarrow', tier: 4, cls: 'emberwright', halls: true, heroLevel: 6, ...o } as never);
  w.player.maxHp = w.player.hp = 1e7;
  const find = () => w.enemies.findIndex((e) => e.alive && !e.def.stationary && e.def.rank === 'elite');
  for (let t = 0; t < 30 * 200 && (find() < 0 || w.state === 'draft'); t++) {
    if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
    w.step(botInput(w, 1));
  }
  const i = find();
  expect(i).toBeGreaterThanOrEqual(0);
  return { w, i };
}
const alone = (w: World, i: number) => { w.enemies.forEach((e, k) => { if (e.alive && k !== i) (w as never as { despawn(k: number): void }).despawn(k); }); };
/** Steps `s` seconds with the hero holding still and foe i kept at `share` of its health; returns the crack events. */
function wait(w: World, i: number, s: number, share = 1): number {
  let n = 0;
  for (let t = 0; t < 30 * s; t++) {
    const e = w.enemies[i];
    e.hp = e.maxHp * share;
    w.step({ x: 0, y: 0 } as never);
    n += w.events.filter((ev) => ev.type === 'lastCrack').length;
  }
  return n;
}
const hit = (w: World, i: number): number => {
  const e = w.enemies[i];
  e.hp = e.maxHp; e.ward = 0;
  (w as never as { damageEnemy(i: number, a: number, c: boolean, s: boolean): void }).damageEnemy(i, 10, false, true);
  return e.maxHp - e.hp;
};

describe("a room's last big foe (5zzzzzj)", () => {
  it('cracks once, after its wait, and then takes more damage, a named foe the most', () => {
    const { w, i } = room();
    alone(w, i);
    const before = hit(w, i);
    expect(wait(w, i, LAST_FOE.after - 0.3)).toBe(0);
    expect(w.enemies[i].cracked).toBe(false);
    expect(wait(w, i, 3)).toBe(1);
    expect(w.enemies[i].cracked).toBe(true);
    w.enemies[i].named = -1;
    expect(hit(w, i) / before).toBeCloseTo(LAST_FOE.taken, 1);
    w.enemies[i].named = 0;
    expect(hit(w, i) / before).toBeCloseTo(LAST_FOE.named, 1);
  });
  it('leaves a foe with company, a small foe and one nearly down alone', () => {
    const a = room();
    expect(a.w.aliveEnemies).toBeGreaterThan(1);
    for (const e of a.w.enemies) if (e.alive) { e.maxHp = 1e8; e.hp = 1e8; }
    expect(wait(a.w, a.i, 4)).toBe(0);
    const b = room();
    b.w.enemies[b.i].def = ENEMIES.cinderhound;
    alone(b.w, b.i);
    expect(wait(b.w, b.i, 4)).toBe(0);
    const c = room();
    alone(c.w, c.i);
    expect(wait(c.w, c.i, 4, LAST_FOE.from - 0.05)).toBe(0);
  });
  it('covers the Kiln Taster, a rare', () => {
    expect(ENEMIES.ashmaw.rank).toBe('rare');
    const { w, i } = room();
    w.enemies[i].def = ENEMIES.ashmaw;
    alone(w, i);
    expect(wait(w, i, 3)).toBe(1);
  });
  it('leaves the first delve as it was', () => {
    const { w, i } = room({ dungeon: 'kiln', tier: 1, heroLevel: 1, runsDone: 0, firstDelve: true });
    alone(w, i);
    expect(wait(w, i, 3)).toBe(0);
  });
});
