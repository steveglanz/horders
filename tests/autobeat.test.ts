import { describe, expect, it } from 'vitest';
import { World, AUTO_BEAT } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';

type Peek = { damageEnemy(i: number, a: number, c: boolean, silent?: boolean): void; hitSrc: 0 | 1 | 2; updateWeapons(dt: number): void; time: number };

/** A world in a fight whose first live foe is made a big boss (ward off, so hits land whole). */
function bossWorld(): { w: World; i: number; peek: Peek } {
  const w = new World({ seed: 5, route: ['brute', 'brute', 'brute', 'brute', 'kilnMother'] });
  while (w.state !== 'ended' && w.time < 600 && !(w.phase === 'fight' && w.enemies.some((e) => e.alive))) {
    if (w.state === 'draft') w.choose(botChoose(w));
    else w.step(botInput(w));
  }
  const i = w.enemies.findIndex((e) => e.alive);
  const e = w.enemies[i];
  e.def = { ...e.def, rank: 'boss' as const };
  e.ward = 0;
  e.hp = e.maxHp = 1e6;
  return { w, i, peek: w as unknown as Peek };
}

function auto(w: World, peek: Peek, i: number, amount = 10, silent = false): number {
  const before = w.enemies[i].hp;
  peek.hitSrc = 1;
  peek.damageEnemy(i, amount, false, silent);
  peek.hitSrc = 0;
  return before - w.enemies[i].hp;
}

const hitsOn = (w: World) => w.events.filter((ev) => ev.type === 'hit').length;

describe('AUTO_BEAT (boss epic step 3: hits that land)', () => {
  it('auto hits on a boss bank and land together on every 3rd, as one bigger number', () => {
    const { w, i, peek } = bossWorld();
    w.events.length = 0;
    const got: number[] = [];
    for (let k = 0; k < AUTO_BEAT.every; k++) got.push(auto(w, peek, i));
    expect(got.slice(0, -1).every((d) => d === 0)).toBe(true);
    expect(got[got.length - 1]).toBeGreaterThan(0);
    const hits = w.events.filter((ev) => ev.type === 'hit');
    expect(hits.length).toBe(1);
    expect(hits[0].type === 'hit' && hits[0].amount).toBeCloseTo(got[got.length - 1], 5);
  });

  it('the same damage lands in the end as with no beat (damage per second unchanged)', () => {
    const { w, i, peek } = bossWorld();
    let total = 0;
    for (let k = 0; k < AUTO_BEAT.every * 4; k++) total += auto(w, peek, i);
    const { w: w2, i: i2, peek: p2 } = bossWorld();
    const every = AUTO_BEAT.every;
    AUTO_BEAT.every = 1;
    let plain = 0;
    try {
      for (let k = 0; k < every * 4; k++) plain += auto(w2, p2, i2);
    } finally {
      AUTO_BEAT.every = every;
    }
    expect(total).toBeCloseTo(plain, 5);
  });

  it('a held bank lands on its own after AUTO_BEAT.hold s', () => {
    const { w, i, peek } = bossWorld();
    expect(auto(w, peek, i)).toBe(0);
    w.events.length = 0;
    const before = w.enemies[i].hp;
    peek.time += AUTO_BEAT.hold + 0.01;
    peek.updateWeapons(0);
    expect(w.enemies[i].hp).toBeLessThan(before);
    expect(hitsOn(w)).toBeGreaterThan(0);
    expect(w.player.beatN ?? 0).toBe(0);
  });

  it('a bank that would kill the boss lands at once', () => {
    const { w, i, peek } = bossWorld();
    w.enemies[i].hp = 1;
    expect(auto(w, peek, i)).toBeGreaterThan(0);
    expect(w.enemies[i].alive).toBe(false);
  });

  it('trash and silent splash hits never bank', () => {
    const { w, i, peek } = bossWorld();
    expect(auto(w, peek, i, 10, true)).toBeGreaterThan(0);
    w.enemies[i].def = { ...w.enemies[i].def, rank: 'normal' as const };
    expect(auto(w, peek, i)).toBeGreaterThan(0);
  });
});
