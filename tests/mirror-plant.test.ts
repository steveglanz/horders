import { describe, expect, it } from 'vitest';
import { World, FOUNDRY, PLANT } from '../sim/world';

// 14 Dec 2026: Mirror Ward reflects the hit without the PLANT boost, so a planted ranged shot (x1.35-3.5) costs no more
// than the same shot unboosted (strict plant made the Warden's ward kill Slagbinders and Emberwrights).
describe('Mirror Ward and PLANT', () => {
  const reflect = (cls: 'slagbinder' | 'emberwright', setup: (w: any) => void): number => {
    const w = new World({ seed: 2, cls, route: ['glass', 'glass', 'glass', 'glass', 'maelra'], omens: [] }) as any;
    let i = -1;
    while (i < 0 && w.time < 30) { w.step({ x: 0, y: 0 }); i = w.enemies.findIndex((e: any) => e.alive && e.kind === 'glassWarden'); }
    expect(i).toBeGreaterThanOrEqual(0);
    w.enemies[i].aux2 = 5;
    let got = 0;
    w.hurtPlayer = (amt: number, _a: number, _b: boolean, by: string) => { if (by === 'its Mirror Ward') got += amt; };
    setup(w);
    w.damageEnemy(i, 100, false, true);
    w.plantShot = false; w.orbPlant = 1;
    return got;
  };
  it('a planted cannon shot reflects as much as an unboosted one', () => {
    const plain = reflect('slagbinder', () => {});
    expect(plain).toBeCloseTo(100 * FOUNDRY.mirrorReflect, 5);
    const planted = reflect('slagbinder', (w) => { w.plantShot = true; w.plantMul = PLANT.dmg.slagbinder; });
    expect(planted).toBeCloseTo(plain, 5);
  });
  it('an Emberwright orb (boost baked into its damage) reflects without the boost', () => {
    const orb = reflect('emberwright', (w) => { w.orbPlant = PLANT.dmg.emberwright; });
    expect(orb).toBeCloseTo((100 / PLANT.dmg.emberwright!) * FOUNDRY.mirrorReflect, 5);
  });
});
