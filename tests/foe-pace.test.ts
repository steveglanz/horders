import { describe, expect, it } from 'vitest';
import { FIRST_DELVE } from '../sim/content/firstdelve';
import { World, FOE_PACE, FOE_SWING, type Enemy } from '../sim/world';

type Inner = { spawn(kind: string, x: number, y: number): number; foePace(e: Enemy): number; paceShare(m: number): number };

/** A world and one foe of `kind` in it (nothing stepped: the pace only reads the run's options and the foe's kind). */
function pace(kind: string, opts: Partial<ConstructorParameters<typeof World>[0]>): number {
  const w = new World({ seed: 1, dungeon: 'kiln', tier: 2, cls: 'duskblade', omens: [], halls: true, ...opts } as ConstructorParameters<typeof World>[0]);
  const inner = w as unknown as Inner;
  return inner.foePace(w.enemies[inner.spawn(kind, w.player.x + 300, w.player.y)]);
}

describe('FOE_PACE (Steve\'s son, 12 Dec 2026: "very easy to dodge and avoid being hit")', () => {
  it('melee foes walk faster in a solo place; ranged foes, the Sluice Crawler and bosses keep their pace', () => {
    expect(FOE_PACE.walk).toBeGreaterThan(1);
    expect(pace('husk', {})).toBeCloseTo(FOE_PACE.walk);
    expect(pace('cinderhound', {})).toBeCloseTo(FOE_PACE.walk);
    expect(pace('cinderBrute', {})).toBe(1); // Crock: a Caster
    expect(pace('glassWarden', { dungeon: 'foundry', tier: 4 })).toBe(1);
    expect(pace('sluiceCrawler', { dungeon: 'foundry', tier: 4 })).toBe(1);
    expect(pace('kilnMother', {})).toBeCloseTo(FOE_PACE.boss);
  });

  it('the opening has its own room pace (13a1), none in a party, part of it in an ease-in delve', () => {
    // Batch 15 step 13a1: the opening's walking foes walk FIRST_DELVE.room.walk x in its rooms, its hounds houndWalk x.
    expect(pace('husk', { tier: 1, firstDelve: true })).toBe(FIRST_DELVE.room.walk);
    expect(pace('cinderhound', { tier: 1, firstDelve: true })).toBe(FIRST_DELVE.room.houndWalk);
    expect(pace('husk', { dungeon: 'hammerdeep', tier: 4, party: [{ cls: 'lumen', name: 'b' }] })).toBe(1);
    expect(pace('husk', { tier: 1, runsDone: 1 })).toBeCloseTo(1 + (FOE_PACE.walk - 1) * FOE_PACE.easeIn);
  });

  it('a foe winding up keeps stepping in at FOE_PACE.windMove, and its landed swing hits FOE_PACE.swingHit', () => {
    expect(FOE_PACE.windMove).toBeGreaterThan(FOE_SWING.windMove);
    expect(FOE_PACE.swingHit).toBeLessThan(1);
    const w = new World({ seed: 1, dungeon: 'kiln', tier: 2, cls: 'duskblade', omens: [], halls: true });
    const inner = w as unknown as Inner;
    expect(inner.paceShare(FOE_PACE.windMove / FOE_SWING.windMove) * FOE_SWING.windMove).toBeCloseTo(FOE_PACE.windMove);
    const open = new World({ seed: 1, dungeon: 'kiln', tier: 1, cls: 'duskblade', omens: [], halls: true, firstDelve: true }) as unknown as Inner;
    expect(open.paceShare(FOE_PACE.swingHit)).toBe(1);
  });
});
