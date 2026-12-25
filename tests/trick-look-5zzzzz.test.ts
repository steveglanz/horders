// Batch 16 step 5zzzzz: a skill trick shows and sounds when it works. Each of the ten sends its 'trick' event on its skill's
// beat and only when worn; the 3D view has a look and the audio a sound of its own for each; Shear Spin really spins.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { cueFor } from '../client/audio/cues';
import { SOUNDS, type SoundId } from '../client/audio/sounds';
import { render } from '../client/audio/synth';
import { makeSmears, SMEARS, TRICK_LOOKS, type TrickKind } from '../client/hd2d/smears';
import { CHEST_TRICK_KINDS, type ChestTrickKind } from '../sim/content/chesttricks';
import { CLASS_IDS } from '../sim/content/classes';
import { FUSIONS, type ClassId, type TalentId } from '../sim/content/emberwright';
import { World, type Input, type SimEvent } from '../sim/world';
import { phoneShare } from '../tools/mixcheck';
import { soundDistance } from '../tools/sfxdistance';

/** Batch 20 step 2: the chests' tricks are checked in tests/chest-tricks-20s2.test.ts. */
type FusionTrick = Exclude<TrickKind, ChestTrickKind>;
type Trick = Extract<SimEvent, { type: 'trick' }>;
/** The presses that play each trick: a slot, 'charge' (hold Q, let go) or 'walk' (away from the Sanctuary). */
const PRESS: Record<FusionTrick, (number | 'charge' | 'walk')[]> = {
  brushFire: [0, 0], pokerStep: [1], redSpill: [2], shearSpin: [0], rimRush: [1, 0], spikeBloom: [2], noonFlash: [0], lampWalk: [2, 'walk', 0], crackLine: ['charge'], hotCoat: [0],
};
/** One fight against a foe that neither moves nor dies: every event from the presses on. */
function play(cls: ClassId, id: TalentId, trick: TalentId | undefined): SimEvent[] {
  const w = new World({ seed: 3, cls, trick, invulnerable: true, tier: 3 }), p = w.player, said: SimEvent[] = [];
  const go = (n: number, input: Partial<Input> = {}) => {
    for (let k = 0; k < n; k++) {
      if (w.state === 'draft') w.choose(0);
      w.talents = {};
      w.step([{ x: 0, y: 0, ...input }]);
      said.push(...w.events);
    }
  };
  for (let k = 0; k < 900 && !w.enemies.some((e) => e.alive); k++) go(1);
  const foe = w.enemies.find((e) => e.alive)!;
  expect(foe).toBeDefined();
  const hold = () => { foe.hp = foe.maxHp = 1e8; foe.x = foe.px = p.x + 70; foe.y = foe.py = p.y; };
  hold(); said.length = 0;
  for (const s of PRESS[id as FusionTrick]) {
    hold(); p.heat = 100; p.cds = p.cds.map(() => 0);
    if (s === 'walk') { p.x += 120; continue; }
    if (s === 'charge') { go(60, { hold: 0 }); go(2); } else go(1, { cast: s });
    go(12);
  }
  return said;
}

describe('a skill trick shows when it works', () => {
  for (const cls of CLASS_IDS) for (const id of FUSIONS[cls]) it(`${id} says so on its skill's beat, and only when worn`, () => {
    const shown = play(cls, id, id).filter((e): e is Trick => e.type === 'trick');
    expect(shown.length).toBeGreaterThan(0);
    for (const e of shown) { expect(e.id).toBe(id); expect(e.hero).toBe(0); expect(e.r).toBeGreaterThan(0); expect(Number.isFinite(e.angle)).toBe(true); }
    expect(play(cls, id, undefined).some((e) => e.type === 'trick')).toBe(false);
  });

  it('Brush Fire bursts a foe that already burned, and Rim Rush shows both its beats', () => {
    for (const [cls, id] of [['emberwright', 'brushFire'], ['bulwark', 'rimRush']] as const) {
      const shown = play(cls, id, id).filter((e): e is Trick => e.type === 'trick');
      expect(shown.some((e) => e.echo)).toBe(true);
      expect(shown.some((e) => !e.echo)).toBe(true);
    }
  });

  it('Shear Spin makes the swing after Rending Dash a full spin with no Whirling Dusk held, once a dash', () => {
    const spins = (trick?: TalentId) => play('duskblade', 'shearSpin', trick).filter((e) => e.type === 'swing' && e.spin).length;
    expect(spins()).toBe(0);
    expect(spins('shearSpin')).toBe(1);
  });

  it('each has a look of its own in the 3D view, and it goes again', () => {
    let now = 1;
    const s = makeSmears(new THREE.Scene(), 0.4, 0.5, () => now);
    expect(Object.keys(TRICK_LOOKS).sort()).toEqual([...CLASS_IDS.flatMap((c) => FUSIONS[c]), ...CHEST_TRICK_KINDS].sort());
    for (const id of Object.keys(TRICK_LOOKS) as TrickKind[]) for (const echo of [false, true]) {
      s.trick(id, 0, 0, 1, 2, echo);
      expect(s.draw(now + 0.05), id).toBeGreaterThan(0);
      now += 2;
      expect(s.draw(now), id).toBe(0);
      // Red is a foe's colour: none of a trick's is as red as a foe's blow.
      for (const c of SMEARS[id].ramp.slice(0, 3)) { const q = parseInt(c.slice(1), 16), [r, g, b] = [q >> 16, (q >> 8) & 255, q & 255]; expect(r > 2.5 * g && r > 2.5 * b, `${id} ${c}`).toBe(false); }
    }
  });

  it('each has a sound of its own, short, heard on a phone and unlike its skill\'s and the class\'s other trick', () => {
    const R = 22050, pcm = (id: SoundId) => render(SOUNDS[id], R);
    const SKILL: Record<FusionTrick, SoundId> = {
      brushFire: 'emberWave', pokerStep: 'emberBlink', redSpill: 'duskExecute', shearSpin: 'bladeSwing', rimRush: 'bulwarkSlam', spikeBloom: 'bulwarkBastion',
      noonFlash: 'lumenBurst', lampWalk: 'lumenBurst', crackLine: 'chargedShot', hotCoat: 'slagPlate',
    };
    for (const cls of CLASS_IDS) {
      const ids = FUSIONS[cls].map((id) => cueFor({ type: 'trick', id, hero: 0, x: 0, y: 0, angle: 0, r: 1 }, { cls, acting: 0 })!.id);
      for (const [k, id] of FUSIONS[cls].entries()) {
        const x = pcm(ids[k]);
        expect(x.length / R, id).toBeLessThan(0.7);
        expect(phoneShare(x, R), id).toBeGreaterThan(0.25);
        for (const other of [SKILL[id as FusionTrick], ids[1 - k]]) { const d = soundDistance(x, pcm(other), R); expect(d, `${id} vs ${other} ${d.toFixed(3)}`).toBeGreaterThan(0.22); }
      }
      expect(cueFor({ type: 'trick', id: FUSIONS[cls][0], hero: 1, x: 0, y: 0, angle: 0, r: 1 }, { cls, acting: 0 })!.vol).toBeLessThan(1);
    }
  });
});
