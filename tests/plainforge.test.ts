// Batch 9 fix 2b: past the caps a plain win at the best beaten tier pays toward the Forge.
import { describe, expect, it } from 'vitest';
import { KEYS, keyEmbers } from '../sim/content/keys';
import { SOLO_DUNGEON_IDS, type DungeonId } from '../sim/content/dungeon';
import { applyRun, grownPlace, newHero, plainForgeEmbers, type HeroProfile } from '../sim/hero';
import { endBrief } from '../client/endbrief';
import type { RunSummary } from '../sim/world';

const win = (dungeon: DungeonId, over: Partial<RunSummary> = {}): RunSummary => ({
  victory: true, tier: 15, time: 300, kills: 80, level: 20, damageDealt: 9000, talents: {}, dungeon, fightsCleared: 5, ...over,
});

/** Past both caps, every tier-15 first win taken, no built-up fire anywhere. Best Key +48 in the Glarewell. */
function capped(): HeroProfile {
  const h = newHero();
  h.level = 20;
  h.maxTier = 16;
  h.runs = 100;
  h.bestClear = Object.fromEntries(SOLO_DUNGEON_IDS.map((d) => [`${d}:15`, 200]));
  h.fireTaken = Object.fromEntries(SOLO_DUNGEON_IDS.map((d) => [d, 100]));
  h.keys = { glarewell: 48 };
  h.keyBest = { glarewell: 48 };
  return h;
}

describe('plain wins past the caps pay toward the Forge (batch 9 fix 2b)', () => {
  it('pays half a Key win at the place\'s Key level, floor included, and says so on the short end screen', () => {
    const h = capped();
    expect(grownPlace(h)).toBeUndefined();
    // Wrackline has no Key of its own: the floor puts it at +48 - floorGap.
    const want = Math.floor(keyEmbers(48 - KEYS.floorGap, true) * KEYS.plainShare);
    expect(plainForgeEmbers(h, win('wrackline'))).toBe(want);
    const before = h.embers;
    const r = applyRun(h, 1, win('wrackline'), false);
    expect(r.forgeEmbers).toBe(want);
    expect(h.embers - before).toBeGreaterThanOrEqual(want + (r.carriedEmbers ?? 0));
    expect(endBrief({ victory: true, forge: want }, 9)).toContain(`Toward the Forge: +${want} embers`);
  });

  it('matches a lost Key at the same level, so a Key win still pays more', () => {
    const h = capped();
    expect(plainForgeEmbers(h, win('glarewell'))).toBe(keyEmbers(48, false));
    expect(plainForgeEmbers(h, win('glarewell'))).toBeLessThan(keyEmbers(48, true));
  });

  it('pays nothing below the caps, on a loss, a Key, a Quick Delve, a Boss Rush, a low tier or a group place', () => {
    const h = capped();
    expect(plainForgeEmbers(h, win('kiln', { victory: false }))).toBe(0);
    expect(plainForgeEmbers(h, win('kiln', { keyLevel: 10 }))).toBe(0);
    expect(plainForgeEmbers(h, win('kiln', { bounty: 3 }))).toBe(0);
    expect(plainForgeEmbers(h, win('kiln', { rush: { leg: 1, of: 3 } }))).toBe(0);
    expect(plainForgeEmbers(h, win('kiln', { tier: 12 }))).toBe(0);
    expect(plainForgeEmbers(h, win('pressworks' as DungeonId))).toBe(0);
    h.level = 19;
    expect(plainForgeEmbers(h, win('kiln'))).toBe(0);
    h.level = 20;
    h.maxTier = 15;
    expect(plainForgeEmbers(h, win('kiln', { tier: 14 }))).toBe(0);
  });

  it('never pays on top of the built-up fire', () => {
    const h = capped();
    h.runs = 110;
    h.fireTaken = { kiln: 100, foundry: 105, glarewell: 106, coldmarrow: 107, wrackline: 108 };
    expect(grownPlace(h)).toBe('kiln');
    const r = applyRun(h, 1, win('kiln'), false);
    expect(r.fireEmbers).toBeGreaterThan(0);
    expect(r.forgeEmbers).toBeUndefined();
  });
});
