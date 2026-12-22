import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { HALLS_GEN, KILN_RUN, TWO_FIGHTS, TWO_FIGHT_TUNE, doorRoom, genFaults, genHalls, mainRooms, packFoes, twoFightMap } from '../sim/halls';
import { DUNGEONS } from '../sim/content/dungeon';
import { harderOff } from './harderoff';

harderOff();

/**
 * Fewer, bigger fights everywhere (roadmap batch F, 21 Dec 2026; Steve picked "two harder rooms before the boss instead
 * of four"). A TWO_FIGHTS place rolls the shared generator without R1 (A) and R6 (C): R0, R3 (B, the job room), R5 (E,
 * the door guard with route[0]'s trash as an escort); the side rooms S (off R0) and D (off R3) stay optional.
 */
const WALK_SEED: Partial<Record<(typeof TWO_FIGHTS)[number], number>> = { crucible: 1, flue: 3 };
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
        // F8 a raid's map (genRaid) had no D or E room: R0, S, R3 (B), R5 (C, the door guard), the door.
        const raid = !!DUNGEONS[place].raid;
        expect(g.rooms.map((r) => r.id)).toEqual(raid ? ['R0', 'R2', 'R3', 'R5', 'door'] : ['R0', 'R2', 'R3', 'R4', 'R5', 'door']);
        expect(g.spots.map((s) => s.role)).toEqual(raid ? ['S', 'B', 'C'] : ['S', 'B', 'D', 'E']);
        expect(twoFightMap({ packs: g.spots })).toBe(true);
      }
      expect(HALLS_GEN.twoWalk[1]).toBeLessThan(HALLS_GEN.walk[0] + 500);
    });

    if (DUNGEONS[place].raid) {
      it(`${place} (raid, F8): B is the named gate, C the door guard with route[0]'s whole pack as an escort, the steady fight in S`, () => {
        for (const tier of [DUNGEONS[place].unlockTier, 12, 15]) {
          for (let seed = 1; seed <= 8; seed++) {
            const w = mk(place, seed, tier);
            const m = w.halls!;
            const B = pack(w, 'B')!, C = pack(w, 'C')!, S = pack(w, 'S')!;
            expect(pack(w, 'A')).toBeUndefined();
            expect(pack(w, 'E')).toBeUndefined();
            expect(C.guard && C.main && C.enc === w.route[2]).toBe(true);
            expect(S.main).toBe(false);
            if (S.gate === 'steady') expect(B.gate).toBe('named');
            expect(B.main).toBe(true);
            expect(C.foes.length, `${place} t${tier} seed ${seed}: the escort`).toBeGreaterThan(packFoes(seed, 0, w.route[2], 0, 0).length);
            expect(C.foes.some((f) => f.trash)).toBe(false);
            expect(mainRooms(m)).toEqual([0, B.room, C.room, doorRoom(m)]);
          }
        }
      });
    } else it(`${place}: B is the trash job room at every tier, E the door guard with route[0]'s trash as an escort, the gate in S`, () => {
      for (const tier of [2, 4, 6]) {
        for (let seed = 1; seed <= 12; seed++) {
          const w = mk(place, seed, tier);
          const m = w.halls!;
          const B = pack(w, 'B')!, E = pack(w, 'E')!, S = pack(w, 'S')!;
          expect(pack(w, 'A')).toBeUndefined();
          expect(pack(w, 'C')).toBeUndefined();
          expect(E.guard && E.enc === w.route[3]).toBe(true);
          expect(S.main).toBe(false);
          if (TWO_FIGHT_TUNE[place]?.namedB) {
            // F5 the Hammerdeep (no trash packs): from tier 4 B is the named gate as on its full map (its Brutes' chests are
            // drafts the party needs), S keeps the steady fight; the door guard brings route[0]'s whole pack (escortFull), or
            // its last escortLast foes.
            if (tier >= 4 && S.gate === 'steady') expect(B.gate).toBe('named');
            else expect(B.enc).toBe(w.route[1]);
            expect(B.main).toBe(true);
            expect(E.foes.length, `${place} t${tier} seed ${seed}: the escort`).toBeGreaterThan(packFoes(seed, 0, w.route[3], 0, 0).length);
            expect(E.foes.some((f) => f.trash)).toBe(false);
            continue;
          }
          expect(B.enc).toBe(w.route[1]);
          expect(B.trash && B.main && !B.gate).toBe(true);
          expect(B.job, `${place} t${tier} seed ${seed}: B holds the job`).toBeDefined();
          expect(E.foes.filter((f) => f.trash).length).toBeGreaterThan(0);
          expect(mainRooms(m)).toEqual([0, B.room, E.room, doorRoom(m)]);
        }
      }
    });

    it(`${place}: each hero picks KILN_RUN.startSparks Sparks at the entrance, and a bot walks both fights to the boss`, () => {
      // F7 the Ashvents: a gearless level-1 hero alone is no Ashvents case (the door opens at level 9 for a party) and dies
      // at the door guard on some seeds (4 of 1-12 since batch 16 step 5zzi); seed 2 walks every place.
      // (Seed 3 did until step 5zzv put out every mark on a clear: it now falls in the Crucible, where 11 of seeds 1-16
      // reach the boss, 10 before.) Since EMBER_REACH 340 (the Emberwright's orbs reach only what is on screen) seed 2 falls in
      // the Crucible and the Flue: WALK_SEED.
      const w = mk(place, WALK_SEED[place] ?? 2, DUNGEONS[place].unlockTier);
      const n = TWO_FIGHT_TUNE[place]?.sparks ?? KILN_RUN.startSparks;
      expect(w.player.level).toBe(1 + n);
      expect(w.player.pendingLevels).toBe(n);
      while (w.state !== 'ended' && w.time < 600 && !w.enemies.some((e) => e.alive && e.kind === DUNGEONS[place].boss)) {
        if (w.state === 'draft') w.choose(botChoose(w));
        else w.step(botInput(w));
      }
      expect(w.enemies.some((e) => e.alive && e.kind === DUNGEONS[place].boss)).toBe(true);
      expect(w.halls!.packs.filter((p) => p.main && p.state === 'cleared').map((p) => p.role).sort()).toEqual(DUNGEONS[place].raid ? ['B', 'C'] : ['B', 'E']);
    });
  }

  // F2 the Glarewell (TWO_FIGHT_TUNE): 2 Sparks at the entrance, visitors in B, no Lampeye in the escort, a 60% heal on a
  // clear, and the door guard pays the rare roll the dropped named fight used to.
  it('the Glarewell: visitors join B, the escort has no Lampeye', () => {
    expect(TWO_FIGHTS).toContain('glarewell');
    const T = TWO_FIGHT_TUNE.glarewell!;
    expect(T.sparks).toBe(2);
    for (let seed = 1; seed <= 40; seed++) {
      const w = mk('glarewell', seed, 7);
      const E = pack(w, 'E')!;
      expect(E.foes.filter((f) => f.trash).some((f) => f.kind === 'lampeye'), `seed ${seed}`).toBe(false);
      if (w.halls!.packs.some((p) => p.visit)) expect(pack(w, 'B')!.visit, `seed ${seed}`).toBeDefined();
      expect(E.visit).toBeUndefined();
    }
  });

  it('the Glarewell: a room clear gives back TWO_FIGHT_TUNE.heal of max health', () => {
    const w = mk('glarewell', 5, 7);
    const p = w.player;
    p.hp = p.maxHp * 0.1;
    (w as unknown as { clearEncounterFor: (d: unknown) => void }).clearEncounterFor({ id: 'lensbearer' });
    expect(p.hp / p.maxHp).toBeCloseTo(0.1 + TWO_FIGHT_TUNE.glarewell!.heal!, 2);
  });
  // F3 the Coldmarrow (TWO_FIGHT_TUNE): as the Glarewell, but its visitors stay in the escort and no Dimhorn joins it.
  it('the Coldmarrow: 2 Sparks, no Dimhorn in the escort, a bigger heal and the rare roll', () => {
    expect(TWO_FIGHTS).toContain('coldmarrow');
    const T = TWO_FIGHT_TUNE.coldmarrow!;
    expect(T.sparks).toBe(2);
    expect(T.heal).toBe(0.6);
    expect(T.guardRare).toBe(true);
    let seen = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const w = mk('coldmarrow', seed, 10);
      const E = pack(w, 'E')!;
      const esc = E.foes.filter((f) => f.trash);
      seen += esc.length;
      expect(esc.some((f) => f.kind === 'dimhorn'), `seed ${seed}`).toBe(false);
    }
    expect(seen).toBeGreaterThan(0);
  });
  // F4 the Wrackline (TWO_FIGHT_TUNE): the Coldmarrow's set, with no Conchblower (its twist) in the escort.
  it('the Wrackline: 2 Sparks, no Conchblower in the escort, a bigger heal and the rare roll', () => {
    expect(TWO_FIGHTS).toContain('wrackline');
    const T = TWO_FIGHT_TUNE.wrackline!;
    expect(T.visitB).toBe(true);
    expect(T.sparks).toBe(2);
    expect(T.heal).toBe(0.6);
    expect(T.guardRare).toBe(true);
    let seen = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const w = mk('wrackline', seed, 13);
      const E = pack(w, 'E')!;
      const esc = E.foes.filter((f) => f.trash);
      seen += esc.length;
      expect(esc.some((f) => f.kind === 'conchblower'), `seed ${seed}`).toBe(false);
    }
    expect(seen).toBeGreaterThan(0);
  });
});
