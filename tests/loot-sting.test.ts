/**
 * 1.0 CP3 ember motif in the loot sting (vision v2 sound item 2): each rarity plays a longer run of the motif an
 * octave above level-up (D6, E6, A6, D7), on D like Steve's Suno songs, louder as it gets rarer, and stays apart
 * from its neighbours and from the level-up and victory stings.
 */
import { describe, expect, it } from 'vitest';
import { render, recipeLength, type Recipe } from '../client/audio/synth';
import { SOUNDS, type SoundId } from '../client/audio/sounds';
import { cueFor, DROP_SOUND, type CueContext } from '../client/audio/cues';
import { phoneDb, phoneShare } from '../tools/mixcheck';
import { soundDistance } from '../tools/sfxdistance';
import type { Rarity } from '../sim/content/items';

const R = 22050;
const D = 440 * 2 ** (5 / 12) / 2; // D4
const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
const STINGS = RARITIES.map((r) => DROP_SOUND[r]);
const pitchClasses = (id: SoundId, waves: string[]) =>
  new Set((SOUNDS[id] as Recipe).filter((v) => waves.includes(v.wave)).map((v) => ((Math.round(12 * Math.log2((v.f2 ?? v.f) / D)) % 12) + 12) % 12));

describe('loot sting', () => {
  it('has its own sting per rarity, and a drop event plays it with no pitch jitter', () => {
    expect(new Set(STINGS).size).toBe(6);
    for (const r of RARITIES) {
      const c = cueFor({ type: 'drop', rarity: r } as never, {} as CueContext);
      expect(c, r).toEqual({ id: DROP_SOUND[r] });
    }
  });

  it('plays only motif notes (D, E, A) with no third; the chest rolls the same notes', () => {
    for (const id of [...STINGS, 'chest'] as SoundId[]) {
      const notes = pitchClasses(id, ['sine', 'saw']);
      for (const pc of notes) expect([0, 2, 7], `${id} plays ${pc}`).toContain(pc);
      const all = pitchClasses(id, ['sine', 'saw', 'tri', 'square']);
      expect(all.has(3) || all.has(4), `${id} has a third`).toBe(false);
    }
  });

  it('gets louder with rarity on a phone, near the old levels (Common -27.9 dB ... Mythic -21.9 dB)', () => {
    const db = STINGS.map((id) => phoneDb(render(SOUNDS[id], R), R));
    for (let k = 1; k < db.length; k++) expect(db[k] - db[k - 1], STINGS[k]).toBeGreaterThan(0.6);
    expect(Math.abs(db[0] + 27.9)).toBeLessThan(1);
    expect(Math.abs(db[5] + 21.9)).toBeLessThan(1.2);
    for (const id of STINGS) expect(phoneShare(render(SOUNDS[id], R), R), id).toBeGreaterThan(0.25);
  });

  it('grows longer with rarity and stays under 2 s', () => {
    const len = STINGS.map((id) => recipeLength(SOUNDS[id]));
    for (let k = 1; k < len.length; k++) expect(len[k]).toBeGreaterThan(len[k - 1]);
    expect(len[5]).toBeLessThan(2);
  });

  it('every sting stays apart from the others and from level-up and victory (sfxdistance bar 0.22)', () => {
    const ids = [...STINGS, 'chest', 'levelUp', 'victory'] as SoundId[];
    const x = new Map(ids.map((id) => [id, render(SOUNDS[id], R)]));
    for (const a of STINGS) for (const b of ids) {
      if (a === b || (STINGS.indexOf(b) >= 0 && STINGS.indexOf(b) < STINGS.indexOf(a))) continue;
      expect(soundDistance(x.get(a)!, x.get(b)!, R), `${a} vs ${b}`).toBeGreaterThan(0.22);
    }
  });
});
