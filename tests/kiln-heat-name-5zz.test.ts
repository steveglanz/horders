import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { HAZARD_NAME } from '../sim/mastery';

// Batch 16 step 5zz part 2 (5zv panel, veteran at Kiln t15: 674 -> 554 in 6 s outside the green with no name): the
// kiln heat names itself as it burns, at any health, at most once every HAZARD_NAME.every s.
type Q = { spawn(kind: string, x: number, y: number): number; runBoss(i: number, dt: number): void; kmStart(): void; bossIndex: number; bossSpawned: boolean };
const KEEP = new Set(['kilnMother', 'kilnBellows', 'ashling']);

describe('Kiln Heat names itself (5zz part 2)', () => {
  it('a hero burning outside the green gets "Kiln Heat!" at full health, not on every tick', () => {
    const w = new World({ seed: 3, dungeon: 'kiln', tier: 15, omens: [], cls: 'emberwright' });
    const q = w as unknown as Q;
    for (const e of w.enemies) e.alive = false;
    w.player.x = 300; w.player.y = 0;
    const b = q.spawn('kilnMother', 0, 0);
    q.bossIndex = b; q.bossSpawned = true;
    w.bossVariant = 'cataclysm';
    q.kmStart();
    const e = w.enemies[b];
    e.hp = e.maxHp * 0.59;
    q.runBoss(b, 0.01);
    const names: { t: number; name: string }[] = [];
    let burnT = 0;
    for (let n = 0; n < 30 * 20; n++) {
      for (const o of w.enemies) if (o.alive && !KEEP.has(o.kind)) o.alive = false;
      // Stand in a quarter that is not the safe one, at full health (a hazard's under-half rule would stay quiet).
      if (w.kmInKiln) {
        const q2 = (w.kmHeat.safe + 2) % 4, a = (q2 * Math.PI) / 2;
        w.player.x = Math.cos(a) * 250; w.player.y = Math.sin(a) * 250;
      }
      w.player.hp = w.player.maxHp;
      w.step({ x: 0, y: 0 });
      if (w.kmHeat.on) burnT += 1 / 30;
      for (const ev of w.events) if (ev.type === 'playerHurt' && ev.name) names.push({ t: w.time, name: ev.name });
    }
    expect(burnT).toBeGreaterThan(4);
    const heat = names.filter((x) => x.name === 'Kiln Heat!');
    expect(heat.length).toBeGreaterThan(0);
    for (let k = 1; k < heat.length; k++) expect(heat[k].t - heat[k - 1].t).toBeGreaterThanOrEqual(HAZARD_NAME.every - 1e-6);
  });
});
