import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { CLASS_IDS } from '../sim/content/classes';
import type { ClassId } from '../sim/content/emberwright';
import type { DungeonId } from '../sim/content/dungeon';
import { mastery, TANK_HITS, type MasteryInput } from '../sim/mastery';
import { hasHealer, myGuard, tankHitLine } from '../client/herowords';
import { ForkWords } from '../client/forkwords';

/** Batch 16 step 5zzzv (5zzzt panel, casual felled by Bellow Slam): the warning and the loss screen say what a tank can do. */
const BLOWS: [DungeonId, number, string, string, string, string][] = [
  ['hammerdeep', 6, 'ondrel', 'anvilfall', 'Anvilfall', 'anvilTarget'], ['pressworks', 10, 'oskel', 'stamp', 'Stamp', 'stampTarget'],
  ['ashvents', 9, 'ysmeret', 'bellowSlam', 'Bellow Slam', 'bellowTarget'], ['crucible', 8, 'grandmotherSlag', 'ladlePour', 'Ladle Pour', 'ladleTarget'],
];
type Inner = { startCast(i: number, id: string, name: string, dur: number, kick: boolean): void } & Record<string, number>;
/** A boss fight in which seat 0 has just been hit by the named blow at `hp` health. */
function struck([dungeon, tier, boss, id, name, field]: (typeof BLOWS)[number], cls: ClassId, hp: number, guard = false, alts?: never): World {
  const mates = (['lumen', 'duskblade'] as ClassId[]).map((c) => ({ cls: c, name: c }));
  const w = new World({ seed: 5, dungeon, tier, cls, omens: [], party: mates, partySize: 3, route: [boss], alts } as never);
  const idle = w.heroes.map(() => ({ x: 0, y: 0 }));
  for (let k = 0; k < 900 && !(w.bossIndex >= 0 && w.state === 'running'); k++) w.step(idle);
  const q = w as unknown as Inner;
  w.enemies[w.bossIndex].castId = ''; w.telegraphs.forEach((t) => { t.alive = false; });
  q[field] = 0; q.startCast(w.bossIndex, id, name, 0.2, false);
  const p = w.player; p.maxHp = Math.max(p.maxHp, 5000); p.hp = hp; if (guard) p.bastionT = 6;
  for (let k = 0; k < 8 && !(p.hurtBy && p.lastBlow === name); k++) { w.telegraphs.forEach((t) => { t.alive = false; }); w.step(idle); }
  return w;
}
const lesson = (w: World): string => mastery({ victory: false, player: { ...w.player, tells: 10, dodges: 2 }, kick: true, fName: 'Shield Toss', guard: myGuard(w), healer: hasHealer(w), soaks: 0, soaksMade: 0, time: 90, place: 'X', tier: 9, timed: false } as MasteryInput).lesson;

describe('a big blow on whoever holds the boss', () => {
  it('fells with a lesson of its own, for every class it can land on', () => {
    for (const b of BLOWS) for (const cls of CLASS_IDS) {
      const w = struck(b, cls, 1);
      expect(w.player.lastBlow, `${b[4]} ${cls}`).toBe(b[4]);
      expect(w.player.lastTankHit, `${b[4]} ${cls}`).toBe(true);
      const say = lesson(w), guard = myGuard(w);
      expect(say).toContain(`You can't dodge ${b[4]}.`);
      expect(say).not.toMatch(/Red ground|roll through/);
      if (cls === 'bulwark') expect(guard).toBe('Anvil Skin');
      if (cls !== 'lumen') expect(say).toContain('healer');
      if (guard) expect(say).toContain(`Save ${guard} for it`);
      expect(say.length, say).toBeLessThanOrEqual(110);
    }
    expect(BLOWS.map((b) => b[4]).sort()).toEqual([...TANK_HITS].sort());
  });
  it('the guard it names works: Anvil Skin takes more than half off', () => {
    for (const b of BLOWS) {
      const took = (g: boolean) => 4000 - struck(b, 'bulwark', 4000, g).player.hp;
      expect(took(true), b[4]).toBeGreaterThan(0);
      expect(took(true), b[4]).toBeLessThan(took(false) * 0.5);
    }
  });
  it('a red mark of the same cast keeps the red ground lesson, and the most hurtful blow names the guard', () => {
    const w = struck(BLOWS[1], 'bulwark', 1);
    w.player.lastTankHit = false;
    expect(lesson(w)).toMatch(/^Red ground/);
    const say = mastery({ victory: false, player: { tells: 4, dodges: 4, hurtBy: { 'Cousin Fork': 90 }, hurtMoves: { 'Cousin Fork': { 'Bellow Slam': 80 } }, lastHurtBy: 'Cousin Fork' }, kick: true, fName: 'Shield Toss', guard: 'Anvil Skin', soaks: 0, soaksMade: 0, time: 90, place: 'X', tier: 9, timed: false } as MasteryInput).lesson;
    expect(say).toBe('Watch Cousin Fork, Bellow Slam most of all: save Anvil Skin for it.');
  });
  it('Bellow Slam speaks up again only when the guard is ready to press', () => {
    const w = struck(BLOWS[2], 'bulwark', 4000), words = new ForkWords();
    const ready = (on: boolean) => { w.player.heat = 100; w.player.gcd = 0; w.player.cds[2] = on ? 0 : 9; };
    ready(false);
    expect(words.line(w, 'Bellow Slam')).toBe("It's on you: stay near your healer. Save Anvil Skin for these");
    expect(words.line(w, 'Bellow Slam')).toBe('');
    ready(true);
    expect(words.line(w, 'Bellow Slam')).toBe("It's on you: Anvil Skin now");
    expect(words.line(w, 'Bellow Slam')).toBe("It's on you: Anvil Skin now");
    (w as unknown as Inner).bellowTarget = 1;
    expect(words.line(w, 'Bellow Slam')).toBe('');
    Object.defineProperty(w, 'tauntCue', { value: true });
    w.player.cds[3] = 0;
    expect(tankHitLine(w, 1, 'her')).toMatch(/: Shield Toss takes her back$/);
    w.player.cds[3] = 9; w.player.cds[1] = 0;
    expect(tankHitLine(w, 1, 'her')).toMatch(/: Charge takes her back$/);
  });
});
