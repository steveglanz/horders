// Batch 16 step 5zzzzv (5zzzzt panel, 24 Dec 2026): the slips a test can hold; the drawn ones are in tools/smallthings5zzzzv.cjs.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cueFor } from '../client/audio/cues';
import { bestInSlot, bisLine } from '../sim/bis';
import type { ClassId } from '../sim/content/emberwright';
import { World, type SimEvent } from '../sim/world';

const CLASSES: ClassId[] = ['emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder'];

describe("a friend's skill is the friend's", () => {
  it('every class says who cast, dashed or blinked, from any seat', () => {
    for (const cls of CLASSES) {
      const w = new World({ seed: 2, cls: 'emberwright', tier: 4, omens: [], heroLevel: 20, party: [{ cls }] });
      const said: { hero?: number }[] = [];
      for (let slot = 0; slot < 4; slot++) for (let n = 0; n < 10; n++) {
        const q = w.heroes[1].player;
        q.heat = 100; q.cds = q.cds.map(() => 0); q.hp = q.maxHp;
        const still = { x: 0, y: 0 };
        w.step([still, n ? still : { ...still, cast: slot }]);
        for (const e of w.events) if (e.type === 'ability' || e.type === 'dash' || e.type === 'blink') said.push(e);
      }
      expect(said.length, cls).toBeGreaterThan(0);
      expect(said.every((e) => e.hero === 1), cls).toBe(true);
    }
  });

  it('sounds as their class, not yours', () => {
    const ev = (hero: number): SimEvent => ({ type: 'ability', slot: 2, x: 0, y: 0, angle: 0, r: 70, hero });
    const id = (hero: number) => cueFor(ev(hero), { cls: 'bulwark', acting: 0, classes: ['bulwark', 'emberwright'] })?.id;
    expect(id(0)).toBe(cueFor(ev(0), { cls: 'bulwark', acting: 0 })?.id);
    expect(id(1)).toBe(cueFor(ev(0), { cls: 'emberwright', acting: 0 })?.id);
    expect(id(1)).not.toBe(id(0));
  });
});

describe('the best-in-slot line', () => {
  it('never names a lower item level than the piece you wear', () => {
    for (const f of ['h10-keys', 'h15-rings', 't8']) {
      const h = JSON.parse(readFileSync(`tools/heroes/hero-${f}.json`, 'utf8'));
      for (const slot of ['weapon', 'head', 'chest', 'hands', 'ring', 'trinket'] as const) {
        const b = bestInSlot(h, slot, 'kiln'), told = /iLvl (\d+)/.exec(bisLine(b, slot));
        if (told) expect(+told[1], `${f} ${slot}`).toBeGreaterThanOrEqual(b.worn?.ilvl ?? 0);
      }
    }
  });
});
