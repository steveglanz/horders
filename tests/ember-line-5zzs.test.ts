// Batch 16 step 5zzs (5zzr small phone): a death to a foe's plain swings gets a tip about swings, not about red ground.
// (The line shown while you hold an ember is checked in the real build: tools/embercarry5zzs.cjs.)
import { describe, expect, it } from 'vitest';
import { mastery, swingLesson, type MasteryInput } from '../sim/mastery';
import { World } from '../sim/world';

interface Inner { runSwing(i: number, p: World['player'], dt: number): void; hurtPlayer(a: number, src: number): void; startEncounter(i: number): void }

describe('batch 16 step 5zzs: the loss tip fits what felled you', () => {
  // As in the tester's run: red hits missed all fight, then felled by hounds' swings.
  const lost = (player: MasteryInput['player']): string => mastery({
    victory: false, kick: true, fName: 'Quench', soaks: 0, soaksMade: 0, time: 60, place: 'Coldmarrow', tier: 3, timed: false,
    boss: 'The Banked Queen', player: { tells: 10, dodges: 2, hurtBy: { Rimehound: 200 }, ...player },
  } as MasteryInput).lesson;

  it('a swing teaches swings; a red mark still teaches red ground', () => {
    expect(lost({ lastHurtBy: 'Rimehound', lastSwing: true })).toBe("Rimehound's swings: step back or roll as it winds up.");
    expect(lost({ lastHurtBy: 'Rimehound', lastSwing: false })).toMatch(/^Red ground/);
    expect(swingLesson('The Urn Warden')).toMatch(/^The Urn Warden's swings/);
  });

  it('the world records whether the last blow was a swing', () => {
    const w = new World({ seed: 1, dungeon: 'coldmarrow', tier: 3, cls: 'emberwright', omens: [] });
    const inner = w as unknown as Inner, p = w.player;
    const i = (w as unknown as { spawn(k: string, x: number, y: number): number }).spawn('rimehound', p.x + 20, p.y), e = w.enemies[i];
    e.swingT = 0.01; e.swingA = Math.PI;
    p.shieldT = 0;
    inner.runSwing(i, p, 0.02);
    expect(p.lastHurtBy).toBe(e.def.name);
    expect(p.lastSwing).toBe(true);
    inner.hurtPlayer(5, i);
    expect(p.lastSwing).toBe(false);
  });
});
