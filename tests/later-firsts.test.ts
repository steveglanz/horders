import { describe, expect, it } from 'vitest';
import { DUNGEONS } from '../sim/content/dungeon';
import { firstClearHere, firstWinPlaces, newHero, placeOpen } from '../sim/hero';

// Batch 4 fix step 6c (15 Dec 2026): something new in hours 2-5, and a reason to go back to an older place.
describe('later firsts (batch 4 fix step 6c)', () => {
  it('the later group places open by hero level, one or two an hour', () => {
    const h = newHero();
    h.maxTier = 16;
    h.level = 8;
    expect(placeOpen(h, 'hammerdeep')).toBe(true);
    expect(placeOpen(h, 'ashvents')).toBe(false);
    h.level = 9;
    expect(placeOpen(h, 'ashvents')).toBe(true);
    expect(placeOpen(h, 'pressworks')).toBe(false);
    const levels = (Object.keys(DUNGEONS) as (keyof typeof DUNGEONS)[]).map((d) => DUNGEONS[d].openLevel ?? 0).filter(Boolean);
    expect(levels).toEqual([9, 12, 15, 16, 17, 18]);
    // The unlock tier still gates (and tunes) them.
    h.maxTier = 6;
    h.level = 20;
    expect(placeOpen(h, 'ashvents')).toBe(false);
    expect(placeOpen(h, 'wrackline')).toBe(true);
  });

  it('every solo place pays its own first win at the best beaten tier, once', () => {
    const h = newHero();
    h.maxTier = 13;
    h.level = 11;
    // The unbeaten top tier pays everywhere, as before.
    expect(firstClearHere(h, 'foundry', 13)).toBe(true);
    // Tier 12 was won in the Wrackline only: the older places still pay a first win there.
    h.bestClear = { 'wrackline:12': 300 };
    expect(firstClearHere(h, 'wrackline', 12)).toBe(false);
    expect(firstClearHere(h, 'foundry', 12)).toBe(true);
    expect(firstWinPlaces(h)).toEqual({ tier: 12, places: ['kiln', 'foundry', 'glarewell', 'coldmarrow'] });
    // Not two tiers down, and not a group place.
    expect(firstClearHere(h, 'foundry', 11)).toBe(false);
    expect(firstClearHere(h, 'hammerdeep', 12)).toBe(false);
    // Not in hour one: from the Legendary rung (tier 10) only.
    h.maxTier = 10;
    expect(firstClearHere(h, 'foundry', 9)).toBe(false);
    expect(firstWinPlaces(h).places).toEqual([]);
    // Past the top (tier 15 beaten): tier 15 in every place not yet won there.
    h.maxTier = 16;
    h.bestClear = { 'wrackline:15': 300, 'kiln:15': 280 };
    expect(firstWinPlaces(h).places).toEqual(['foundry', 'glarewell', 'coldmarrow']);
  });
});
