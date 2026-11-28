import { describe, expect, it } from 'vitest';
import { World, TICK, FOE_SWING } from '../sim/world';
import { dangerAt } from '../client/hd2d/danger';

type Spawner = { spawn(kind: string, x: number, y: number): number };

/** A solo Kiln run stepped until its first fight is in, the hero unhurt and standing still. */
function kiln(): World {
  const w = new World({ seed: 3, dungeon: 'kiln', tier: 2, omens: [], cls: 'bulwark', invulnerable: true });
  for (let n = 0; n < 20 / TICK && w.tick < 60; n++) w.step({ x: 0, y: 0 });
  for (const e of w.enemies) e.alive = false;
  return w;
}

describe('danger ring (client/hd2d/danger.ts): red when a hit will land on your hero', () => {
  it('a foe winding up a swing at you lights it, and it climbs to 1 as the swing lands', () => {
    const w = kiln(), p = w.player;
    (w as unknown as Spawner).spawn('cinderhound', p.x, p.y - 30);
    const e = w.enemies.find((q) => q.alive)!;
    let seen = 0, last = 0;
    for (let n = 0; n < 4 / TICK; n++) {
      e.x = p.x; e.y = p.y - 30; // keep it beside the hero
      w.step({ x: 0, y: 0 });
      if (e.swingT > 0) { const d = dangerAt(p, w.enemies, w.telegraphs); expect(d).toBeGreaterThan(0); expect(d).toBeGreaterThanOrEqual(last - 1e-9); last = d; seen++; }
      else last = 0;
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('stays dark for a swing aimed elsewhere, or once you step out of reach', () => {
    const w = kiln(), p = w.player;
    const foe = { alive: true, x: p.x, y: p.y - 30, swingT: FOE_SWING.wind / 2, swingA: -Math.PI / 2, def: { radius: 10, rank: 'normal' } };
    expect(dangerAt(p, [foe], [])).toBe(0); // swinging away from you
    foe.swingA = Math.PI / 2;
    expect(dangerAt(p, [foe], [])).toBeCloseTo(0.5, 6);
    expect(dangerAt({ x: p.x, y: p.y + 40 }, [foe], [])).toBe(0); // stepped back past its reach
  });

  it('hit marks light it while you stand in them; soak circles never do', () => {
    const p = { x: 0, y: 0 };
    const mark = { alive: true, shape: 'circle' as const, kind: 'hit', x: 50, y: 0, r: 60, angle: 0, arc: 0, t: 1, dur: 2, dmg: 30 };
    expect(dangerAt(p, [], [mark])).toBeCloseTo(0.5, 6);
    expect(dangerAt({ x: 120, y: 0 }, [], [mark])).toBe(0);
    expect(dangerAt(p, [], [{ ...mark, kind: 'soak' }])).toBe(0);
    const cone = { ...mark, shape: 'cone' as const, x: -100, angle: 0, arc: 0.5, r: 200 };
    expect(dangerAt(p, [], [cone])).toBeCloseTo(0.5, 6);
    expect(dangerAt(p, [], [{ ...cone, angle: Math.PI }])).toBe(0);
  });
});
