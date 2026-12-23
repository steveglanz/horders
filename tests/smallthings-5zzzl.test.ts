// Batch 16 step 5zzzl: small things from the 5zzzb panel. The browser half is tools/smallthings5zzzl.cjs.
import { describe, expect, it } from 'vitest';
import { AB_NOTES, missNote } from '../client/abnote';
import { keyButton } from '../client/endbrief';
import { moreLine, type ChestPick } from '../client/winflow';
import { SETS } from '../sim/content/sets';
import { TIER_RULE_TUNING } from '../sim/content/tierrules';
import { TICK, World } from '../sim/world';

/** A running world with one foe `gap` away, `castT` seconds into a cast Quench can stop. */
function casting(castT: number, gap = 100, rules: string[] = ['hardCasts'], interruptible = true): World {
  const w = new World({ seed: 5, tier: 10, rules: rules as never });
  for (let n = 0; n < 600 && w.state !== 'running'; n++) { if (w.state === 'draft') w.choose(0); w.step({ x: 0, y: 0 }); }
  w.enemies.forEach((e) => { e.alive = false; });
  const i = (w as unknown as { spawn(k: string, x: number, y: number): number }).spawn('cinderBrute', w.player.x + gap, w.player.y);
  Object.assign(w.enemies[i], { castId: 'groundPound', castName: 'Ground Pound', castDur: 2, castT, interruptible });
  return w;
}

describe('small things from the 5zzzb panel', () => {
  it('a Quench in the first half second of a cast (Hard Casts) says it was too soon', () => {
    expect(missNote(casting(0.2))).toBe(AB_NOTES.tooSoon);
    // The step that refused the press has moved the cast on by one tick by the time the word is asked for.
    expect(missNote(casting(TIER_RULE_TUNING.hardCastLock + TICK / 2))).toBe(AB_NOTES.tooSoon);
  });

  it('it still says there was no cast to stop when waiting would not have helped', () => {
    expect(missNote(casting(0.2, 5000))).toBe(AB_NOTES.noCast);
    expect(missNote(casting(0.2, 100, []))).toBe(AB_NOTES.noCast);
    expect(missNote(casting(0.2, 100, ['hardCasts'], false))).toBe(AB_NOTES.noCast);
    const w = casting(0.2);
    w.enemies.forEach((e) => { e.castId = undefined as never; });
    expect(missNote(w)).toBe(AB_NOTES.noCast);
  });

  it('a won lower Key climbs back up toward your own; "On to" is new ground only', () => {
    expect(keyButton(14, 15, 19)).toBe('Back up to Key +15');
    expect(keyButton(18, 19, 19)).toBe('Back to your Key +19');
    expect(keyButton(14, 13, 19)).toBe('Down to Key +13');
    expect(keyButton(19, 20)).toBe('On to Key +20');
  });

  it("under a foe's piece the chest's own is named, and the rest counted", () => {
    const p = { found: true, chestHeld: 'Coat (Rare chest piece)', more: 1, foes: 0 } as ChestPick;
    expect(moreLine(p)).toBe('From the chest: Coat (Rare chest piece)');
    expect(moreLine({ ...p, more: 5, foes: 2 })).toBe('From the chest: Coat (Rare chest piece) and 2 more. Also in your Bags: 2 found on foes');
    expect(moreLine({ ...p, copies: 1 })).toBe('From the chest: Coat (Rare chest piece). Also: 1 copy of a Treasure you already have');
  });

  it('a party set says where it works, not that it does nothing', () => {
    const all = Object.values(SETS).flatMap((s) => s.bonus);
    expect(all.some((b) => /nothing solo/.test(b))).toBe(false);
    expect(all.filter((b) => /Works in a party only: friends or bots/.test(b))).toHaveLength(3);
  });
});
