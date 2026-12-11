/**
 * Step 4 of the 11 Dec batch (roadmap.md "Next batch"): a beaten best time on the mastery card gets its own chime
 * (newBest), level with the other end-screen unlocks and unlike them, and the run chips use plain words.
 */
import { describe, expect, it } from 'vitest';
import { render } from '../client/audio/synth';
import { SOUNDS } from '../client/audio/sounds';
import { rewardCues } from '../client/audio/rewards';
import { phoneDb } from '../tools/mixcheck';
import { soundDistance } from '../tools/sfxdistance';

const R = 22050;
const base = { heroXp: 0, items: [], levelsGained: 0, embersGained: 0 };

describe('new best chime', () => {
  it('rings when a run beats its old best, not on a first win (the fanfare has it) or a slower win', () => {
    expect(rewardCues({ ...base, newBest: true, bestBefore: 300 } as never).map((c) => c.id)).toEqual(['newBest']);
    expect(rewardCues({ ...base, newBest: true } as never)).toEqual([]);
    expect(rewardCues({ ...base, bestBefore: 300 } as never)).toEqual([]);
  });

  it('sits level with unlock on a phone (within 1 dB) and sounds unlike every other end-screen chime', () => {
    const n = render(SOUNDS.newBest, R);
    expect(Math.abs(phoneDb(n, R) - phoneDb(render(SOUNDS.unlock, R), R))).toBeLessThan(1);
    for (const id of ['victory', 'unlock', 'seenNew', 'achievement', 'keyUp', 'keyFast', 'bountyPaid', 'blueprint'] as const) {
      expect(soundDistance(n, render(SOUNDS[id], R), R), id).toBeGreaterThan(0.22);
    }
  });
});
