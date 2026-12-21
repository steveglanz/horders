import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { guardLine } from '../sim/halls';
import { DUNGEONS } from '../sim/content/dungeon';
import { runShape } from '../sim/runshape';
import { tryMark } from '../sim/hero';
import { harderOff } from './harderoff';

harderOff();

/**
 * Batch 16 step 5zx (5zv panel, 6 testers): a two-fight map's boss bar said "Fight 5 of 5", the end screen "Fights
 * cleared: 5 of 5" and the chip "Rooms: 5" (all counted `route`, which keeps the old length), while the goal line said
 * "2 rooms to the boss". World.fightTally counts the fights the map holds: its main-path packs (the fork as one) and the boss.
 */
type Place = keyof typeof DUNGEONS;
const places = Object.keys(DUNGEONS) as Place[];
const mk = (dungeon: Place, seed: number) => new World({ seed, tier: Math.max(1, DUNGEONS[dungeon].unlockTier), dungeon, halls: true, runsDone: 5 });
const roomsToBoss = (w: World) => { const m = /^(\d+) rooms? to the boss$/.exec(guardLine(w.halls!)); return m ? +m[1] : 0; };

describe('step 5zx: the run counts the fights the map holds', () => {
  it('covers all 12 places', () => expect(places.length).toBe(12));

  for (const place of places) {
    it(`${place}: the tally at the entrance is the goal line's rooms plus the boss, and the Rooms chip agrees`, () => {
      for (const seed of [1, 2, 3]) {
        const w = mk(place, seed);
        const t = w.fightTally();
        expect(roomsToBoss(w), `${place} seed ${seed}`).toBe(2);
        expect(t).toEqual({ of: 3, cleared: 0 });
        expect(w.fightNow()).toBe(1);
        const chip = runShape(w).find((c) => c.kind === 'route')!;
        expect(chip.label).toBe('Rooms: 3');
        expect(chip.tip.split(' › ').length).toBe(3);
      }
    });
  }

  it('the opening counts its own three packs and its boss', () => {
    const w = new World({ seed: 1, tier: 1, dungeon: 'kiln', halls: true, firstDelve: true });
    expect(w.fightTally().of).toBe(w.halls!.packs.filter((p) => p.main).length + 1);
    expect(w.fightTally().of).toBe(w.route.length);
  });

  for (const place of ['kiln', 'foundry', 'hammerdeep', 'crucible'] as Place[]) {
    it(`${place}: a bot's delve counts up 1, 2, 3 of 3, and the summary's best-try mark uses the same count`, () => {
      const w = mk(place, 5);
      const seen: number[] = [];
      let atBoss = 0;
      while (w.state !== 'ended' && w.time < 600) {
        if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
        w.step(botInput(w));
        const t = w.fightTally();
        expect(t.of).toBe(3);
        expect(w.fightNow()).toBeLessThanOrEqual(3);
        if (seen[seen.length - 1] !== w.fightNow()) seen.push(w.fightNow());
        if (!atBoss && w.bossSpawned) atBoss = w.fightNow();
      }
      expect(w.state).toBe('ended');
      // Never back down a fight.
      expect([...seen].sort((a, b) => a - b)).toEqual(seen);
      const s = w.summary();
      expect(s.fights).toBe(3);
      if (w.bossSpawned) expect(atBoss).toBe(3);
      if (w.victory) expect(w.fightTally().cleared).toBe(3);
      else {
        expect(s.fightsMet).toBe(w.fightTally().cleared);
        expect(tryMark(s)!.of).toBe(3);
        expect(tryMark(s)!.fight).toBe(w.fightNow());
      }
    }, 60000);
  }

  it('tryMark falls back to fightsCleared for a summary without fightsMet', () => {
    expect(tryMark({ victory: false, fights: 5, fightsCleared: 2 })).toEqual({ p: 0.4, fight: 3, of: 5 });
    expect(tryMark({ victory: false, fights: 3, fightsCleared: 4, fightsMet: 1 })).toEqual({ p: 0.333, fight: 2, of: 3 });
  });
});
