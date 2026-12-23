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
    // Divide out the HARDER share the reflection keeps (FOUNDRY.mirrorHarder, tested below).
    return got / w.harderHit ** (FOUNDRY.mirrorHarder - 1);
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
  // 18 Dec 2026: hurtPlayer scales blockable hits by harderHit; the reflection is the hero's own damage, so in all it
  // keeps only harderHit ^ mirrorHarder (Slagbinder at Foundry t3 had x2.34 and the Ward was its lowest point).
  it('keeps only part of the HARDER hit share', () => {
    const w = new World({ seed: 2, cls: 'slagbinder', route: ['glass', 'glass', 'glass', 'glass', 'maelra'], omens: [] }) as any;
    let i = -1;
    while (i < 0 && w.time < 30) { w.step({ x: 0, y: 0 }); i = w.enemies.findIndex((e: any) => e.alive && e.kind === 'glassWarden'); }
    w.enemies[i].aux2 = 5;
    const h = w.harderHit;
    expect(h).toBeGreaterThan(1);
    const orig = w.hurtPlayer.bind(w);
    let got = 0;
    w.hurtPlayer = (amt: number, src: number, unb: boolean, by: string) => { if (by === 'its Mirror Ward') got += amt * (unb ? 1 : h); else orig(amt, src, unb, by); };
    w.damageEnemy(i, 100, false, true);
    expect(got).toBeCloseTo(100 * FOUNDRY.mirrorReflect * h ** FOUNDRY.mirrorHarder, 5);
  });
});

// Batch 17 step 12a (23 Dec 2026): late heroes' damage outgrows their health, so one Ward took up to 70% of it in many
// small hits. In all, one Ward now sends back at most FOUNDRY.mirrorCap of a hero's health; the next Ward starts afresh.
describe('Mirror Ward cap', () => {
  const up = (): { w: any; i: number } => {
    const w = new World({ seed: 2, cls: 'emberwright', route: ['glass', 'glass', 'glass', 'glass', 'maelra'], omens: [] }) as any;
    let i = -1;
    while (i < 0 && w.time < 30) { w.step({ x: 0, y: 0 }); i = w.enemies.findIndex((e: any) => e.alive && e.kind === 'glassWarden'); }
    const e = w.enemies[i];
    e.hp = e.maxHp = 1e9;
    e.castId = 'mirror';
    w.finishCast(i);
    expect(e.aux2).toBe(FOUNDRY.mirrorTime);
    w.player.hp = w.player.maxHp;
    return { w, i };
  };
  it('many hits on one Ward cost at most the cap, and the next Ward counts afresh', () => {
    const { w, i } = up();
    const p = w.player;
    for (let k = 0; k < 200; k++) w.damageEnemy(i, p.maxHp, false, true);
    expect(p.hp).toBeCloseTo(p.maxHp * (1 - FOUNDRY.mirrorCap), 3);
    w.enemies[i].castId = 'mirror';
    w.finishCast(i);
    for (let k = 0; k < 200; k++) w.damageEnemy(i, p.maxHp, false, true);
    expect(p.hp).toBeCloseTo(p.maxHp * (1 - 2 * FOUNDRY.mirrorCap), 3);
  });
  it('a hero already lower than the cap can still be felled by it', () => {
    const { w, i } = up();
    w.player.hp = w.player.maxHp * FOUNDRY.mirrorCap * 0.5;
    for (let k = 0; k < 20; k++) w.damageEnemy(i, w.player.maxHp, false, true);
    expect(w.player.hp).toBeLessThanOrEqual(0);
  });
});
