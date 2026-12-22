import { describe, expect, it } from 'vitest';
import { FIRST_DELVE } from '../sim/content/firstdelve';
import { World } from '../sim/world';

// CI, 22 Dec 2026 ("fire hold: the tap did not cast Combustion"): the opening freezes on Combustion as it lights, and the
// press did nothing when an Overheat vented the Heat a moment later or the last skill's wait was still running.
describe('the opening: Combustion as it lights', () => {
  for (const [name, heat, gcd] of [['nearly full Heat', 99.9, 0], ['another skill just cast', 20, 0.4]] as const) {
    it(`can be pressed after ${name}`, () => {
      const w = new World({ seed: 7, dungeon: 'kiln', tier: 1, cls: 'emberwright', firstDelve: true, halls: true, unlockLevel: 1 });
      const inner = w as unknown as { spawn(k: string, x: number, y: number): number; kmMidFire(b: unknown): void; addHeat(v: number): void };
      const slot = FIRST_DELVE.upgrade.slot;
      expect(w.kmLoseFight).toBe(true);
      w.phase = 'fight';
      w.player.heat = heat;
      w.player.gcd = gcd;
      const e = w.enemies[inner.spawn('kilnMother', w.player.x + 100, w.player.y)];
      e.hp = e.maxHp * FIRST_DELVE.midFire.at;
      inner.kmMidFire(e);
      expect(w.midFireAt).toBeGreaterThanOrEqual(0);
      expect(w.canCast(slot)).toBe(true);
      // The freeze comes up to 0.1 s later: Heat keeps rising till then.
      for (let i = 0; i < 6; i++) inner.addHeat(0.1);
      expect(w.canCast(slot)).toBe(true);
    });
  }
});
