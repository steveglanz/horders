import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { LUNGE_BLOW, bigHitLine } from '../sim/mastery';
import { RELICS } from '../sim/content/relics';
import { FIRST_SIGHT } from '../sim/content/help';
import { shareLine } from '../client/endbrief';
import { SIGN_STRAY, signLift } from '../client/besidehero';

// Batch 16 step 5zzzzf (5zzzzb panel, 23 Dec 2026): the words and the sums of its small things; the screens are in tools/smallthings5zzzzf.cjs.
type Inner = { hurtPlayer(a: number, src: number, un: boolean, cause?: string, blow?: string): void };

describe('hits say what hit you, not only who', () => {
  it('names a lunge and a red mark drawn with no cast, and leaves named attacks and hazards alone', () => {
    expect(bigHitLine('Crock', LUNGE_BLOW)).toBe("Crock's lunge!");
    expect(bigHitLine('Crock', '', false, true)).toBe("Crock's red mark!");
    expect(bigHitLine('Crock', '', true)).toBe("Crock's swing!");
    expect(bigHitLine('Crock', 'Ground Pound', false, true)).toBe('Ground Pound!');
    expect(bigHitLine('lava')).toBe('Lava!');
  });

  it('only a foe\'s mark is called a red mark: not a hazard, nor a hit that was no mark', () => {
    const w = new World({ seed: 4, cls: 'bulwark' }), p = w.player;
    const say = (cause: string, blow?: string) => {
      w.events.length = 0; p.hp = p.maxHp; p.shieldT = 0;
      (w as unknown as Inner).hurtPlayer(p.maxHp * 0.3, -1, true, cause, blow);
      return (w.events.find((e) => e.type === 'playerHurt') as { name?: string }).name;
    };
    expect(say('Crock', '')).toBe("Crock's red mark!");
    expect(say('Crock')).toBe('Crock!');
    expect(say('a cave-in', '')).toBe('A cave-in!');
  });
});

describe("a tank's share", () => {
  it('counts what was aimed at each hero in a party, and says it', () => {
    const w = new World({ seed: 4, cls: 'bulwark', party: [{ cls: 'lumen' }] });
    w.player.shieldT = 0;
    (w as unknown as Inner).hurtPlayer(100, -1, true, 'lava');
    const s = w.partyShare().soak;
    expect(s[0]).toBeGreaterThan(0);
    expect(s[1]).toBe(0);
  });

  it('counts nothing alone', () => {
    const w = new World({ seed: 4, cls: 'bulwark' });
    (w as unknown as Inner).hurtPlayer(100, -1, true, 'lava');
    expect(w.partyShare().soak).toEqual([0]);
  });

  it('is on the end screen for a tank only', () => {
    const s = { dmg: [20, 80], heal: [0, 0], soak: [60, 40] };
    expect(shareLine(s, 0, true)).toContain('took 60% of hits');
    expect(shareLine(s, 0)).not.toContain('took');
  });
});

describe('words', () => {
  it('Deep Pocket speaks of what fights pay, and the Bags of what a set Treasure counts', () => {
    const d = Object.values(RELICS).find((r) => r.name === 'Deep Pocket')!;
    expect(d.text).toContain('your fights pay');
    expect(d.text).not.toContain('carry home');
    expect(FIRST_SIGHT.bagsSet).toContain('A set Treasure alone counts as 2, or 3 from rank 2.');
  });
});

describe('signLift', () => {
  const sign = { l: 100, r: 260, t: 300, b: 350 }, bar = { l: 160, r: 320, t: 320, b: Infinity };
  it('leaves a clear sign alone', () => expect(signLift(sign, [], undefined, 90, 568, 0)).toBe(0));
  it('steps off the buttons', () => {
    const d = signLift(sign, [bar], undefined, 90, 568, 0)!;
    expect(sign.b + d).toBeLessThanOrEqual(bar.t);
  });
  it('would sooner cover your hero than go', () => {
    const hero = { l: 170, r: 190, t: 250, b: 300 }, arrow = { l: 150, r: 200, t: 100, b: 249 };
    expect(signLift(sign, [bar, arrow], hero, 90, 568, 0)).toBeLessThan(0);
  });
  it('is left off when nothing near is clear', () => {
    expect(signLift(sign, [{ l: 0, r: 400, t: 300 - SIGN_STRAY * 2, b: Infinity }], undefined, 90, 568, 0)).toBeUndefined();
  });
});
