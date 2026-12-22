import { describe, expect, it } from 'vitest';
import { World, HEAL_AIM, HEAL_SMALL, type Input } from '../sim/world';
import { shareLine, endBrief } from '../client/endbrief';

// Batch 16 step 5zy (Steve's pick "All three", 22 Dec 2026): your share in a bot party shows (docs/design/party-share.md).
type Inner = { radiantBurst(): void; use(i: number): void; rebuildHash(): void; healAllies(x: number, y: number, r: number, amount: number, only?: number): number; damageDealt: number };

/** A Lumen (hero 0) and a half-health Bulwark (hero 1) beside her, no foes. */
function pair(dist = 40) {
  const w = new World({ seed: 4, cls: 'lumen', party: [{ cls: 'bulwark' }] });
  const inner = w as unknown as Inner;
  for (const e of w.enemies) e.alive = false;
  inner.use(0);
  const tank = w.heroes[1].player;
  tank.x = w.player.x + dist;
  tank.y = w.player.y;
  tank.hp = tank.maxHp * 0.5;
  inner.rebuildHash();
  return { w, inner, tank };
}
const still: Input = { x: 0, y: 0 };

describe('your share in a bot party (batch 16 step 5zy)', () => {
  it('counts the healing each hero gives others, and each hero\'s damage, by hero index', () => {
    const { w, inner, tank } = pair();
    const got = inner.healAllies(tank.x, tank.y, 10, 50, 1);
    expect(got).toBe(50);
    inner.damageDealt = 300;
    w.heroes[1].damageDealt = 100;
    const s = w.partyShare();
    expect(s.heal).toEqual([50, 0]);
    expect(s.dmg).toEqual([300, 100]);
  });

  it('marks a friend heal under HEAL_SMALL of their health small, and a bigger one not', () => {
    const { w, inner, tank } = pair();
    inner.healAllies(tank.x, tank.y, 10, tank.maxHp * HEAL_SMALL * 0.5, 1);
    const tick = w.events.filter((e) => e.type === 'heal').pop() as { small?: true; to?: number };
    expect(tick.small).toBe(true);
    expect(tick.to).toBe(1);
    inner.healAllies(tank.x, tank.y, 10, tank.maxHp * 0.1, 1);
    const big = w.events.filter((e) => e.type === 'heal').pop() as { small?: true };
    expect(big.small).toBeUndefined();
  });

  it("the aimed heal's heal event says aim (the client draws it big from aimHeal), and plain heals don't", () => {
    const { w, inner, tank } = pair();
    w.step([{ ...still, aim: 1 }, still]);
    inner.radiantBurst();
    const aimed = w.events.find((e) => e.type === 'heal' && (e as { to?: number }).to === 1 && (e as { aim?: true }).aim);
    expect(aimed).toBeTruthy();
    expect((aimed as { amount: number }).amount).toBeGreaterThanOrEqual(tank.maxHp * HEAL_AIM.share * 0.99);
    expect(w.events.find((e) => e.type === 'aimHeal')).toBeTruthy();
    w.events.length = 0;
    inner.radiantBurst();
    expect(w.events.some((e) => e.type === 'heal' && (e as { aim?: true }).aim)).toBe(false);
  });

  it('shareLine: damage share, healing only when you gave some, nothing solo', () => {
    expect(shareLine({ dmg: [570, 100, 200, 130], heal: [0, 0, 400, 0] }, 0)).toBe('Your share: 57% of the damage');
    expect(shareLine({ dmg: [280, 300, 220, 200], heal: [900, 0, 0, 0] }, 0)).toBe('Your share: 28% damage, 100% healing');
    expect(shareLine({ dmg: [10], heal: [0] }, 0)).toBe('');
    expect(shareLine({ dmg: [0, 0], heal: [0, 0] }, 0)).toBe('');
    expect(shareLine({ dmg: [1, 3], heal: [0, 0] }, 1)).toBe('Your share: 75% of the damage');
  });

  it("the short end screen shows the share line after what felled you, and after a win's level", () => {
    const share = 'Your share: 57% of the damage';
    expect(endBrief({ victory: false, blow: 'Felled by Hound', share })).toEqual(['Felled by Hound', share]);
    expect(endBrief({ victory: true, level: { level: 11 }, share, best: 'New best time: 2:10' })).toEqual(['Level 11!', share]);
  });
});
