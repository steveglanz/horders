/**
 * 1.0 CP3 ember motif, the defeat sting (teams/sound.md 11 Dec queue B8). A lost run is a setback, not a punishment:
 * the opening's first loss is scripted ("She boiled over", then the Forge and a rematch, client/opening.ts LOSS_LINES).
 * So the motif starts its climb (D, E), breaks off, falls to A and settles on a low open D/A fifth with no third (the
 * old sting was a falling D-minor triad, A F D), and one quiet spark on the high D says the fire is still lit.
 */
import { describe, expect, it } from 'vitest';
import { render, recipeLength } from '../client/audio/synth';
import { SOUNDS } from '../client/audio/sounds';
import { phoneDb, phoneShare } from '../tools/mixcheck';
import { soundDistance } from '../tools/sfxdistance';

const R = 22050;
const D = 440 * 2 ** (5 / 12) / 2; // D4
const semis = (f: number) => Math.round(12 * Math.log2(f / D));

describe('defeat sting', () => {
  it('plays only D, E and A: no third, so it reads as a pause, not a minor-key dirge', () => {
    const notes = SOUNDS.defeat.filter((v) => v.wave === 'sine' || v.wave === 'saw');
    expect([...new Set(notes.map((v) => ((semis(v.f2 ?? v.f) % 12) + 12) % 12))].sort((a, b) => a - b)).toEqual([0, 2, 7]);
    const all = new Set(SOUNDS.defeat.filter((v) => v.wave !== 'noise').map((v) => ((semis(v.f) % 12) + 12) % 12));
    expect(all.has(3) || all.has(4)).toBe(false);
  });

  it('starts the motif (D, E) and breaks off downward onto a low D', () => {
    const tonal = SOUNDS.defeat.filter((v) => v.wave !== 'noise' && (v.vol ?? 0) >= 0.2).sort((a, b) => (a.delay ?? 0) - (b.delay ?? 0));
    expect(tonal.slice(0, 2).map((v) => semis(v.f))).toEqual([12, 14]); // D5, E5
    const landing = tonal.filter((v) => (v.delay ?? 0) > 0.6);
    expect(Math.min(...landing.map((v) => semis(v.f)))).toBeLessThanOrEqual(-12); // D3 or lower
  });

  it('is heard on a phone but stays well under victory (-26.2 dB within 1 dB; victory is -21.7)', () => {
    const x = render(SOUNDS.defeat, R);
    expect(Math.abs(phoneDb(x, R) + 26.2)).toBeLessThan(1);
    expect(phoneDb(render(SOUNDS.victory, R), R) - phoneDb(x, R)).toBeGreaterThan(3);
    expect(phoneShare(x, R)).toBeGreaterThan(0.25);
  });

  it('ends before the first end-screen chime (1.8 s)', () => {
    expect(recipeLength(SOUNDS.defeat)).toBeLessThan(1.8);
  });

  it('stays unlike the other stings and end-screen chimes (sfxdistance bar 0.22)', () => {
    const x = render(SOUNDS.defeat, R);
    for (const id of ['victory', 'levelUp', 'unlock', 'seenNew', 'achievement', 'seasonUp', 'inSeason', 'keyUp', 'keyFast', 'keyDown', 'bountyPaid', 'blueprint', 'chest', 'drop', 'dropRare', 'dropEpic', 'dropMythic', 'reviveLost'] as const) {
      expect(soundDistance(x, render(SOUNDS[id], R), R), id).toBeGreaterThan(0.22);
    }
  });
});
