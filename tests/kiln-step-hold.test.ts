import { describe, expect, it } from 'vitest';
import { World, KILN_V2, BOSS_FURY } from '../sim/world';

// Batch 16 step 5zo (5zl panel, min-maxer: the Kiln t15 boss died 6.5 s after engaging on the hour-10 hero). Her walk
// into the kiln starts on her next tick, but her 80% Crack skipped that tick, so a hero who took 40% in the 2 s reel
// killed her without a kiln stage. She now holds at her kiln step (KILN_V2.stage2At) until she is in the kiln.
function setup() {
  const w = new World({ seed: 3, dungeon: 'kiln', tier: 2, omens: [], cls: 'emberwright' });
  const q = w as unknown as { spawn(k: string, x: number, y: number): number; kmStart(): void; bossIndex: number; bossSpawned: boolean; damageEnemy(i: number, a: number, c: boolean): void; kmStage: number; furyCrackUntil: number };
  for (const e of w.enemies) e.alive = false;
  w.player.x = 400; w.player.y = 0;
  const b = q.spawn('kilnMother', 0, 0);
  q.bossIndex = b; q.bossSpawned = true;
  q.kmStart();
  const run = (s: number) => {
    for (let n = 0; n < Math.round(s * 30); n++) {
      for (const e of w.enemies) if (e.alive && e.kind !== 'kilnMother') e.alive = false;
      for (const t of w.telegraphs) t.alive = false;
      w.player.hp = w.player.maxHp;
      w.step({ x: 0, y: 0 });
    }
  };
  return { w, q, b, run };
}

describe('the Kiln Mother holds at her kiln step (5zo)', () => {
  it('a killing hit in stage 1 leaves her at the step, and she walks into the kiln next', () => {
    const { w, q, b, run } = setup();
    run(1);
    expect(q.kmStage).toBe(1);
    q.damageEnemy(b, 1e9, false);
    const e = w.enemies[b];
    expect(e.alive).toBe(true);
    expect(e.hp / e.maxHp).toBeCloseTo(KILN_V2.stage2At, 5);
    run(0.1);
    expect(q.kmStage).toBe(2);
  });

  it('her 80% reel does not skip the kiln: hits in the reel stop at the step', () => {
    const { w, q, b, run } = setup();
    run(1);
    const e = w.enemies[b];
    // Hits are cut on the way in, so hit until she passes 80% and Cracks.
    for (let k = 0; k < 100 && !(q.furyCrackUntil > w.time); k++) q.damageEnemy(b, e.maxHp * 0.02, false);
    expect(q.furyCrackUntil).toBeGreaterThan(w.time);
    expect(e.hp / e.maxHp).toBeGreaterThan(KILN_V2.stage2At);
    for (let k = 0; k < 40; k++) q.damageEnemy(b, e.maxHp * 0.1, false); // far more than her bar inside the 2 s reel
    expect(e.alive).toBe(true);
    expect(e.hp / e.maxHp).toBeCloseTo(KILN_V2.stage2At, 5);
    expect(q.furyCrackUntil).toBeLessThanOrEqual(w.time);
    run(0.1);
    expect(q.kmStage).toBe(2);
    expect(BOSS_FURY.at[1]).toBe(KILN_V2.stage2At);
  });
});
