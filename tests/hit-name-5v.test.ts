import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { BURST_SHARE, BURST_WINDOW, DRAIN_LINES, DRAIN_REARM, DRAIN_WINDOW } from '../sim/mastery';

// Batch 16 step 5v: a slow drain names itself as health falls past half and a quarter; the killing blow names itself.
type Inner = { hurtPlayer(amount: number, src?: number, unblockable?: boolean, cause?: string, blow?: string): void };

function hero() {
  const w = new World({ seed: 3, omens: [], cls: 'emberwright', unlockLevel: 10 });
  for (const e of w.enemies) e.alive = false;
  const p = w.player;
  p.maxHp = 1000; p.hp = 1000;
  p.haloUsed = true; p.relicSpent = true; p.windUsed = true;
  const inner = w as unknown as Inner;
  // Only these hits land: foes the run wakes while time passes (Sherds, hounds) would add their own.
  const hurt = inner.hurtPlayer;
  let mine = false;
  inner.hurtPlayer = function (this: World, ...a: Parameters<Inner['hurtPlayer']>) { if (mine) hurt.apply(this, a); };
  const take = (share: number, cause: string, blow?: string) => {
    w.events.length = 0;
    p.shieldT = 0;
    mine = true;
    inner.hurtPlayer(p.maxHp * share, -1, true, cause, blow);
    mine = false;
    const ev = w.events.find((e) => e.type === 'playerHurt') as { name?: string } | undefined;
    return ev?.name;
  };
  const wait = (sec: number) => { for (let k = 0; k < Math.ceil(sec * 30); k++) { p.hp = Math.max(p.hp, 1); w.step({ x: 0, y: 0 }); } };
  return { w, p, take, wait };
}

describe('batch 16 step 5v: a slow drain and the killing blow name themselves', () => {
  it('the numbers: half and a quarter, a window past the burst window', () => {
    expect(DRAIN_LINES).toEqual([0.5, 0.25, 0.1]);
    expect(DRAIN_WINDOW).toBeGreaterThan(BURST_WINDOW);
    expect(DRAIN_REARM).toBeGreaterThan(0);
  });

  it('3% a second is quiet above half and names its source as health falls past half', () => {
    const { p, take, wait } = hero();
    p.hp = 600;
    const names: (string | undefined)[] = [];
    for (let k = 0; k < 4; k++) { names.push(take(0.03, 'Warded Crock')); wait(1); }
    expect(names).toEqual([undefined, undefined, undefined, 'Warded Crock ×4!']);
    expect(0.03 * 2).toBeLessThan(BURST_SHARE); // never a burst
  });

  it('names what took most of the last window, not older hits', () => {
    const { p, take, wait } = hero();
    p.hp = 560;
    take(0.04, 'Spout', 'Lob');
    wait(DRAIN_WINDOW + 0.5); // that Lob falls out of the window
    p.hp = 530;
    take(0.02, 'Kettle'); // 53% -> 51%
    wait(1);
    p.hp = 510;
    expect(take(0.02, 'Kettle')).toBe('Kettle ×2!'); // 51% -> 49%: the Lob is out of the window
  });

  it('each line names once until health is back above it, then again', () => {
    const { p, take, wait } = hero();
    p.hp = 520;
    expect(take(0.03, 'Kettle')).toBe('Kettle!'); // 52% -> 49%
    wait(3);
    p.hp = 530; // a small heal, not past the re-arm line
    expect(take(0.04, 'Kettle')).toBeUndefined();
    wait(3);
    p.hp = 500 + DRAIN_REARM * 1000 + 10; // healed past the re-arm line
    wait(0.1);
    expect(take(0.03, 'Kettle')).toBeUndefined(); // 61% -> 58%: above half
    wait(3);
    p.hp = 510;
    expect(take(0.03, 'Kettle')).toMatch(/^Kettle/); // re-armed: names again
    wait(3);
    expect(take(0.03, 'Kettle')).toBeUndefined();
    wait(3);
    p.hp = 260;
    expect(take(0.02, 'Smoker')).toMatch(/^(Kettle|Smoker)/); // past a quarter
  });

  it('the blow that downs the hero names itself, however small', () => {
    const { p, take } = hero();
    p.hp = 40;
    expect(take(0.05, 'Warded Crock', 'Ground Pound')).toBe('Ground Pound!');
    expect(p.hp).toBeLessThanOrEqual(0);
  });

  it('step 5zp: a drain that starts under a quarter names itself past a tenth (Overheat in Hold the hearth)', () => {
    const { p, take, wait } = hero();
    p.hp = 240;
    const names: (string | undefined)[] = [];
    for (let k = 0; k < 5; k++) { names.push(take(0.04, 'Overheat')); wait(1.5); }
    // 24% -> 20% -> 16% -> 12% -> 8%: the fifth step crosses a tenth.
    expect(names).toEqual([undefined, undefined, undefined, undefined, 'Overheat ×5!']);
  });
});
