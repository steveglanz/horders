import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { HALLS_GEN, KILN_RUN, TWO_FIGHTS, doorRoom, genFaults, genHalls, mainRooms, twoFightMap } from '../sim/halls';
import { DUNGEONS } from '../sim/content/dungeon';
import { harderOff } from './harderoff';

harderOff();

/**
 * Fewer, bigger fights everywhere (roadmap batch F, 21 Dec 2026; Steve picked "two harder rooms before the boss instead
 * of four"). A TWO_FIGHTS place rolls the shared generator without R1 (A) and R6 (C): R0, R3 (B, the job room), R5 (E,
 * the door guard with route[0]'s trash as an escort); the side rooms S (off R0) and D (off R3) stay optional.
 */
const mk = (dungeon: (typeof TWO_FIGHTS)[number], seed: number, tier: number) => new World({ seed, tier, dungeon, halls: true, runsDone: 5 });
const pack = (w: World, role: string) => w.halls!.packs.find((p) => p.role === role);

describe('batch F: two fights before the boss on a TWO_FIGHTS place', () => {
  it('starts with the Foundry (F1)', () => {
    expect(TWO_FIGHTS).toContain('foundry');
  });

  for (const place of TWO_FIGHTS) {
    it(`${place}: every seed rolls a map that passes the checker: R0, S, R3 (B), D, R5 (E), the door; walk in HALLS_GEN.twoWalk`, () => {
      for (let seed = 1; seed <= 200; seed++) {
        const g = genHalls(seed, place);
        expect(g.tries, `seed ${seed}`).toBeGreaterThanOrEqual(0);
        expect(genFaults(g), `seed ${seed}`).toEqual([]);
        expect(g.rooms.map((r) => r.id)).toEqual(['R0', 'R2', 'R3', 'R4', 'R5', 'door']);
        expect(g.spots.map((s) => s.role)).toEqual(['S', 'B', 'D', 'E']);
        expect(twoFightMap({ packs: g.spots })).toBe(true);
      }
      expect(HALLS_GEN.twoWalk[1]).toBeLessThan(HALLS_GEN.walk[0] + 500);
    });

    it(`${place}: B is the trash job room at every tier, E the door guard with route[0]'s trash as an escort, the gate in S`, () => {
      for (const tier of [2, 4, 6]) {
        for (let seed = 1; seed <= 12; seed++) {
          const w = mk(place, seed, tier);
          const m = w.halls!;
          const B = pack(w, 'B')!, E = pack(w, 'E')!, S = pack(w, 'S')!;
          expect(pack(w, 'A')).toBeUndefined();
          expect(pack(w, 'C')).toBeUndefined();
          expect(B.enc).toBe(w.route[1]);
          expect(B.trash && B.main && !B.gate).toBe(true);
          expect(B.job, `${place} t${tier} seed ${seed}: B holds the job`).toBeDefined();
          expect(E.guard && E.enc === w.route[3]).toBe(true);
          expect(E.foes.filter((f) => f.trash).length).toBeGreaterThan(0);
          expect(S.main).toBe(false);
          expect(mainRooms(m)).toEqual([0, B.room, E.room, doorRoom(m)]);
        }
      }
    });

    it(`${place}: each hero picks KILN_RUN.startSparks Sparks at the entrance, and a bot walks both fights to the boss`, () => {
      const w = mk(place, 3, DUNGEONS[place].unlockTier);
      expect(w.player.level).toBe(1 + KILN_RUN.startSparks);
      expect(w.player.pendingLevels).toBe(KILN_RUN.startSparks);
      while (w.state !== 'ended' && w.time < 600 && !w.enemies.some((e) => e.alive && e.kind === DUNGEONS[place].boss)) {
        if (w.state === 'draft') w.choose(botChoose(w));
        else w.step(botInput(w));
      }
      expect(w.enemies.some((e) => e.alive && e.kind === DUNGEONS[place].boss)).toBe(true);
      expect(w.halls!.packs.filter((p) => p.main && p.state === 'cleared').map((p) => p.role).sort()).toEqual(['B', 'E']);
    });
  }
});
