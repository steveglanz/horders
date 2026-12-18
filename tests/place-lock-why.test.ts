import { describe, expect, it } from 'vitest';
import { placeLock, placeLockWhy } from '../sim/journal';
import { DUNGEON_IDS } from '../sim/content/dungeon';

// Batch 14 fix 7g: a tapped locked door says what opens it; an open door says nothing.
describe('placeLockWhy', () => {
  it('names the tier and the tier to win', () => {
    expect(placeLockWhy({ maxTier: 5, level: 20 }, 'ashvents')).toBe('Opens at tier 7. Win tier 6 to open it.');
  });
  it('names the hero level and the level now', () => {
    expect(placeLockWhy({ maxTier: 9, level: 7 }, 'ashvents')).toBe('Opens when your hero reaches level 9 (now 7).');
  });
  it('names both when both are short', () => {
    expect(placeLockWhy({ maxTier: 2, level: 3 }, 'ashvents')).toBe('Opens at tier 7 and hero level 9. Win tier 6 to open tier 7.');
  });
  it('has a line for every locked door and none for an open one', () => {
    for (const hero of [{ maxTier: 1, level: 1 }, { maxTier: 6, level: 10 }, { maxTier: 15, level: 20 }]) {
      for (const id of DUNGEON_IDS) expect(!!placeLockWhy({ ...hero, sealBroken: true }, id)).toBe(!!placeLock({ ...hero, sealBroken: true }, id));
    }
  });
});
