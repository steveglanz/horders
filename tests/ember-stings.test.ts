/**
 * 1.0 CP3 ember motif (vision v2 sound item 2): the level-up and victory stings share one four-note motif on D
 * (D, E, A, D), the key Steve's Suno songs measure in (chroma of client/public/music/*.m4a, 11 Dec 2026: D and A
 * strongest, third unclear), so they sit over the music. Levels stay where the old C-major stings were.
 */
import { describe, expect, it } from 'vitest';
import { render, recipeLength } from '../client/audio/synth';
import { SOUNDS } from '../client/audio/sounds';
import { GRATE_LIFT_AFTER } from '../client/audio/cues';
import { phoneDb, phoneShare } from '../tools/mixcheck';
import { soundDistance } from '../tools/sfxdistance';

const R = 22050;
const D = 440 * 2 ** (5 / 12) / 2; // D4
/** Pitch class of the voices, in semitones above D. `waves` picks them: sine and saw are the notes themselves, tri adds
 *  the chimes' third partial (a fifth above each note, so E's is a quiet B). A glide counts where it lands (the horn scoops up
 *  from 3% flat). */
const pitchClasses = (id: 'levelUp' | 'victory', waves: string[]) =>
  new Set(SOUNDS[id].filter((v) => waves.includes(v.wave)).map((v) => ((Math.round(12 * Math.log2((v.f2 ?? v.f) / D)) % 12) + 12) % 12));

describe('ember motif stings', () => {
  it('play only D, E and A: no third, so they fit the songs in either mode', () => {
    for (const id of ['levelUp', 'victory'] as const) {
      expect([...pitchClasses(id, ['sine', 'saw'])].sort((a, b) => a - b), id).toEqual([0, 2, 7]);
      const all = pitchClasses(id, ['sine', 'saw', 'tri', 'square']);
      expect(all.has(3) || all.has(4), `${id} has a third`).toBe(false);
    }
  });

  it('stay level with the old stings on a phone (levelUp -20.3 dB, victory -21.7 dB, within 1 dB)', () => {
    const lu = render(SOUNDS.levelUp, R), v = render(SOUNDS.victory, R);
    expect(Math.abs(phoneDb(lu, R) + 20.3)).toBeLessThan(1);
    expect(Math.abs(phoneDb(v, R) + 21.7)).toBeLessThan(1);
    expect(phoneShare(lu, R)).toBeGreaterThan(0.25);
    expect(phoneShare(v, R)).toBeGreaterThan(0.25);
  });

  it('fit their slots: victory ends before the first unlock chime (1.8 s), level-up has rung out by the grate lift', () => {
    expect(recipeLength(SOUNDS.victory)).toBeLessThan(1.8);
    expect(recipeLength(SOUNDS.levelUp)).toBeLessThan(GRATE_LIFT_AFTER + 0.1);
  });

  it('victory stays unlike every end-screen chime that follows it (sfxdistance bar 0.22)', () => {
    const v = render(SOUNDS.victory, R);
    for (const id of ['unlock', 'seenNew', 'achievement', 'seasonUp', 'inSeason', 'keyUp', 'keyFast', 'keyDown', 'bountyPaid', 'blueprint', 'defeat'] as const) {
      expect(soundDistance(v, render(SOUNDS[id], R), R), id).toBeGreaterThan(0.22);
    }
  });
});
