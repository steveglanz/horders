import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { botChoose, reactBot } from '../sim/bot';
import { bestKey, newHero } from '../sim/hero';
import { RUSH_RUN, applyRush, carryOf, rushOpen, rushOptions, rushPlaces, rushTier, type RushCarry } from '../sim/content/bossrush';
import { DUNGEONS } from '../sim/content/dungeon';

describe('Boss Rush (top ten step 14)', () => {
  it('opens at the First Seal and holds every open launch place, at the last one\'s unlock tier', () => {
    expect(rushOpen(3)).toBe(false);
    expect(rushOpen(4)).toBe(true);
    expect(rushPlaces(4)).toEqual(['kiln', 'foundry']);
    expect(rushPlaces(9)).toEqual(['kiln', 'foundry', 'glarewell']);
    expect(rushPlaces(15)).toEqual(['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline']);
    expect(rushTier(rushPlaces(4))).toBe(4);
    expect(rushTier(rushPlaces(15))).toBe(13);
    for (const d of RUSH_RUN.places) expect(DUNGEONS[d].style).toBe('solo');
  });

  it('a leg starts at the boss door with the carried Sparks, level, the heal and its own picks', () => {
    const places = rushPlaces(13);
    const carry: RushCarry = { talents: { stoke: 2 }, hp: 0.4, level: 5, time: 50 };
    const w = new World(rushOptions({ seed: 7, cls: 'emberwright' }, places, 1, carry));
    expect(w.rush?.leg).toBe(1);
    expect(w.omens).toEqual([]);
    w.step({ x: 0, y: 0 });
    expect(w.halls?.done).toBe(true);
    expect(w.talents.stoke).toBe(2);
    expect(w.player.level).toBe(5 + RUSH_RUN.legLevels);
    expect(w.player.pendingLevels).toBe(RUSH_RUN.legLevels);
    expect(w.player.hp / w.player.maxHp).toBeCloseTo(0.4 + RUSH_RUN.heal, 5);
    // No Sealed Jar, and a leg sets no ladder best time.
    expect(w.jar).toBeFalsy();
    expect(bestKey(w.summary())).toBe('');
  });

  it('the first leg brings the door picks at full health', () => {
    const w = new World(rushOptions({ seed: 7, cls: 'bulwark' }, rushPlaces(4), 0));
    w.step({ x: 0, y: 0 });
    expect(w.player.pendingLevels).toBe(RUSH_RUN.doorLevels);
    expect(w.player.hp).toBe(w.player.maxHp);
  });

  it('a bot finishes the First Seal Rush, and the carry passes Sparks on', () => {
    const places = rushPlaces(4);
    let carry: RushCarry | undefined;
    let felled = 0;
    for (let leg = 0; leg < places.length; leg++) {
      const w = new World(rushOptions({ seed: 3, cls: 'bulwark' }, places, leg, carry));
      const drive = reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: 48 + leg });
      while (w.state !== 'ended' && w.time < 400) {
        if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
        w.step(drive(w));
      }
      const before = carry;
      carry = carryOf(w, carry);
      if (before) for (const [id, n] of Object.entries(before.talents)) expect(carry.talents[id as keyof typeof carry.talents] ?? 0).toBeGreaterThanOrEqual(n);
      if (!w.summary().victory) break;
      felled++;
    }
    expect(felled).toBe(places.length);
    expect(carry!.level).toBe(1 + RUSH_RUN.doorLevels + RUSH_RUN.legLevels * (places.length - 1));
  }, 30000);

  it('banks embers per boss and a best time only for a finished Rush', () => {
    const h = newHero();
    const e0 = h.embers;
    const lost = applyRush(h, { felled: 1, of: 2, time: 80, legs: [60] });
    expect(lost.embers).toBe(RUSH_RUN.embersPerBoss);
    expect(lost.newBest).toBe(false);
    expect(h.rushBest).toBeUndefined();
    const won = applyRush(h, { felled: 2, of: 2, time: 150.04, legs: [60, 90] });
    expect(won.newBest).toBe(true);
    expect(h.rushBest?.['2']).toBe(150);
    const slower = applyRush(h, { felled: 2, of: 2, time: 170, legs: [70, 100] });
    expect(slower.newBest).toBe(false);
    expect(slower.best).toBe(150);
    expect(h.embers).toBe(e0 + RUSH_RUN.embersPerBoss * 5);
  });
});
