import { describe, expect, it } from 'vitest';
import { FIRST_DELVE } from '../sim/content/firstdelve';
import { World } from '../sim/world';

type Inner = { hallsEnterBoss(): void; hurtPlayer(amount: number, src?: number): void; kmOpen: number };

/** Batch 15 step 13a1 (docs/design/fight-danger.md): the opening's rooms hit for real, can't be lost, and don't carry into her fight. */
describe('the opening rooms hit for real (batch 15 step 13a1)', () => {
  const open = () => new World({ seed: 1, dungeon: 'kiln', tier: 1, cls: 'emberwright', firstDelve: true, halls: true, unlockLevel: 1 });

  it('rooms hit FIRST_DELVE.room.hit x, her fight keeps its own numbers', () => {
    expect(FIRST_DELVE.room.hit).toBeGreaterThan(1);
    const w = open();
    expect(w.harderHit).toBe(FIRST_DELVE.room.hit);
    (w as unknown as Inner).kmOpen = 1;
    expect(w.harderHit).toBe(1);
  });

  it('a room blow still never fells the hero (held at 1 health)', () => {
    const w = open();
    (w as unknown as Inner).hurtPlayer(w.player.maxHp * 5, -1);
    // Held at 1 (a low-health aid such as Steady Breath may then lift it a little).
    expect(w.player.hp).toBeGreaterThan(0);
    expect(w.player.hp).toBeLessThan(w.player.maxHp * 0.5);
    expect(w.floorSaves).toBe(1);
  });

  it('the hero walks through her door at full health', () => {
    const w = open();
    w.player.hp = 1;
    (w as unknown as Inner).hallsEnterBoss();
    expect(w.player.hp).toBe(w.player.maxHp);
  });
});
