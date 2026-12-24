import { afterEach, describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { roomGap } from '../sim/halls';
import { DUNGEONS } from '../sim/content/dungeon';
import { BLUEPRINTS, SPARKS, TALENTS, type ClassId, type Situation } from '../sim/content/emberwright';
import { harderOff } from './harderoff';

harderOff();

/**
 * Batch 17 step 11h (23 Dec 2026): `situationAhead` read the old route, so at the entrance it promised floors the map
 * doesn't hold. No Spark shown today asks for a floor (the five site cards left the draft with the 8 Sparks of CP2),
 * so the draft is held to that here, and the question itself is held to the map for any card that joins a pool later.
 */
type Place = keyof typeof DUNGEONS;
const solo = (Object.keys(DUNGEONS) as Place[]).filter((d) => DUNGEONS[d].style === 'solo');
const SEEDS = [1, 2, 3, 4, 5, 6];
const FLOORS = ['vents', 'lava', 'pillars'] as const;
const classes = Object.keys(SPARKS) as ClassId[];
const delve = (dungeon: Place, seed: number, cls: ClassId = 'emberwright') =>
  new World({ seed, cls, tier: Math.max(4, DUNGEONS[dungeon].unlockTier), dungeon, halls: true, runsDone: 5 });

/** Plays the rooms (not the boss) and lists the floors fought on: stones and lava standing in a woken pack's room, vents that room holds. */
function met(w: World): Set<Situation> {
  const out = new Set<Situation>(), m = w.halls!;
  while (w.state !== 'ended' && w.time < 600 && !m.done) {
    if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
    w.player.hp = w.player.maxHp; // the rooms are cleared whatever they cost, so no run ends early
    w.step(botInput(w));
    for (const pk of m.packs) {
      if (pk.state !== 'awake') continue;
      if (w.stones.some((s) => roomGap(m.rooms[pk.room], s.x, s.y) > 0) || w.pillars.length) out.add('pillars');
      if (w.lava.some((l) => l.room === pk.room)) out.add('lava');
      if (m.vents.some((v) => v.room === pk.room)) out.add('vents');
    }
  }
  return out;
}

describe('step 11h: a Spark for a floor comes up only where the map has it', () => {
  it('no Spark or Blueprint in any class pool asks for a floor or a foe', () => {
    for (const cls of classes) for (const id of [...SPARKS[cls].plain, ...SPARKS[cls].change, ...BLUEPRINTS[cls].map((b) => b.id)]) expect(TALENTS[id].where, id).toBeUndefined();
  });

  for (const place of solo) {
    it(`${place}: every floor promised at the entrance is fought on, on ${SEEDS.length} seeds`, () => {
      for (const seed of SEEDS) {
        const w = delve(place, seed);
        const promised = FLOORS.filter((s) => w.situationAhead(s));
        const seen = met(w);
        expect(w.halls!.done, `${place} seed ${seed} cleared its rooms`).toBe(true);
        for (const s of promised) expect(seen.has(s), `${place} seed ${seed}: ${s}`).toBe(true);
        // With only the boss left, no floor is ahead but the Glarewell's own pillars.
        expect(FLOORS.filter((s) => w.situationAhead(s)), `${place} seed ${seed} at the boss`).toEqual(place === 'glarewell' ? ['pillars'] : []);
      }
    }, 120000);
  }

  it('a floor on the main path is not missed, and a fought or skipped room stops counting', () => {
    let floors = 0;
    for (const place of solo) for (const seed of SEEDS) {
      const w = delve(place, seed), m = w.halls!;
      const lava = m.packs.filter((p) => p.main && !p.fork && w.lava.some((l) => l.room === p.room));
      if (!lava.length) continue;
      floors++;
      expect(w.situationAhead('lava'), `${place} seed ${seed}`).toBe(true);
      for (const p of m.packs) if (w.lava.some((l) => l.room === p.room)) p.state = 'cleared';
      expect(w.situationAhead('lava'), `${place} seed ${seed} after it`).toBe(false);
    }
    expect(floors).toBeGreaterThan(0);
  });

  describe('were a site card to join a pool', () => {
    const pool = SPARKS.slagbinder, plain = pool.plain;
    afterEach(() => { pool.plain = plain; });
    it('the draft shows Slag Wade only while lava is ahead', () => {
      pool.plain = ['slagWade'];
      let shown = 0, hidden = 0;
      for (const place of solo) for (const seed of SEEDS) {
        const w = delve(place, seed, 'slagbinder'), ahead = w.situationAhead('lava');
        expect(w.rollDraft().some((o) => o.id === 'slagWade'), `${place} seed ${seed}`).toBe(ahead);
        if (ahead) shown++; else hidden++;
      }
      expect(shown).toBeGreaterThan(0);
      expect(hidden).toBeGreaterThan(0);
    });
  });
});
