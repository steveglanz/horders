import { describe, expect, it } from 'vitest';
import { placeLock, placesToTell } from '../sim/journal';

// Batch 6 step 2 (roadmap "Every door found"): a newly opened place is picked once on the town's Delve button.
describe('new places one tap from town', () => {
  const seenAll = ['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline', 'hammerdeep'].map((d) => `${d}:wave:ring`);
  it('tells a level-9 hero at tier 9 about the Ashvents, once', () => {
    const h = { maxTier: 9, level: 9, seen: seenAll };
    expect(placesToTell(h, [])).toEqual(['ashvents']);
    expect(placesToTell(h, ['ashvents'])).toEqual([]);
    // Level 8: the Ashvents door is shut, nothing new.
    expect(placesToTell({ ...h, level: 8 }, [])).toEqual([]);
  });
  it('never tells the Kiln, a place already entered, and tells the Hammerdeep from tier 4', () => {
    expect(placesToTell({ maxTier: 1, level: 1 }, [])).toEqual([]);
    expect(placesToTell({ maxTier: 2, level: 2 }, [])).toEqual(['foundry']);
    expect(placesToTell({ maxTier: 2, level: 2, seen: ['foundry:wave:ring'] }, [])).toEqual([]);
    expect(placesToTell({ maxTier: 3, level: 6, seen: seenAll.slice(0, 5) }, [])).toEqual([]);
    expect(placesToTell({ maxTier: 4, level: 6, seen: seenAll.slice(0, 5) }, [])).toEqual(['hammerdeep']);
  });
  it('lists every new place oldest first (the hub picks the last)', () => {
    expect(placesToTell({ maxTier: 12, level: 18, seen: seenAll }, [])).toEqual(['ashvents', 'pressworks', 'crucible', 'hoard', 'smeltery', 'flue']);
  });
  it('says what opens a locked door', () => {
    expect(placeLock({ maxTier: 9, level: 9 }, 'ashvents')).toBe('');
    expect(placeLock({ maxTier: 9, level: 9 }, 'crucible')).toBe('Level 15');
    expect(placeLock({ maxTier: 6, level: 20 }, 'crucible')).toBe('Tier 8');
  });
});
