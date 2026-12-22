// Batch 6 fix step 6c: built-up fire names one older solo place worth going back to, and pays a win there.
import { describe, expect, it } from 'vitest';
import { keyEmbers } from '../sim/content/keys';
import { SOLO_DUNGEON_IDS, type DungeonId } from '../sim/content/dungeon';
import { applyRun, grownEmbers, grownPlace, GROWN, newHero, type HeroProfile } from '../sim/hero';
import type { RunSummary } from '../sim/world';

const win = (dungeon: DungeonId, over: Partial<RunSummary> = {}): RunSummary => ({
  victory: true, tier: 15, time: 300, kills: 80, level: 20, damageDealt: 9000, talents: {}, dungeon, fightsCleared: 5, ...over,
});

/** A hero past tier 15 with every solo place's tier-15 first win already taken. */
function capped(): HeroProfile {
  const h = newHero();
  h.level = 20;
  h.maxTier = 16;
  h.runs = 100;
  h.bestClear = Object.fromEntries(SOLO_DUNGEON_IDS.map((d) => [`${d}:15`, 200]));
  h.fireTaken = Object.fromEntries(SOLO_DUNGEON_IDS.map((d) => [d, 100]));
  return h;
}

describe('built-up fire (batch 6 fix 6c)', () => {
  it('stays shut before tier 15 is beaten and while an older place still pays a first win', () => {
    const h = capped();
    h.runs = 200;
    expect(grownPlace(h)).toBe('kiln');
    h.maxTier = 15;
    expect(grownPlace(h)).toBeUndefined();
    h.maxTier = 16;
    delete h.bestClear!['foundry:15'];
    expect(grownPlace(h)).toBeUndefined();
  });

  it('names the open solo place won longest ago, once it is GROWN.after delves back', () => {
    const h = capped();
    h.fireTaken = { kiln: 100, foundry: 96, glarewell: 99, coldmarrow: 100, wrackline: 100 };
    h.runs = 96 + GROWN.after - 1;
    expect(grownPlace(h)).toBeUndefined();
    h.runs = 96 + GROWN.after;
    expect(grownPlace(h)).toBe('foundry');
  });

  it('a win there at tier 15 pays GROWN.share of what the best Key pays and moves the pointer on; a loss or a low tier does not', () => {
    const h = capped();
    h.keyBest = { wrackline: 20 };
    h.runs = 100 + GROWN.after;
    h.fireTaken = { kiln: 100, foundry: 101, glarewell: 102, coldmarrow: 103, wrackline: 110 };
    expect(grownPlace(h)).toBe('kiln');
    expect(grownEmbers(h)).toBe(Math.floor(GROWN.share * keyEmbers(20, true)));
    expect(applyRun(h, 1, win('kiln', { victory: false, fightsCleared: 2 }), false).fireEmbers).toBeUndefined();
    expect(applyRun(h, 2, win('kiln', { tier: 9 }), false).fireEmbers).toBeUndefined();
    expect(grownPlace(h)).toBe('kiln');
    const embers = h.embers;
    const r = applyRun(h, 3, win('kiln'), false);
    expect(r.fireEmbers).toBe(Math.floor(GROWN.share * keyEmbers(20, true)));
    expect(h.embers - embers).toBe((r.carriedEmbers ?? 0) + r.fireEmbers! + (r.collectionRewards ?? []).reduce((a, c) => a + c.embers, 0) + (r.achievements ?? []).reduce((a, c) => a + c.embers, 0));
    expect(grownPlace(h)).toBe('foundry');
  });

  it('a Key win there takes it too, a Quick Delve never does, and with no Key won it pays the floor', () => {
    const h = capped();
    h.runs = 100 + GROWN.after;
    expect(grownEmbers(h)).toBe(GROWN.minEmbers);
    expect(applyRun(h, 1, win('kiln', { bounty: 5 }), false).fireEmbers).toBeUndefined();
    expect(grownPlace(h)).toBe('kiln');
    expect(applyRun(h, 2, win('kiln', { keyLevel: 2 }), false).fireEmbers).toBe(GROWN.minEmbers);
    expect(grownPlace(h)).toBe('foundry');
  });

  it('every win at the best tier in a place keeps its fire from building, so the place you farm is never named', () => {
    const h = capped();
    for (let k = 0; k < 20; k++) applyRun(h, k, win('wrackline', { keyLevel: 3 }), false);
    expect(grownPlace(h)).toBe('kiln');
    expect(h.fireTaken?.wrackline).toBe(h.runs);
  });
});
