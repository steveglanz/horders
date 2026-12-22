import { describe, expect, it } from 'vitest';
import { placeFloorTier } from '../sim/content/scaling';
import { DUNGEONS } from '../sim/content/dungeon';

// Batch 16 step 5s (20 Dec 2026): a place's tier row starts at its door.
describe('placeFloorTier', () => {
  it('starts each place at its door', () => {
    expect(placeFloorTier({ maxTier: 4 }, DUNGEONS.coldmarrow.unlockTier)).toBe(4);
    expect(placeFloorTier({ maxTier: 9 }, DUNGEONS.glarewell.unlockTier)).toBe(3);
    expect(placeFloorTier({ maxTier: 9 }, DUNGEONS.kiln.unlockTier)).toBe(1);
  });
  it('never goes above the top tier a hero may play', () => {
    expect(placeFloorTier({ maxTier: 2 }, DUNGEONS.wrackline.unlockTier)).toBe(2);
  });
});
