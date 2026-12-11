import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { render } from '../client/audio/synth';
import { SOUNDS, type SoundId } from '../client/audio/sounds';
import { cueFor, PRIORITY, type CueContext } from '../client/audio/cues';
import type { SimEvent } from '../sim/world';
import { soundDistance } from '../tools/sfxdistance';

const R = 22050;
const c: CueContext = { cls: 'bulwark', acting: 0 };
const start = (id: string) => cueFor({ type: 'castStart', index: 0, id, name: id } as SimEvent, c)?.id;
const done = (id: string) => cueFor({ type: 'castDone', x: 0, y: 0, id, name: id } as SimEvent, c)?.id;
// Render each sound once: the fights share many cues, and rendering per pair ran past the 5 s test timeout on CI.
const rendered = new Map<SoundId, Float32Array>();
const pcm = (id: SoundId) => rendered.get(id) ?? (rendered.set(id, render(SOUNDS[id], R)), rendered.get(id)!);

/** Each Fury boss's must-hear sounds in its own fight (Fury moves, its other casts, the shared Fury cues and stings). */
const FIGHTS: Record<string, SoundId[]> = {
  kilnMother: ['bossCrack', 'furyStep', 'swipeWarn', 'rippleWarn', 'turnFireWarn', 'kilnDraw', 'spitLob', 'castWarn', 'enrage', 'phaseKiln', 'surgeReady'],
  bellows: ['bossCrack', 'furyStep', 'gustWarn', 'inhaleWarn', 'castWarn', 'enrage', 'phaseMaelra'],
  glassHeir: ['bossCrack', 'furyStep', 'lanesWarn', 'glintWarn', 'castWarn', 'enrage', 'phaseLens'],
  bankedQueen: ['bossCrack', 'furyStep', 'bankWarn', 'coldSnapWarn', 'snuffOutWarn', 'allFlareWarn', 'longNightWarn', 'snuff', 'castWarn', 'enrage', 'phaseIce'],
  auntEbb: ['bossCrack', 'furyStep', 'tideLaneWarn', 'overflowWarn', 'ebbWarn', 'sinkWarn', 'castWarn', 'enrage', 'phaseHessa'],
  ironUncle: ['bossCrack', 'furyStep', 'anvilWarn', 'chargeWindup', 'ironloadWarn', 'castWarn', 'enrage', 'phaseOndrel'],
  cousinFork: ['bossCrack', 'furyStep', 'turnFireWarn', 'lanesWarn', 'targeted', 'ventWarn', 'scatterWarn', 'bellowWarn', 'flameAlone', 'castWarn', 'enrage', 'phaseYsmeret'],
  cousinStamp: ['bossCrack', 'furyStep', 'afterstrokeWarn', 'platenWarn', 'downstrokeWarn', 'rivetsWarn', 'stampWarn', 'dieCutWarn', 'castWarn', 'enrage', 'phaseOskel'],
};
/** The sim's Fury cast ids (and the Kiln Mother's own moves) and the wind-up each now plays. */
const MOVES: Record<string, SoundId> = {
  kmSwipe: 'swipeWarn', kmRipple: 'rippleWarn', cataclysm: 'rippleWarn',
  bfGust: 'gustWarn', bfInhale: 'inhaleWarn', ghLanes: 'lanesWarn',
  bqBrood: 'bankWarn', bqFloor: 'coldSnapWarn', bqDark: 'snuffOutWarn', bqFlare: 'allFlareWarn',
  aeLane: 'tideLaneWarn', aeCross: 'tideLaneWarn', aeFlood: 'overflowWarn',
  iuSecond: 'anvilWarn', iuRun: 'chargeWindup', csAfter: 'afterstrokeWarn', csPlaten: 'platenWarn',
  cfFork: 'turnFireWarn', cfBridge: 'lanesWarn', cfLash: 'targeted',
};

describe('epic boss sounds (11 Dec 2026): Crack, Fury steps and Fury moves', () => {
  it('cracks and roars on every Fury boss\'s health steps, as must-hear cues, not the generic cast landing', () => {
    expect(done('kmCrack')).toBe('bossCrack');
    expect(done('kmFury')).toBe('furyStep');
    expect(PRIORITY.has('bossCrack')).toBe(true);
    expect(PRIORITY.has('furyStep')).toBe(true);
    // The sim still names them so (one id for every Fury boss), or these cues go silent.
    const sim = readFileSync('sim/world.ts', 'utf8');
    expect(sim).toMatch(/id: 'kmCrack', name: 'Cracked'/);
    expect(sim).toMatch(/id: 'kmFury', name: /);
  });

  it('gives every Fury move its own wind-up instead of castWarn, each a must-hear cue', () => {
    const sim = readFileSync('sim/world.ts', 'utf8');
    for (const [id, want] of Object.entries(MOVES)) {
      expect(sim, id).toContain(`'${id}'`);
      expect(start(id), id).toBe(want);
      expect(PRIORITY.has(want), want).toBe(true);
    }
  });

  it('keeps each fight\'s must-hear sounds apart on a phone (sfxdistance above 0.22)', () => {
    for (const [fight, ids] of Object.entries(FIGHTS)) {
      for (const a of ids) for (const b of ids) if (a < b) {
        const d = soundDistance(pcm(a), pcm(b), R);
        expect(d, `${fight}: ${a} vs ${b} ${d.toFixed(3)}`).toBeGreaterThan(0.22);
      }
    }
  }, 20_000); // renders every pair of each fight's sounds: about 2.7 s alone, so the 5 s default timed out on a busy CI runner
});
