import { describe, expect, it } from 'vitest';
import { World, PLANT } from '../sim/world';
import { botChoose, reactBot } from '../sim/bot';
import type { ClassId } from '../sim/content/emberwright';

type Inner = {
  spawn(kind: string, x: number, y: number): number;
  rebuildHash(): void;
};

/** A lone hero of `cls` at the middle with one tough Crock 200 px east, nothing else alive. */
function range(cls: ClassId): { w: World; foe: number } {
  const w = new World({ seed: 5, cls, gunner: false, tier: 4, omens: [] });
  for (const e of w.enemies) e.alive = false;
  const inner = w as unknown as Inner;
  w.player.x = 0;
  w.player.y = 0;
  const foe = inner.spawn('cinderBrute', 200, 0);
  w.enemies[foe].hp = w.enemies[foe].maxHp = 1e6;
  inner.rebuildHash();
  return { w, foe };
}

/** Damage the foe takes over `s` seconds with the stick held as given (0,0 stands still). */
function dealt(cls: ClassId, s: number, x: number, y: number): number {
  const { w, foe } = range(cls);
  const e = w.enemies[foe];
  for (let t = 0; t < s * 30; t++) {
    // Walk up and down a short line so the hero stays in reach (no roll, no abilities).
    const dir = Math.floor(t / 15) % 2 ? -1 : 1;
    w.step({ x: x * dir, y: y * dir });
    e.x = 200;
    e.y = 0;
  }
  return e.maxHp - e.hp;
}

describe('PLANT: ranged heroes plant to shoot (Steve, 13 Dec 2026)', () => {
  it('needs the hero still for PLANT.settle s, counting from its last step or roll', () => {
    const { w } = range('lumen');
    w.step({ x: 1, y: 0 });
    expect(w.plantedToShoot()).toBe(false);
    for (let t = 0; t < Math.ceil(PLANT.settle * 30) - 1; t++) w.step({ x: 0, y: 0 });
    expect(w.plantedToShoot()).toBe(false);
    w.step({ x: 0, y: 0 });
    w.step({ x: 0, y: 0 });
    expect(w.plantedToShoot()).toBe(true);
    w.step({ x: 0, y: 1 });
    expect(w.plantedToShoot()).toBe(false);
  });

  it('melee heroes are always planted', () => {
    for (const cls of ['duskblade', 'bulwark'] as ClassId[]) {
      const { w } = range(cls);
      w.step({ x: 1, y: 0 });
      expect(w.plantedToShoot()).toBe(true);
    }
  });

  for (const cls of PLANT.classes) {
    it(`${cls}: its basic attack does much more standing still than on the move`, () => {
      const still = dealt(cls, 6, 0, 0);
      const moving = dealt(cls, 6, 0, 1);
      expect(still).toBeGreaterThan(0);
      expect(moving).toBeGreaterThan(0); // a weak shot on the move (PLANT.moving)
      const ratio = (PLANT.dmg[cls] ?? 1) / (PLANT.moving[cls] ?? 1);
      // Same shots, scaled: allow for crits and Heat rolling differently.
      expect(still / moving).toBeGreaterThan(ratio * 0.6);
    });
  }

  for (const cls of PLANT.classes) {
    it(`${cls}: movingShotAt (the coach's "stand still" line) marks shots on the move only`, () => {
      const { w, foe } = range(cls);
      for (let t = 0; t < 90; t++) { w.step({ x: 0, y: 0 }); w.enemies[foe].x = 200; w.enemies[foe].y = 0; }
      expect(w.movingShotAt[0]).toBeUndefined();
      for (let t = 0; t < 90; t++) { w.step({ x: 0, y: Math.floor(t / 15) % 2 ? -1 : 1 }); w.enemies[foe].x = 200; w.enemies[foe].y = 0; }
      expect(w.movingShotAt[0]).toBeGreaterThan(w.time - 2);
    });
  }

  it('bots stand still to shoot: an average-skill Lumen is planted a good part of a Kiln run', () => {
    const w = new World({ seed: 2, dungeon: 'kiln', tier: 2, cls: 'lumen', halls: true, unlockLevel: 4, runsDone: 5, omens: [] });
    const drive = reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: 32 });
    let fight = 0, planted = 0;
    while (w.state !== 'ended' && w.time < 200) {
      if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
      w.step(drive(w));
      if (w.phase === 'fight') { fight++; if (w.plantedToShoot()) planted++; }
    }
    expect(fight).toBeGreaterThan(300);
    expect(planted / fight).toBeGreaterThan(0.2);
  });
});
