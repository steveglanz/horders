import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { DUNGEONS } from '../sim/content/dungeon';
import { harderOff } from './harderoff';

harderOff();

/**
 * Batch 17 step 11g (23 Dec 2026): the tier 4 rule Named Hunt says "Every delve has a named foe". The pick was one of the
 * old route's four fights, and a two-fight map holds two of them, so 35 of 72 bot runs met one.
 */
type Place = keyof typeof DUNGEONS;
const places = Object.keys(DUNGEONS) as Place[];
const SEEDS = [1, 2, 3, 4, 5, 6];
const delve = (dungeon: Place, seed: number, tier = Math.max(4, DUNGEONS[dungeon].unlockTier)) => new World({ seed, tier, dungeon, halls: true, runsDone: 5 });

/** Plays the rooms (not the boss) and counts the named foes that came. `door`: the Kiln fork's other door is shut. */
function rooms(w: World, door?: 'hard' | 'easy'): number {
  if (door) for (const p of w.halls!.packs) if (p.fork && p.fork !== door) { p.state = 'cleared'; p.skipped = true; }
  let named = 0;
  while (w.state !== 'ended' && w.time < 600 && !w.halls!.done) {
    if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
    w.player.hp = w.player.maxHp; // the rooms are cleared whatever they cost, so no run ends early
    w.step(botInput(w));
    named += w.events.filter((e) => e.type === 'namedSpawn').length;
  }
  return named;
}

describe('step 11g: Named Hunt keeps its promise', () => {
  for (const place of places) {
    it(`${place}: every run that clears its rooms met exactly one named foe, on ${SEEDS.length} seeds`, () => {
      for (const seed of SEEDS) {
        const w = delve(place, seed);
        expect(rooms(w), `${place} seed ${seed}`).toBe(1);
        expect(w.halls!.done, `${place} seed ${seed} cleared its rooms`).toBe(true);
      }
    }, 120000);
  }

  it('the Kiln: whichever door is taken', () => {
    for (const door of ['hard', 'easy'] as const) for (const seed of SEEDS) expect(rooms(delve('kiln', seed), door), `${door} door, seed ${seed}`).toBe(1);
  }, 120000);

  it('the plan always names a main-path fight of the map with an elite in it, on 60 seeds a place', () => {
    for (const place of places) for (let seed = 1; seed <= 60; seed++) {
      const w = delve(place, seed);
      const at = w.namedPlan()!.at;
      expect(w.halls!.packs.some((p) => p.main && p.slot === at), `${place} seed ${seed} slot ${at}`).toBe(true);
    }
  });

  it('a pick the map already had stays where it was, and tiers without the rule are untouched', () => {
    for (const place of places) for (let seed = 1; seed <= 40; seed++) {
      const mk = (rules?: []) => new World({ seed, tier: Math.max(4, DUNGEONS[place].unlockTier), dungeon: place, halls: true, runsDone: 5, rules });
      const hunt = mk(), plain = mk([]).namedPlan();
      if (!plain) continue;
      expect(hunt.namedPlan()!.affix).toBe(plain.affix);
      if (hunt.halls!.packs.some((p) => p.main && p.slot === plain.at)) expect(hunt.namedPlan()!.at, `${place} seed ${seed}`).toBe(plain.at);
    }
  });
});
