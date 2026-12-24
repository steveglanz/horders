import { describe, expect, it } from 'vitest';
import { World, BOSS_RUSH } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { plantOff } from './plantoff';

// Seeded bot fights from before plant to shoot.
plantOff();

/** The opening's Kiln Mother, just spawned (bot play up to her). */
function openingBoss(seed = 1): World {
  const w = new World({ seed, dungeon: 'kiln', tier: 1, cls: 'emberwright', halls: true, firstDelve: true, unlockLevel: 1 });
  while (w.state !== 'ended' && w.time < 600 && !(w.bossIndex >= 0 && w.enemies[w.bossIndex].alive)) {
    if (w.state === 'draft') w.choose(botChoose(w));
    else w.step(botInput(w));
  }
  expect(w.bossIndex).toBeGreaterThanOrEqual(0);
  return w;
}

/** Runs a circle of radius `r` round the boss (no rolls); returns the first rush seen and the run's angle at that step. */
function circle(w: World, r: number, secs: number): { lane: number; toHero: number; bossMoved: number } | undefined {
  const end = w.time + secs;
  while (w.state === 'running' && w.time < end) {
    const b = w.enemies[w.bossIndex], p = w.player;
    const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 1;
    const k = (r - d) / 60;
    const x = -dy / d + (dx / d) * k, y = dx / d + (dy / d) * k, l = Math.hypot(x, y) || 1;
    w.step({ x: x / l, y: y / l });
    // Only while the run goes more round her than out (|k| < 1): since the Emberwright's on-screen reach (EMBER_REACH,
    // 21 Dec 2026) the bot leaves the hero nearer her, and her first rush came while the hero still walked straight out.
    if (Math.abs(k) >= 1) continue;
    if (w.events.some((ev) => ev.type === 'bossRush')) {
      const lane = w.telegraphs.find((t) => t.alive && t.owner === w.bossIndex && t.shape === 'cone' && t.arc < 0.6)!;
      const toHero = Math.atan2(w.player.y - b.y, w.player.x - b.x);
      const bx = b.x, by = b.y;
      for (let s = 0; s < 120; s++) w.step({ x: 0, y: 0 });
      return { lane: lane.angle, toHero, bossMoved: Math.hypot(b.x - bx, b.y - by) };
    }
  }
  return undefined;
}

describe('BOSS_RUSH (combat pass step 2)', () => {
  it('the opening Kiln Mother rushes a hero who circles out of her reach, aimed ahead of their run', () => {
    // Seed 13: on about 1 seed in 3 the circle grazes the arena's edge, which slows the hero, and her lead is small.
    const w = openingBoss(13);
    const r = circle(w, BOSS_RUSH.farOpen + 100, 15);
    expect(r).toBeDefined();
    const diff = Math.abs(Math.atan2(Math.sin(r!.lane - r!.toHero), Math.cos(r!.lane - r!.toHero)));
    expect(diff).toBeGreaterThan(0.15); // led, not at where the hero stood
    expect(r!.bossMoved).toBeGreaterThan(200); // she ran the lane
  });

  it('she does not rush a hero who stays in her reach', () => {
    const w = openingBoss();
    expect(circle(w, 160, 15)).toBeUndefined();
  });
});
