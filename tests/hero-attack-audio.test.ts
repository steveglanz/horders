import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { render } from '../client/audio/synth';
import { SOUNDS, type SoundId } from '../client/audio/sounds';
import { cueFor, PRIORITY, type CueContext } from '../client/audio/cues';
import { ALT_OPTIONS } from '../sim/content/classes';
import type { ClassId } from '../sim/content/emberwright';
import type { SimEvent } from '../sim/world';
import { phoneShare } from '../tools/mixcheck';
import { soundDistance } from '../tools/sfxdistance';

// Hero attack sounds (11 Dec 2026, sound brief B1/B3/B5): the Emberwright's volley, a swing per melee class, an F per class.
const R = 22050;
const CLASSES = Object.keys(ALT_OPTIONS) as ClassId[];
const ctx = (cls: ClassId): CueContext => ({ cls, acting: 0 });
const idOf = (ev: SimEvent, cls: ClassId): SoundId | undefined => cueFor(ev, ctx(cls))?.id;
const ability = (slot: number, alt = false): SimEvent => ({ type: 'ability', slot, x: 0, y: 0, angle: 0, r: 40, ...(alt ? { alt: true } : {}) });
const swing = (blade: boolean): SimEvent => ({ type: 'swing', x: 0, y: 0, angle: 0, r: 60, arc: 1, spin: false, ...(blade ? { blade: true } : {}) });
const volley: SimEvent = { type: 'volley', x: 0, y: 0, n: 1, hero: 0 };
const pcm = (id: SoundId) => render(SOUNDS[id], R);
const sim = readFileSync('sim/world.ts', 'utf8');

/** Every sound a class's own buttons, options, moves and autos can make. */
function classSounds(cls: ClassId): SoundId[] {
  const evs: SimEvent[] = [0, 1, 2, 3].map((s) => ability(s));
  for (const o of ALT_OPTIONS[cls]) evs.push(ability(o.slot, true));
  evs.push({ type: 'dash', x1: 0, y1: 0, x2: 1, y2: 0, dodge: false }, { type: 'dash', x1: 0, y1: 0, x2: 1, y2: 0, dodge: true }, { type: 'blink', x1: 0, y1: 0, x2: 1, y2: 0 });
  evs.push({ type: 'roll', x: 0, y: 0, angle: 0, hero: 0 });
  if (cls === 'emberwright') evs.push(volley);
  if (cls === 'bulwark') evs.push(swing(false));
  if (cls === 'duskblade') evs.push(swing(true));
  if (cls === 'slagbinder') evs.push({ type: 'cannon', x1: 0, y1: 0, x2: 1, y2: 0 } as SimEvent, { type: 'plate', hero: 0, x: 0, y: 0 } as SimEvent);
  return [...new Set(evs.map((e) => idOf(e, cls)).filter((x): x is SoundId => !!x))];
}
const NEW: SoundId[] = ['emberVolley', 'shieldSwing', 'bladeSwing', 'quench', 'hush', 'shieldToss', 'kick'];

describe('hero attack sounds (11 Dec 2026)', () => {
  it('sounds the Emberwright\'s auto-attack volley, which the sim now announces', () => {
    expect(sim).toMatch(/this\.events\.push\(\{ type: 'volley', x: p\.x, y: p\.y, n, hero: this\.acting \}\)/);
    expect(idOf(volley, 'emberwright')).toBe('emberVolley');
    // Someone else's volley in a party is quieter.
    expect(cueFor({ ...volley, hero: 1 } as SimEvent, ctx('emberwright'))?.vol).toBeLessThan(1);
  });

  it('gives the Bulwark\'s shield and Cutwick\'s blades their own swing', () => {
    expect(sim).toMatch(/type: 'swing', x: p\.x, y: p\.y, angle: ang, r, arc: half \* 2, spin, blade: true \}/);
    expect(idOf(swing(false), 'bulwark')).toBe('shieldSwing');
    expect(idOf(swing(true), 'duskblade')).toBe('bladeSwing');
    const d = soundDistance(pcm('shieldSwing'), pcm('bladeSwing'), R);
    expect(d, d.toFixed(3)).toBeGreaterThan(0.22);
  });

  it('gives each class its own F button, none the shared zap and none alike', () => {
    const f = CLASSES.map((cls) => idOf(ability(3), cls)!);
    expect(f.includes('zap')).toBe(false);
    expect(new Set(f).size).toBe(CLASSES.length);
    expect(idOf(ability(3), 'slagbinder')).toBe('clinker');
  });

  it('keeps the new F sounds as quiet as the old zap, so the interrupt sting and warnings keep their margin', () => {
    // busycheck (Hammerdeep, seed 1): a Shield Toss 5 dB over zap cut the worst 10% of must-hear margins from 7.0 to 5.5 dB.
    const db = (id: SoundId) => { const x = pcm(id); let e = 0; for (const v of x) e += v * v; return 10 * Math.log10(e / R); };
    for (const id of ['quench', 'hush', 'shieldToss', 'kick'] as SoundId[]) expect(db(id), id).toBeLessThan(db('zap') + 1);
  });

  it('keeps every new sound unlike each other sound its class plays, on a phone (sfxdistance above 0.22)', () => {
    for (const cls of CLASSES) {
      const all = classSounds(cls);
      for (const a of all.filter((x) => NEW.includes(x))) for (const b of all) if (a !== b) {
        const d = soundDistance(pcm(a), pcm(b), R);
        expect(d, `${cls}: ${a} vs ${b} ${d.toFixed(3)}`).toBeGreaterThan(0.22);
      }
    }
  });

  it('keeps the autos short, quiet and ordinary, and every new sound heard on a phone', () => {
    for (const id of NEW) {
      expect(PRIORITY.has(id), id).toBe(false);
      const x = pcm(id);
      expect(phoneShare(x, R), id).toBeGreaterThan(0.25);
      expect(x.length / R, id).toBeLessThan(0.6);
    }
    for (const id of ['emberVolley', 'shieldSwing', 'bladeSwing'] as SoundId[]) expect(pcm(id).length / R, id).toBeLessThan(0.25);
  });
});
