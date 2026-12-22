// Batch 14 step 6 (18 Dec 2026): a Flue chimney's stack hides while the hero fights behind its foot, so the raid's
// named fight by the boss door is seen; it stays up when the hero is in front of it or in another room.
import { describe, expect, it } from 'vitest';
import { FLUE_STACK, flueStackHides } from '../client/hd2d/landmarks';

describe('flue stack hides over a fight behind it', () => {
  const p = { x: 0, z: -40, size: 3 };
  const foot = p.z - FLUE_STACK.back * p.size;
  it('hides with the hero just behind the foot', () => expect(flueStackHides([p], 0, foot - 2)).toBe(true));
  it('stays up with the hero in front of the foot', () => expect(flueStackHides([p], 0, foot + 3)).toBe(false));
  it('stays up with the hero off to the side', () => expect(flueStackHides([p], 8, foot - 2)).toBe(false));
  // Batch 16 step 5g: past the stack's lean but under its top's sight line from the camera (co-op duo's dark slab).
  it('hides with the hero past the lean, under the top', () => expect(flueStackHides([p], 0, foot - 8)).toBe(true));
  // Batch 16 step 5g: a chimney well behind the hero (toward the camera) folds away too; it stood at the picture's bottom.
  it('hides for a chimney far south of the hero (another room)', () => expect(flueStackHides([p], 0, foot - 30)).toBe(true));
  it('hides for a chimney behind the hero off to the side', () => expect(flueStackHides([p], 8, foot - 30)).toBe(true));
  it('stays up for a chimney far north of the hero (at the back of the picture)', () => expect(flueStackHides([p], 0, foot + 20)).toBe(false));
});
