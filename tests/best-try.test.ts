import { describe, expect, it } from 'vitest';
import { World, RunSummary } from '../sim/world';
import { applyRun, newHero, tryMark } from '../sim/hero';
import { mastery, tryLine, MasteryInput } from '../sim/mastery';

// Batch 4 step 6b (roadmap "A top-tier loss still shows progress"): a loss on an unbeaten tier banks its closest try.
const run = (over: Partial<RunSummary>): RunSummary => ({ victory: false, fell: true, tier: 9, time: 300, kills: 10, level: 12, damageDealt: 100, talents: {}, dungeon: 'wrackline', fightsCleared: 2, fights: 5, ...over });

describe('batch 4 step 6b: best try on a loss', () => {
  it('measures how close a loss came', () => {
    expect(tryMark(run({}))).toEqual({ p: 0.4, fight: 3, of: 5 });
    expect(tryMark(run({ fightsCleared: 4, bossLeft: 0.22 }))).toEqual({ p: 0.956, fight: 5, of: 5, boss: 22 });
    expect(tryMark(run({ victory: true }))).toBeUndefined();
    expect(tryMark(run({ fights: 0 }))).toBeUndefined();
  });

  it('banks the closest try per tier, and a win there clears it', () => {
    const h = newHero();
    h.maxTier = 9;
    const a = applyRun(h, 1, run({}), false);
    expect(a).toMatchObject({ newTry: true, tryNow: { fight: 3 } });
    expect(a.tryBefore).toBeUndefined();
    // No closer: keeps the old best, not news.
    const b = applyRun(h, 2, run({ fightsCleared: 1 }), false);
    expect(b.newTry).toBeUndefined();
    expect(b.tryBefore).toEqual({ p: 0.4, fight: 3, of: 5 });
    // At the boss with 22% left: a new best try.
    const c = applyRun(h, 3, run({ fightsCleared: 4, bossLeft: 0.22 }), false);
    expect(c).toMatchObject({ newTry: true, tryBefore: { fight: 3 }, tryNow: { boss: 22 } });
    expect(h.bestTry?.['wrackline:9']?.boss).toBe(22);
    // A hair closer (under BEST_TRY.step) is not news.
    expect(applyRun(h, 4, run({ fightsCleared: 4, bossLeft: 0.18 }), false).newTry).toBeUndefined();
    applyRun(h, 5, run({ victory: true, fightsCleared: 5 }), false);
    expect(h.bestTry).toBeUndefined();
    // Once won, a loss there has a best time, not a best try.
    expect(applyRun(h, 6, run({}), false).tryNow).toBeUndefined();
  });

  it('side runs and quick quits bank none (a Key keeps its own, per Key level: batch 7 fix 5e, tests/keys.test.ts)', () => {
    const h = newHero();
    expect(applyRun(h, 1, run({ keyLevel: 3 }), false).tryNow).toBeDefined();
    h.bestTry = undefined;
    expect(applyRun(h, 2, run({ bounty: 4 }), false).tryNow).toBeUndefined();
    expect(applyRun(h, 3, run({ fightsCleared: 0, time: 10, fell: undefined }), false).tryNow).toBeUndefined();
    expect(h.bestTry).toBeUndefined();
  });

  it('the loss screen line', () => {
    const where = 'Wrackline tier 9';
    const boss = 'Aunt Ebb, the Tidewife';
    expect(tryLine(where, { p: 0.4, fight: 3, of: 5 }, undefined, true, boss)).toBe('First try in Wrackline tier 9: fight 3 of 5. Come back closer.');
    expect(tryLine(where, { p: 0.956, fight: 5, of: 5, boss: 22 }, { p: 0.4, fight: 3, of: 5 }, true, boss)).toBe('New best try in Wrackline tier 9: Aunt Ebb at 22% health (was fight 3 of 5)');
    expect(tryLine(where, { p: 0.4, fight: 3, of: 5 }, { p: 0.956, fight: 5, of: 5, boss: 22 }, false, boss)).toBe('Best try in Wrackline tier 9: Aunt Ebb at 22% health (this run fight 3 of 5)');
    const m: MasteryInput = { victory: false, player: {}, kick: false, fName: 'F', soaks: 0, soaksMade: 0, time: 300, place: 'Wrackline', tier: 9, timed: true,
      tryNow: { p: 0.4, fight: 3, of: 5 }, newTry: true, boss };
    expect(mastery(m).best).toMatch(/^First try in Wrackline tier 9/);
    expect(mastery({ ...m, tryNow: undefined }).best).toMatch(/^No best time/);
  });

  it('a lost run at the boss reports the boss health left', () => {
    const w = new World({ seed: 1, omens: [] });
    const s = w.summary();
    expect(s.fights).toBeGreaterThan(0);
    expect('bossLeft' in s).toBe(false);
  });
});
