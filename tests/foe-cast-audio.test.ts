import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { render } from '../client/audio/synth';
import { SOUNDS, type SoundId } from '../client/audio/sounds';
import { cueFor, PRIORITY, THROTTLE, type CueContext } from '../client/audio/cues';
import { World, type SimEvent } from '../sim/world';
import { phoneDb } from '../tools/mixcheck';
import { soundDistance } from '../tools/sfxdistance';

const R = 22050;
const c: CueContext = { cls: 'bulwark', acting: 0 };
const start = (id: string) => cueFor({ type: 'castStart', index: 0, id, name: id } as SimEvent, c)?.id ?? null;
const pcm = (id: SoundId) => render(SOUNDS[id], R);

/** Sound brief B6 (11 Dec 2026): the casts that still played the generic castWarn, and what each plays now. */
const CASTS: Record<string, SoundId> = {
  lensSweep: 'lensSweepWarn', twinBrand: 'brandWarn', brand: 'brandWarn', glare: 'glareWarn', homeward: 'homewardWarn',
  hammerSweep: 'sweepWarn', choir: 'choirWarn', undertow: 'undertowWarn', thinIce: 'thinIceWarn', emberSpill: 'scatterWarn', groundPound: 'poundWarn', snap: 'snapWarn',
  slam: 'slamWarn', spit: 'spitLob', gorge: 'gorgeWarn', mirror: 'mirrorWarn', flare: 'flareWarn', rekindle: 'rekindleWarn',
};
/** Each place's must-hear sounds that can play together with the new ones. */
const PLACES: Record<string, SoundId[]> = {
  kiln: ['snapWarn', 'poundWarn', 'slamWarn', 'spitLob', 'gorgeWarn', 'chargeWindup', 'bashWarn', 'castWarn', 'packWake', 'targeted', 'swipeWarn', 'rippleWarn', 'turnFireWarn', 'kilnDraw'],
  foundry: ['mirrorWarn', 'slamWarn', 'flareWarn', 'rekindleWarn', 'undertowWarn', 'anchorWarn', 'castWarn', 'gustWarn', 'inhaleWarn', 'tideTurn', 'packWake', 'targeted'],
  glarewell: ['glareWarn', 'brandWarn', 'lensSweepWarn', 'lanesWarn', 'glintWarn', 'searingWarn', 'castWarn', 'packWake', 'targeted'],
  coldmarrow: ['thinIceWarn', 'coldSnapWarn', 'snuffOutWarn', 'allFlareWarn', 'bankWarn', 'longNightWarn', 'snuff', 'frostLace', 'snufferTide', 'castWarn', 'packWake'],
  hammerdeep: ['homewardWarn', 'choirWarn', 'sweepWarn', 'anvilWarn', 'chargeWindup', 'ironloadWarn', 'castWarn', 'snapWarn', 'poundWarn', 'slamWarn', 'packWake'],
  hoard: ['scatterWarn', 'gorgeWarn', 'lastMealWarn', 'inhaleWarn', 'bankWarn', 'swallowed', 'castWarn'],
};

describe('foe and boss cast sounds (sound brief B6, 11 Dec 2026)', () => {
  it('gives every listed cast its own wind-up instead of castWarn, each a must-hear cue the sim still names', () => {
    const sim = readFileSync('sim/world.ts', 'utf8');
    for (const [id, want] of Object.entries(CASTS)) {
      expect(sim, id).toContain(`'${id}'`);
      expect(start(id), id).toBe(want);
      expect(PRIORITY.has(want), want).toBe(true);
    }
  });

  it('leaves no cast the sim starts on the generic castWarn except the ones still waiting their turn', () => {
    const sim = readFileSync('sim/world.ts', 'utf8');
    const ids = new Set([...sim.matchAll(/startCast\([^,]+,\s*'(\w+)'/g), ...sim.matchAll(/type: 'castStart', index: [^,]+, id: '(\w+)'/g)].map((m) => m[1]));
    const generic = [...ids].filter((id) => start(id) === 'castWarn');
    expect(generic).toEqual([]);
  });

  it('stays quiet where another cue on the same tick already says it (Swallow, the seals\' Court Ward)', () => {
    expect(start('swallow')).toBeNull();
    expect(start('courtWard')).toBeNull();
    expect(cueFor({ type: 'sealJob', stage: 'start', x: 0, y: 0, left: 3 } as SimEvent, c)?.id).toBe('sealWard');
    expect(PRIORITY.has('sealWard')).toBe(false);
  });

  it('keeps the new wind-ups at the phone level of the castWarn they replace (within 3 dB) and apart in each place', () => {
    for (const id of new Set(Object.values(CASTS))) {
      const db = phoneDb(pcm(id), R);
      expect(db, id).toBeGreaterThan(phoneDb(pcm('castWarn'), R) - 4);
      expect(db, id).toBeLessThan(phoneDb(pcm('castWarn'), R) + 1);
    }
    for (const [place, ids] of Object.entries(PLACES)) {
      for (const a of ids) for (const b of ids) if (a < b) {
        const d = soundDistance(pcm(a), pcm(b), R);
        expect(d, `${place}: ${a} vs ${b} ${d.toFixed(3)}`).toBeGreaterThan(0.22);
      }
    }
  });

  it('throttles the trash wind-ups a pack shares, as castWarn was', () => {
    for (const id of ['snapWarn', 'slamWarn', 'poundWarn', 'flareWarn', 'glareWarn', 'brandWarn'] as SoundId[]) expect(THROTTLE[id], id).toBeGreaterThan(0.3);
  });
});

describe('foe swings (FOE_SWING, sound brief B2, 11 Dec 2026)', () => {
  it('fires a foeSwing event as a foe winds up, and plays a quiet ordinary whoosh (a boss its heavier one)', () => {
    const w = new World({ seed: 3, dungeon: 'kiln', tier: 1, omens: [], cls: 'bulwark' });
    let seen: Extract<SimEvent, { type: 'foeSwing' }> | undefined;
    for (let t = 0; t < 60 * 120 && !seen; t++) {
      w.step({ x: 0, y: 0 });
      seen = w.events.find((e) => e.type === 'foeSwing') as typeof seen;
    }
    expect(seen).toBeDefined();
    expect(cueFor(seen!, c)?.id).toBe(seen!.boss ? 'bossSwing' : 'foeSwing');
    expect(cueFor({ ...seen!, boss: false }, c)?.id).toBe('foeSwing');
    expect(cueFor({ ...seen!, boss: true }, c)?.id).toBe('bossSwing');
    for (const id of ['foeSwing', 'bossSwing'] as SoundId[]) {
      expect(PRIORITY.has(id), id).toBe(false);
      // Under the hit that lands from it, so a swing never reads as damage taken.
      expect(phoneDb(pcm(id), R), id).toBeLessThan(phoneDb(pcm('hurt'), R) - 3);
      expect(THROTTLE[id], id).toBeGreaterThan(0);
    }
  });
});
