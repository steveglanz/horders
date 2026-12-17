import { describe, expect, it } from 'vitest';
import { World, KILN_V2 } from '../sim/world';
import { KilnHint, KILN_HINT, blowOnHer, kilnShut } from '../client/kilnhint';
import type { SimEvent } from '../sim/world';

/** Batch 8 fix 9a: in the kiln stage a blow on the Kiln Mother floats "No effect: break the bellows" (client only). */
type Q = { spawn(kind: string, x: number, y: number): number; runBoss(i: number, dt: number): void; kmStart(): void; bossIndex: number; bossSpawned: boolean };

const KEEP = new Set(['kilnMother', 'kilnBellows', 'ashling']);
const one = (w: World) => { for (const e of w.enemies) if (e.alive && !KEEP.has(e.kind)) e.alive = false; w.player.hp = w.player.maxHp; w.step({ x: 0, y: 0 }); };

function inKiln(): { w: World; b: number } {
  const w = new World({ seed: 3, dungeon: 'kiln', tier: 2, omens: [], cls: 'emberwright' });
  const q = w as unknown as Q;
  for (const e of w.enemies) e.alive = false;
  w.player.x = 300; w.player.y = 0;
  const b = q.spawn('kilnMother', 0, 0);
  q.bossIndex = b; q.bossSpawned = true;
  w.bossVariant = 'cataclysm';
  q.kmStart();
  w.enemies[b].hp = w.enemies[b].maxHp * (KILN_V2.stage2At - 0.01);
  q.runBoss(b, 0.01);
  for (let k = 0; k < 30 * 30 && !w.kmInKiln; k++) one(w);
  expect(w.kmInKiln).toBe(true);
  return { w, b };
}

/** Fires one hero shot straight at her from 60 units east, as the sim's orbs fly. */
function shoot(w: World, b: number): void {
  const e = w.enemies[b];
  const o = w.orbs.find((x) => !x.alive)!;
  Object.assign(o, { alive: true, x: e.x + 60, y: e.y, px: e.x + 60, py: e.y, vx: -330, vy: 0, life: 1.6, target: -1, dmg: 50, owner: 0, pierce: 0, lastHit: -1 });
}

describe('kiln stage hint', () => {
  it('a shot that ends on her in the kiln floats the line over your hero, her health unchanged', () => {
    const { w, b } = inKiln();
    const hint = new KilnHint();
    const hp = w.enemies[b].hp;
    shoot(w, b);
    let at: { x: number; y: number } | null = null;
    for (let k = 0; k < 30 && !at; k++) { one(w); at = hint.step(w, w.events) ?? at; }
    expect(at).not.toBeNull();
    expect(at!.x).toBeCloseTo(w.player.x, 0);
    expect(w.enemies[b].hp).toBe(hp);
  });

  it('floats at most once a second', () => {
    const { w, b } = inKiln();
    const hint = new KilnHint();
    let n = 0;
    for (let k = 0; k < 60; k++) { if (k % 3 === 0) shoot(w, b); one(w); if (hint.step(w, w.events)) n++; }
    // 2 s of shots every 0.1 s: 2 floats, never 20.
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(2 / KILN_HINT.every + 1);
  });

  it('says nothing outside stage 2', () => {
    const w = new World({ seed: 3, dungeon: 'kiln', tier: 2, omens: [], cls: 'emberwright' });
    expect(kilnShut(w)).toBeNull();
    expect(new KilnHint().step(w, [{ type: 'swing', x: 0, y: 0, angle: 0, r: 1e4, arc: 7, spin: true } as SimEvent])).toBeNull();
  });

  it('reads swings, ability rings, lobs and cannon lines that reach her, and not ones that miss', () => {
    const s = { x: 0, y: 0, r: 42 };
    const swing = (x: number, angle: number) => ({ type: 'swing', x, y: 0, angle, r: 60, arc: 1.6, spin: false }) as SimEvent;
    expect(blowOnHer(swing(90, Math.PI), s)).toBe(true); // east of her, facing west
    expect(blowOnHer(swing(90, 0), s)).toBe(false); // facing away
    expect(blowOnHer(swing(300, Math.PI), s)).toBe(false); // too far
    expect(blowOnHer({ type: 'ability', slot: 0, x: 120, y: 0, angle: 0, r: 80 } as SimEvent, s)).toBe(true);
    expect(blowOnHer({ type: 'ability', slot: 0, x: 400, y: 0, angle: 0, r: 80 } as SimEvent, s)).toBe(false);
    expect(blowOnHer({ type: 'lob', x1: 300, y1: 0, x2: 20, y2: 10 } as SimEvent, s)).toBe(true);
    expect(blowOnHer({ type: 'cannon', x1: 300, y1: 0, x2: -300, y2: 30 } as SimEvent, s)).toBe(true);
    expect(blowOnHer({ type: 'cannon', x1: 300, y1: 200, x2: -300, y2: 200 } as SimEvent, s)).toBe(false);
  });
});
