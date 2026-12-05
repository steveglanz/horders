import { describe, expect, it } from 'vitest';
import { World, MELEE_DMG } from '../sim/world';
import type { ClassId } from '../sim/content/emberwright';

// Combat pass step 3 (Steve 5 Dec 2026): melee heroes hit harder than ranged ones, on every foe.
function hit(cls: ClassId): number {
  const w = new World({ seed: 1, dungeon: 'kiln', tier: 3, cls });
  const inner = w as unknown as { spawn(kind: string, x: number, y: number): number; damageEnemy(i: number, n: number, crit: boolean): void };
  const i = inner.spawn('rift', w.player.x + 200, w.player.y);
  const hp = w.enemies[i].hp;
  inner.damageEnemy(i, 10, false);
  return hp - w.enemies[i].hp;
}

describe('melee damage (MELEE_DMG)', () => {
  it('gives the Duskblade and the Bulwark about a third more damage and no one else any', () => {
    expect(MELEE_DMG.duskblade).toBeCloseTo(1.33, 2);
    expect(MELEE_DMG.bulwark).toBeCloseTo(1.33, 2);
    for (const cls of ['emberwright', 'lumen', 'slagbinder'] as const) expect(MELEE_DMG[cls]).toBeUndefined();
  });

  it('a Duskblade and a Bulwark hit a trash foe 1.33x as hard as an Emberwright', () => {
    const base = hit('emberwright');
    expect(base).toBeGreaterThan(0);
    expect(hit('duskblade') / base).toBeCloseTo(MELEE_DMG.duskblade!, 5);
    expect(hit('bulwark') / base).toBeCloseTo(MELEE_DMG.bulwark!, 5);
  });
});
