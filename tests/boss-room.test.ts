import { describe, expect, it } from 'vitest';
import { BOSS_ROOM, PLAYER_RADIUS, World } from '../sim/world';
import type { ClassId } from '../sim/content/emberwright';

/** A boss fight, begun, with your hero standing still at (0, 0) and the boss `at` an angle, `far` px off. */
function fight(place: string, boss: string, at: number, far: number, party?: { cls: ClassId }[]) {
  const w = new World({ seed: 3, dungeon: place, tier: 4, cls: 'emberwright', heroLevel: 8, halls: false, route: [boss], invulnerable: true, ...(party ? { party, partySize: 1 + party.length } : {}) } as never);
  const still = w.heroes.map(() => ({ x: 0, y: 0 }));
  for (let k = 0; k < 3000 && !w.bossUp; k++) { if (w.state === 'draft') w.choose(0); w.step(party ? still : still[0]); }
  const e = w.enemies[w.bossIndex], p = w.player;
  p.x = p.px = 0; p.y = p.py = 0; e.x = e.px = Math.cos(at) * far; e.y = e.py = Math.sin(at) * far;
  const run = (sec: number, each: () => void) => { for (let k = 0; k < sec * 30; k++) { p.x = p.px = 0; p.y = p.py = 0; w.step(party ? still : still[0]); each(); } };
  return { w, e, run, near: e.def.radius + PLAYER_RADIUS + BOSS_ROOM.gap };
}

describe('BOSS_ROOM: a solo boss stops at arm\'s length (batch 16 step 5zzzzzc)', () => {
  for (const [place, boss] of [['kiln', 'kilnMother'], ['foundry', 'maelra'], ['glarewell', 'lensmother'], ['coldmarrow', 'nhevra']]) {
    it(`${boss} never walks onto your spot`, () => {
      const { e, run, near } = fight(place, boss, -Math.PI / 2, 150);
      let least = Infinity;
      run(8, () => { if (e.lungeD <= 0) least = Math.min(least, Math.hypot(e.x, e.y)); });
      expect(least).toBeLessThan(near + 30); // she did come
      expect(least).toBeGreaterThan(near - 6); // a step past the line at most
    });
  }

  it('walks out from below you, where her body hides yours', () => {
    const { e, run } = fight('foundry', 'maelra', Math.PI / 2, 60);
    run(10, () => {});
    expect(e.y / Math.hypot(e.x, e.y)).toBeLessThan(BOSS_ROOM.below + 0.1);
  });

  it('leaves a party\'s boss as she was', () => {
    const { w } = fight('hammerdeep', 'ondrel', -Math.PI / 2, 150, [{ cls: 'bulwark' }, { cls: 'lumen' }]);
    const room = w as unknown as { bossRoom: (...a: unknown[]) => unknown };
    let asked = 0; const was = room.bossRoom.bind(w); room.bossRoom = (...a) => { asked++; return was(...a); };
    for (let k = 0; k < 60; k++) w.step(w.heroes.map(() => ({ x: 0, y: 0 })));
    expect(asked).toBe(0);
  });

  it('the Banked Queen\'s Snuffers step off your spot and stand at your sides (step 5zzzzzn)', () => {
    const { w, run } = fight('coldmarrow', 'nhevra', -Math.PI / 2, 300);
    const spawn = (w as unknown as { spawn: (k: string, x: number, y: number) => number }).spawn.bind(w);
    const mine = [[0, 0], [2, 30], [-3, -30], [1, 8]].map(([x, y]) => { const e = w.enemies[spawn('snuffer', x, y)]; e.lungeT = 99; e.hp = e.maxHp = 1e9; return e; });
    run(4, () => {});
    for (const e of mine) {
      const d = Math.hypot(e.x, e.y);
      expect(d).toBeGreaterThan(e.def.radius + PLAYER_RADIUS + 2);
      expect(d).toBeLessThan(e.def.radius + PLAYER_RADIUS + 20);
    }
    // At most one is still pushed into your column by the others.
    expect(mine.filter((e) => Math.abs(e.y) / Math.hypot(e.x, e.y) > 0.6).length).toBeLessThanOrEqual(1);
  });
});
