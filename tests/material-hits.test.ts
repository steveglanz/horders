import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { render } from '../client/audio/synth';
import { SOUNDS, type SoundId } from '../client/audio/sounds';
import { CRIT_SOUND, cueFor, HIT_SOUND, MATERIAL, PRIORITY, THROTTLE, throttleKey, type CueContext, type Material } from '../client/audio/cues';
import { VARIANTS } from '../client/audio/variants';
import { ENEMIES, type EnemyKind } from '../sim/content/enemies';
import type { SimEvent } from '../sim/world';
import { phoneShare } from '../tools/mixcheck';
import { soundDistance } from '../tools/sfxdistance';

// Hits by material (11 Dec 2026, sound brief B4; vision v2's five materials): a hit sounds like what it strikes.
const R = 22050;
const pcm = (id: SoundId) => render(SOUNDS[id], R);
const db = (id: SoundId) => { const x = pcm(id); let e = 0; for (const v of x) e += v * v; return 10 * Math.log10(e / R); };
const MATS: Material[] = ['clay', 'iron', 'fire', 'steam', 'glass'];
const c: CueContext = { cls: 'bulwark', acting: 0 };
const hit = (kind: EnemyKind | undefined, crit = false): SimEvent => ({ type: 'hit', x: 0, y: 0, amount: 10, crit, hero: 0, ...(kind ? { kind } : {}) });
const sim = readFileSync('sim/world.ts', 'utf8');

describe('hits by material', () => {
  it('names the struck foe on every hit the sim sends', () => {
    const pushes = sim.match(/this\.events\.push\(\{ type: 'hit'[^\n]*/g) ?? [];
    expect(pushes.length).toBeGreaterThan(0);
    for (const p of pushes) expect(p).toContain('kind: e.kind');
  });

  it('gives every foe a material, and every material is used', () => {
    expect(Object.keys(MATERIAL).sort()).toEqual(Object.keys(ENEMIES).sort());
    for (const m of MATS) expect(Object.values(MATERIAL), m).toContain(m);
  });

  it('plays the material\'s hit and crit, and clay (the old hit) when no foe is named', () => {
    expect(cueFor(hit(undefined), c)?.id).toBe('hit');
    expect(cueFor(hit('ashling'), c)?.id).toBe('hit');
    expect(cueFor(hit('anvilGuard'), c)?.id).toBe('hitIron');
    expect(cueFor(hit('cinderhound'), c)?.id).toBe('hitFire');
    expect(cueFor(hit('ashbuck'), c)?.id).toBe('hitSteam');
    expect(cueFor(hit('glassWarden'), c)?.id).toBe('hitGlass');
    expect(cueFor(hit('glassWarden', true), c)?.id).toBe('critGlass');
    expect(cueFor(hit('kilnMother', true), c)?.id).toBe('crit');
    // A glance still glances, whatever it struck.
    expect(cueFor({ ...hit('anvilGuard'), glance: true } as SimEvent, c)?.id).toBe('glance');
  });

  it('keeps each material within 1 dB of the clay hit (crits within 2 dB of the clay crit), so the busy mix is unchanged', () => {
    for (const m of MATS) {
      expect(Math.abs(db(HIT_SOUND[m]) - db('hit')), m).toBeLessThan(1);
      expect(Math.abs(db(CRIT_SOUND[m]) - db('crit')), m).toBeLessThan(2);
    }
  });

  it('shares one throttle clock per hit and per crit, with takes, short, ordinary and heard on a phone', () => {
    for (const m of MATS) for (const [id, base] of [[HIT_SOUND[m], 'hit'], [CRIT_SOUND[m], 'crit']] as [SoundId, SoundId][]) {
      expect(throttleKey(id), id).toBe(base);
      expect(THROTTLE[throttleKey(id)], id).toBeDefined();
      expect(VARIANTS[id], id).toBe(VARIANTS[base]);
      expect(PRIORITY.has(id), id).toBe(false);
      expect(pcm(id).length / R, id).toBeLessThan(0.2);
      expect(phoneShare(pcm(id), R), id).toBeGreaterThan(0.25);
    }
  });

  it('keeps the five hits apart on a phone (sfxdistance above 0.22), and the crits apart too (above 0.15, they share the crit snap)', () => {
    for (const [set, bar] of [[MATS.map((m) => HIT_SOUND[m]), 0.22], [MATS.map((m) => CRIT_SOUND[m]), 0.15]] as [SoundId[], number][]) {
      for (const a of set) for (const b of set) if (a < b) {
        const d = soundDistance(pcm(a), pcm(b), R);
        expect(d, `${a} vs ${b} ${d.toFixed(3)}`).toBeGreaterThan(bar);
      }
    }
  });
});
