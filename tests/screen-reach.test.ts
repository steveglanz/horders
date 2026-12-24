import { describe, expect, it } from 'vitest';
import { LUMEN_REACH, World } from '../sim/world';
import type { ClassId } from '../sim/content/emberwright';

/** Steve, 20 Dec 2026: nobody fires at foes off the screen. A phone shows about 320 to either side of the hero. */
interface Inner {
  spawn(kind: string, x: number, y: number): number;
  rebuildHash(): void;
  updateLight(dt: number): void;
  updateSlag(dt: number): void;
  talents: Record<string, number>;
}

function shoot(cls: ClassId, at: number[], talents: Record<string, number> = {}): boolean[] {
  const w = new World({ seed: 5, cls, omens: [] });
  const inner = w as unknown as Inner;
  for (const e of w.enemies) e.alive = false;
  inner.talents = talents;
  const ids = at.map((d) => inner.spawn('slagling', w.player.x + d, w.player.y));
  for (const i of ids) w.enemies[i].hp = w.enemies[i].maxHp = 1e6;
  inner.rebuildHash();
  w.player.volleyT = 0;
  w.player.noonT = 0;
  w.player.standT = 1;
  if (cls === 'lumen') inner.updateLight(0.01);
  else inner.updateSlag(0.01);
  return ids.map((i) => w.enemies[i].hp < 1e6);
}

const OFF = LUMEN_REACH.reach + 60;

describe('attacks stay on the screen', () => {
  for (const cls of ['lumen', 'slagbinder'] as const) {
    it(`${cls}: the basic attack hits a foe in view and holds fire at one past the edge`, () => {
      expect(shoot(cls, [LUMEN_REACH.reach - 20])).toEqual([true]);
      expect(shoot(cls, [OFF])).toEqual([false]);
    });
  }

  it("Long Note, Prism and High Noon don't reach past the edge", () => {
    expect(shoot('lumen', [OFF], { longNote: 2 })).toEqual([false]);
    expect(shoot('lumen', [300, 320, OFF], { prism: 2 })).toEqual([true, true, false]);
    expect(shoot('lumen', [300, OFF], { noon: 1 })).toEqual([true, false]);
  });
});
