import { describe, expect, it } from 'vitest';
import { World, TICK } from '../sim/world';
import { BIG_HIT_SHARE, bigHitLine } from '../sim/mastery';

type Inner = {
  spawn(kind: string, x: number, y: number): number;
  addTelegraph(shape: 'circle' | 'cone', x: number, y: number, r: number, angle: number, arc: number, dur: number, dmg: number, kind?: 'hit' | 'soak' | 'bloom', owner?: number, cause?: string): void;
  startCast(i: number, id: string, name: string, dur: number, interruptible: boolean): boolean;
  hurtPlayer(amount: number, src?: number, unblockable?: boolean, cause?: string, blow?: string): void;
};

function room(): { w: World; inner: Inner; i: number } {
  const w = new World({ seed: 3, omens: [], cls: 'emberwright', unlockLevel: 10 });
  for (const e of w.enemies) e.alive = false;
  const inner = w as unknown as Inner;
  return { w, inner, i: inner.spawn('cinderBrute', w.player.x + 150, w.player.y) };
}

/** The playerHurt events of the next s seconds. */
function hurts(w: World, s: number): { amount: number; name?: string }[] {
  const out: { amount: number; name?: string }[] = [];
  for (let k = 0; k < Math.ceil(s / TICK); k++) {
    w.step({ x: 0, y: 0 });
    for (const ev of w.events) if (ev.type === 'playerHurt') out.push(ev);
  }
  return out;
}

describe('batch 16 step 5k: a big hit names its attack as it lands', () => {
  it('words: the attack name, else the foe or hazard, short for a phone', () => {
    expect(bigHitLine('Cinder Brute', 'Ground Pound')).toBe('Ground Pound!');
    expect(bigHitLine('Smolderhusk, the Kiln Mother', '')).toBe('Smolderhusk!');
    expect(bigHitLine('red marks on the floor', '')).toBe('Red marks on the floor!');
    expect(bigHitLine('the dungeon', '')).toBe('');
    expect(bigHitLine(undefined, '')).toBe('');
  });

  it('a named cast mark over the share of max health carries the cast name on playerHurt', () => {
    const { w, inner, i } = room();
    const p = w.player;
    p.maxHp = 400; p.hp = 400;
    inner.startCast(i, 'test', 'Ground Pound', 5, false);
    inner.addTelegraph('circle', p.x, p.y, 60, 0, 0, 0.3, 200, 'hit', i);
    const evs = hurts(w, 0.5).filter((e) => e.amount >= p.maxHp * BIG_HIT_SHARE);
    expect(evs.length).toBeGreaterThan(0);
    expect(evs[0].name).toBe('Ground Pound!');
  });

  it('small hits stay quiet; a big hit with no attack name gives the foe', () => {
    const { w, inner, i } = room();
    const p = w.player;
    p.maxHp = 1000; p.hp = 1000;
    const name = w.enemies[i].def.name;
    const take = (amount: number) => {
      w.events.length = 0;
      inner.hurtPlayer(amount, i, true);
      return w.events.find((e) => e.type === 'playerHurt') as { amount: number; name?: string } | undefined;
    };
    const small = take(40);
    expect(small && small.amount > 0 && small.amount < p.maxHp * BIG_HIT_SHARE).toBe(true);
    expect(small?.name).toBeUndefined();
    const big = take(600);
    if (big && big.amount >= p.maxHp * BIG_HIT_SHARE) expect(big.name).toBe(bigHitLine(name, ''));
    else throw new Error(`big hit landed as ${big?.amount}`);
  });
});
