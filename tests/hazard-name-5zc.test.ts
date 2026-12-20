import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { HAZARD_NAME } from '../sim/mastery';

// Batch 16 step 5zc: a floor hazard you keep standing in names itself again every HAZARD_NAME.every s under half health
// (20 Dec panel: the veteran's Kiln lava drain, 161 -> 113 -> 66 of 946, named nothing after its first "Lava!").
type Inner = { hurtPlayer(amount: number, src?: number, unblockable?: boolean, cause?: string, blow?: string): void };

function hero() {
  const w = new World({ seed: 3, omens: [], cls: 'emberwright', unlockLevel: 10 });
  for (const e of w.enemies) e.alive = false;
  const p = w.player;
  p.maxHp = 1000; p.hp = 1000;
  p.haloUsed = true; p.relicSpent = true; p.windUsed = true;
  const inner = w as unknown as Inner;
  const hurt = inner.hurtPlayer;
  let mine = false;
  inner.hurtPlayer = function (this: World, ...a: Parameters<Inner['hurtPlayer']>) { if (mine) hurt.apply(this, a); };
  /** One second standing in `cause` at `perSec` of max health a second, in 30 ticks; the names it floated. */
  const stand = (perSec: number, cause: string) => {
    const names: string[] = [];
    for (let k = 0; k < 30; k++) {
      w.events.length = 0;
      p.shieldT = 0;
      mine = true;
      inner.hurtPlayer((p.maxHp * perSec) / 30, -1, true, cause);
      mine = false;
      for (const e of w.events) if (e.type === 'playerHurt' && (e as { name?: string }).name) names.push((e as { name: string }).name);
      p.hp = Math.max(p.hp, 1);
      w.step({ x: 0, y: 0 });
    }
    return names;
  };
  return { p, stand };
}

describe('batch 16 step 5zc: a hazard you stand in names itself again at low health', () => {
  it('lava at 3% a second under half health floats "Lava!" about every 2 s, after both drain lines are spent', () => {
    const { p, stand } = hero();
    p.hp = 200; // the veteran's case: both drain lines (50%, 25%) already named
    const names: string[] = [];
    for (let s = 0; s < 4; s++) names.push(...stand(0.03, 'lava'));
    expect(names.every((n) => n === 'Lava!')).toBe(true);
    expect(names.length).toBeGreaterThanOrEqual(2);
    expect(names.length).toBeLessThanOrEqual(Math.ceil(4 / HAZARD_NAME.every) + 1);
  });

  it('stays quiet above half health', () => {
    const { p, stand } = hero();
    p.hp = 950;
    expect(stand(0.03, 'lava')).toEqual([]);
  });

  it('a foe\'s hit is not a hazard: a Kettle chip under half health stays quiet between drain lines', () => {
    const { p, stand } = hero();
    p.hp = 450; // under half, above a quarter: the half line is not crossed again
    expect(stand(0.03, 'Kettle')).toEqual([]);
  });
});
