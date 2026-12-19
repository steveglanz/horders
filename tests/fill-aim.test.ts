import { describe, expect, it } from 'vitest';
import { World, FILL_AIM } from '../sim/world';

// Batch 15 step 13a2 (docs/design/fight-danger.md): with Fill bots, part of each trash pack goes for the real hero.
type Inner = {
  spawn(kind: string, x: number, y: number): number;
  targetOf(i: number, dt: number): number;
  enemies: { aimReal?: boolean; x: number; y: number }[];
  threat: { amounts: Record<string, number>; target: string | null }[];
  heroes: { id: string }[];
};

function party(fillBots: number): World {
  return new World({
    seed: 3, dungeon: 'hammerdeep', tier: 5, cls: 'emberwright', heroLevel: 9,
    party: [{ cls: 'bulwark', name: 'b1' }, { cls: 'lumen', name: 'b2' }, { cls: 'duskblade', name: 'b3' }], fillBots,
  } as never);
}

describe('FILL_AIM', () => {
  it('marks ranged/charging trash and every other walking trash foe, never a boss', () => {
    const w = party(3) as unknown as Inner;
    const charger = w.spawn('andiron', 300, 0);
    const a = w.spawn('ashling', 300, 40), b = w.spawn('ashling', 300, 80);
    expect(w.enemies[charger].aimReal).toBe(true);
    expect([w.enemies[a].aimReal, w.enemies[b].aimReal].filter(Boolean).length).toBe(1);
    expect(FILL_AIM.every).toBe(2);
  });

  it('an aimed foe goes for the real hero even when the bot tank holds its threat', () => {
    const w = party(3) as unknown as Inner;
    const i = w.spawn('andiron', 300, 0);
    w.threat[i].amounts[w.heroes[1].id] = 1e6; // the bot Bulwark is far ahead on threat
    w.threat[i].target = w.heroes[1].id;
    expect(w.targetOf(i, 0.016)).toBe(0);
  });

  it('a human party keeps threat: nothing is aimed', () => {
    const w = party(0) as unknown as Inner;
    const i = w.spawn('andiron', 300, 0);
    expect(w.enemies[i].aimReal).toBe(false);
    w.threat[i].amounts[w.heroes[1].id] = 1e6;
    expect(w.targetOf(i, 0.016)).toBe(1);
  });
});
