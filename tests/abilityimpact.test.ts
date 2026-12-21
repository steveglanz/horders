import { describe, expect, it } from 'vitest';
import { World, ABILITY_IMPACT, AUTO_BEAT } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { plantOff } from './plantoff';

// Seeded fights from before strict PLANT (14 Dec 2026); tests/plant.test.ts and the fight-budget gate cover PLANT.
plantOff();

type Peek = { damageEnemy(i: number, a: number, c: boolean): void; hitSrc: 0 | 1 | 2; orbs: { alive: boolean }[] };

/** Plays bot steps until a foe is in a fight, then makes the first live foe a boss (ward off, so hits land whole). */
function bossWorld(): { w: World; i: number } {
  const w = new World({ seed: 5, route: ['brute', 'brute', 'brute', 'brute', 'kilnMother'] });
  while (w.state !== 'ended' && w.time < 600 && !(w.phase === 'fight' && w.enemies.some((e) => e.alive))) {
    if (w.state === 'draft') w.choose(botChoose(w));
    else w.step(botInput(w));
  }
  const i = w.enemies.findIndex((e) => e.alive);
  const e = w.enemies[i];
  e.def = { ...e.def, rank: 'boss' as const };
  e.ward = 0;
  e.hp = e.maxHp = 1e6;
  return { w, i };
}

describe('ABILITY_IMPACT (combat pass step 1)', () => {
  it('a pressed hit on a boss hits press times as hard, an auto auto times, and the press is marked and slows it', () => {
    const { w, i } = bossWorld();
    const peek = w as unknown as Peek;
    const hit = (src: 0 | 1 | 2) => {
      const e = w.enemies[i];
      const before = e.hp;
      w.events.length = 0;
      peek.hitSrc = src;
      peek.damageEnemy(i, 10, false);
      peek.hitSrc = 0;
      return before - e.hp;
    };
    const plain = hit(0);
    expect(plain).toBeGreaterThan(0);
    // Auto hits on a boss land in beats of AUTO_BEAT.every (the bank lands on the last one).
    const autos = Array.from({ length: AUTO_BEAT.every }, () => hit(1)).reduce((a, b) => a + b, 0);
    expect(autos / AUTO_BEAT.every / plain).toBeCloseTo(ABILITY_IMPACT.auto.emberwright, 5);
    expect(hit(2) / plain).toBeCloseTo(ABILITY_IMPACT.press.emberwright, 5);
    expect(w.events.some((ev) => ev.type === 'hit' && ev.press)).toBe(true);
    expect((w.enemies[i].slowUntil ?? 0) > w.time).toBe(true);
  });

  it('every class hits a boss harder with a press than with an auto', () => {
    for (const c of Object.keys(ABILITY_IMPACT.press) as (keyof typeof ABILITY_IMPACT.press)[]) {
      expect(ABILITY_IMPACT.press[c]).toBeGreaterThanOrEqual(ABILITY_IMPACT.auto[c]);
    }
  });

  it('the Emberwright holds its orbs while no foe is in reach', () => {
    const w = new World({ seed: 1, dungeon: 'kiln', tier: 1, cls: 'emberwright', halls: true });
    const peek = w as unknown as Peek;
    let quiet = 0;
    for (let k = 0; k < 120 && w.state !== 'ended'; k++) {
      // The Kiln run opens on a Spark pick (KILN_RUN.startSparks, fewer bigger fights 21 Dec 2026).
      if (w.state === 'draft') { w.choose(0); k--; continue; }
      w.step({ x: 0, y: 0 });
      const p = w.player;
      if (w.enemies.some((e) => e.alive && Math.hypot(e.x - p.x, e.y - p.y) < 700)) continue;
      quiet++;
      expect(peek.orbs.some((o) => o.alive)).toBe(false);
    }
    expect(quiet).toBeGreaterThan(30);
  });
});
