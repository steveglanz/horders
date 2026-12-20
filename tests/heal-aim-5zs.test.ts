import { describe, expect, it } from 'vitest';
import { World, HEAL_AIM, type Input } from '../sim/world';
import { RunLog, quantize, replayRun, stepInputs } from '../sim/runlog';

// Batch 16 step 5zs part 2: the healer taps a party row to aim her next heal at that friend (HEAL_AIM).
type Inner = { radiantBurst(): void; use(i: number): void; rebuildHash(): void };

/** A Lumen (hero 0) and a half-health ally (hero 1) `dist` to her right, no foes. */
function pair(dist: number, cls: 'lumen' | 'emberwright' = 'lumen') {
  const w = new World({ seed: 4, cls, party: [{ cls: 'bulwark' }] });
  const inner = w as unknown as Inner;
  for (const e of w.enemies) e.alive = false;
  inner.use(0);
  const tank = w.heroes[1].player;
  tank.x = w.player.x + dist;
  tank.y = w.player.y;
  tank.hp = tank.maxHp * 0.5;
  inner.rebuildHash();
  return { w, inner, tank };
}

const still: Input = { x: 0, y: 0 };

describe('heal aim (batch 16 step 5zs part 2)', () => {
  it("a tapped row aims the Lumen's next Radiant Burst at that friend, beyond the burst, then the aim is spent", () => {
    const { w, inner, tank } = pair(w0BurstPlus());
    w.step([{ ...still, aim: 1 }, still]);
    expect(w.player.healAim).toBe(1);
    const hp0 = tank.hp;
    inner.radiantBurst();
    expect(tank.hp).toBeCloseTo(hp0 + tank.maxHp * HEAL_AIM.share, 5);
    expect(w.player.healAim).toBeUndefined();
    expect(w.events.some((e) => e.type === 'aimHeal' && e.hero === 1)).toBe(true);
    // Spent: the next burst does not reach them.
    const hp1 = tank.hp;
    inner.radiantBurst();
    expect(tank.hp).toBe(hp1);
  });

  it('without an aim a friend beyond the burst gets nothing', () => {
    const { inner, tank } = pair(w0BurstPlus());
    const hp0 = tank.hp;
    inner.radiantBurst();
    expect(tank.hp).toBe(hp0);
  });

  it('the aim waits while the friend is full or out of reach, and goes when they go down or the row is tapped again', () => {
    const full = pair(w0BurstPlus());
    full.w.step([{ ...still, aim: 1 }, still]);
    full.tank.hp = full.tank.maxHp;
    full.inner.radiantBurst();
    expect(full.w.player.healAim).toBe(1);

    const far = pair(5000);
    far.w.step([{ ...still, aim: 1 }, still]);
    const hp0 = far.tank.hp;
    far.inner.radiantBurst();
    expect(far.tank.hp).toBe(hp0);
    expect(far.w.player.healAim).toBe(1);

    const off = pair(w0BurstPlus());
    off.w.step([{ ...still, aim: 1 }, still]);
    off.w.step([{ ...still, aim: -1 }, still]);
    expect(off.w.player.healAim).toBeUndefined();

    const down = pair(w0BurstPlus());
    down.w.step([{ ...still, aim: 1 }, still]);
    down.tank.hp = 0;
    down.inner.radiantBurst();
    expect(down.w.player.healAim).toBeUndefined();
  });

  it('only the Lumen aims, and never at herself', () => {
    const ember = pair(100, 'emberwright');
    ember.w.step([{ ...still, aim: 1 }, still]);
    expect(ember.w.player.healAim).toBeUndefined();
    const self = pair(100);
    self.w.step([{ ...still, aim: 0 }, still]);
    expect(self.w.player.healAim).toBeUndefined();
  });

  it('a run log keeps the tap, so a paused party run replays to the same state', () => {
    expect(quantize({ x: 0.123, y: 0, aim: 2 }).aim).toBe(2);
    const opts = { seed: 9, cls: 'lumen' as const, party: [{ cls: 'bulwark' as const }] };
    const a = new World(opts);
    const log = new RunLog();
    const inputs: Input[] = [{ x: 1, y: 0 }, { x: 1, y: 0, aim: 1 }, { x: 0, y: 1 }, { x: 0, y: 1, aim: -1 }, { x: 0, y: 1, aim: 1 }];
    for (const i of inputs) {
      const q = quantize(i);
      log.step(q);
      a.step(stepInputs(a, q));
    }
    expect(a.player.healAim).toBe(1);
    expect(log.ops.map((o) => o[3] >> 8)).toEqual([0, 3, 0, 1, 3]);
    const b = new World(opts);
    replayRun(b, log.ops, { op: 0, done: 0 });
    expect(b.player.healAim).toBe(1);
    expect(b.hash()).toBe(a.hash());
  });
});

function w0BurstPlus(): number {
  return new World({ seed: 4, cls: 'lumen', party: [{ cls: 'bulwark' }] }).burstRadius + 80;
}
