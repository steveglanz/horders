import { afterAll } from 'vitest';
import { FOE_PACE } from '../sim/world';

/**
 * Seeded full-run tests that pin a fight from before FOE_PACE (12 Dec 2026) call this to walk foes at their own pace in
 * that file only (vitest gives each file its own modules); tests/foe-pace.test.ts covers FOE_PACE itself.
 */
export function paceOff(): void {
  const was = { ...FOE_PACE };
  // At once, not in beforeAll: some files play their runs while vitest collects the tests.
  FOE_PACE.walk = 1; FOE_PACE.boss = 1; FOE_PACE.swingHit = 1; FOE_PACE.windMove = 0.25;
  afterAll(() => { Object.assign(FOE_PACE, was); });
}
