import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { TWO_FIGHT_TUNE } from '../sim/halls';
import type { ClassId } from '../sim/content/emberwright';

// Batch 16 step 5zzzzd (docs/design/fight-danger.md): the door guard's room carries TWO_FIGHT_TUNE.guardHp's share of
// health, and guardHit's share of the hits on one class, on the tiers listed, for a solo hero only.
const T = TWO_FIGHT_TUNE.coldmarrow!;

/** Plays until a main pack wakes (`guard` or the first room) and reads its foes' health and the hit share. */
function room(tier: number, guard: boolean, cls: ClassId = 'emberwright'): { hp: number; hit: number; before: number } {
  const w = new World({ seed: 3, dungeon: 'coldmarrow', tier, cls, halls: true, heroLevel: 6 } as never);
  w.player.maxHp = w.player.hp = 1e7;
  const before = w.harderHit;
  for (let i = 0; i < 60 * 300 && w.state !== 'ended'; i++) {
    if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
    w.step(botInput(w, 1));
    const pk = w.halls!.packs.find((p) => p.main && !!p.guard === guard && p.state === 'awake');
    if (pk) return { hp: w.enemies.filter((e) => e.alive).reduce((s, e) => s + e.maxHp, 0), hit: w.harderHit, before };
  }
  throw new Error('the room never woke');
}

/** The same with the table's rows taken out. */
function plain<R>(f: () => R): R {
  const { guardHp, guardHit } = T;
  delete T.guardHp;
  delete T.guardHit;
  try { return f(); } finally { T.guardHp = guardHp; T.guardHit = guardHit; }
}

describe("the door guard's room (5zzzzd)", () => {
  it('has more health and hits the Emberwright harder at a listed tier', () => {
    const now = room(4, true), was = plain(() => room(4, true));
    expect(now.hp / was.hp).toBeCloseTo(T.guardHp![4]!, 3);
    expect(now.hit / now.before).toBeCloseTo(T.guardHit!.emberwright!, 5);
    expect(was.hit).toBeCloseTo(was.before, 5);
  });
  it('leaves the first room, other tiers and classes off the list alone', () => {
    const first = room(4, false);
    expect(first.hp).toBeCloseTo(plain(() => room(4, false)).hp, 5);
    expect(first.hit).toBe(first.before);
    const seven = room(7, true);
    expect(seven.hp).toBeCloseTo(plain(() => room(7, true)).hp, 5);
    expect(seven.hit).toBe(seven.before);
    const bulwark = room(4, true, 'bulwark');
    expect(bulwark.hit).toBe(bulwark.before);
  });
});
