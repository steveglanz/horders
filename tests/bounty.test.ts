import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../sim/content/achievements';
import { World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { BOUNTY, bountyEmbers, bountyFor, dayOf } from '../sim/content/bounty';
import { applyRun, newHero, runEmbers } from '../sim/hero';
import { DUNGEONS } from '../sim/content/dungeon';
import { genQuick, hallsCheck } from '../sim/halls';
import { NOTICE_BOARD_RUNS, boardOpen } from '../sim/noticeboard';

function play(w: World, max = 600) {
  while (w.state !== 'ended' && w.time < max) {
    if (w.state === 'draft') w.choose(botChoose(w));
    else w.step(botInput(w));
  }
}

function bountyWorld(day: number, maxTier: number, halls = true) {
  const b = bountyFor(day, maxTier);
  return { b, w: new World({ seed: b.seed, tier: b.tier, dungeon: b.dungeon, route: [...b.route], omens: [b.twist], bounty: b.day, halls }) };
}

describe('Quick Delve (the daily bounty)', () => {
  it('is the same for everyone on a day and changes day to day', () => {
    const day = dayOf(Date.UTC(2026, 10, 20));
    const a = bountyFor(day, 9), b = bountyFor(day, 9);
    expect(a).toEqual(b);
    const week = Array.from({ length: 7 }, (_, k) => JSON.stringify(bountyFor(day + k, 9)));
    expect(new Set(week).size).toBeGreaterThan(1);
  });

  it('is two trash rooms and two fights ending in the dungeon boss, at one tier below the best', () => {
    for (let d = 0; d < 20; d++) {
      const b = bountyFor(20400 + d, 6);
      expect(b.route).toHaveLength(5);
      expect(b.route[4]).toBe(DUNGEONS[b.dungeon].boss);
      expect(DUNGEONS[b.dungeon].openers).toContain(b.route[0]);
      expect(DUNGEONS[b.dungeon].openers).toContain(b.route[1]);
      expect(new Set(b.route.slice(0, 4)).size).toBe(4);
      expect(b.tier).toBe(5);
    }
  });

  it('falls back to the Kiln when the day dungeon is locked, keeping seed and twist', () => {
    let day = 20400;
    while (bountyFor(day, 9).dungeon !== 'foundry') day++;
    const low = bountyFor(day, 1), high = bountyFor(day, 9); // the Foundry opens at tier 2 (variety step 1)
    expect(low.dungeon).toBe('kiln');
    expect(low.seed).toBe(high.seed);
    expect(low.twist).toBe(high.twist);
  });

  it('a bounty run has no forks, carries its twist, and is deterministic', () => {
    const { b, w } = bountyWorld(20412, 3);
    const { w: w2 } = bountyWorld(20412, 3);
    let forks = 0;
    while (w.state !== 'ended' && w.time < 120) {
      if (w.phase === 'choose') forks++;
      if (w.state === 'draft') { w.choose(botChoose(w)); w2.choose(botChoose(w2)); }
      else { w.step(botInput(w)); w2.step(botInput(w2)); }
    }
    expect(forks).toBe(0);
    expect(w.omens).toEqual([b.twist]);
    expect(w.hash()).toBe(w2.hash());
  }, 60000);

  it('pays once a day and never moves the tier ladder or Grit', () => {
    const h = newHero();
    h.maxTier = 4;
    h.grit = { key: 'kiln:4', stacks: 2 };
    h.achieved = ACHIEVEMENTS.map((a) => a.id); // only the bounty's embers here
    const base = { victory: true, tier: 3, time: 200, kills: 10, level: 5, damageDealt: 5000, talents: {}, dungeon: 'kiln' as const, bounty: 20412 };
    const e0 = h.embers;
    const r1 = applyRun(h, 1, base, false);
    expect(r1.bountyEmbers).toBe(bountyEmbers(3));
    // The bounty's pay comes on top of the embers every run carries home (runEmbers).
    expect(h.embers - e0).toBe(bountyEmbers(3) + runEmbers(base));
    const r2 = applyRun(h, 2, base, false);
    expect(r2.bountyEmbers).toBe(0);
    applyRun(h, 3, { ...base, victory: false }, false);
    expect(h.maxTier).toBe(4);
    expect(h.grit).toEqual({ key: 'kiln:4', stacks: 2 });
    const r3 = applyRun(h, 4, { ...base, bounty: 20413 }, false);
    expect(r3.bountyEmbers).toBe(bountyEmbers(3));
    expect(BOUNTY.emberBase).toBe(30);
  });

  it('a win reports its time and your best earlier that day (playtest fix, 29 Nov panel)', () => {
    const h = newHero();
    const base = { victory: true, tier: 3, time: 220.4, kills: 10, level: 5, damageDealt: 5000, talents: {}, dungeon: 'kiln' as const, bounty: 20412 };
    const r1 = applyRun(h, 1, base, false);
    expect([r1.bountyTime, r1.bountyBestBefore]).toEqual([220, undefined]);
    const r2 = applyRun(h, 2, { ...base, time: 240 }, false);
    expect([r2.bountyTime, r2.bountyBestBefore]).toEqual([240, 220]);
    const r3 = applyRun(h, 3, { ...base, time: 199.6 }, false);
    expect([r3.bountyTime, r3.bountyBestBefore]).toEqual([199, 220]);
    expect(h.bountyBest).toEqual({ day: 20412, seconds: 199 });
    // A loss shows no time; a new day starts with no best.
    expect(applyRun(h, 4, { ...base, victory: false }, false).bountyTime).toBeUndefined();
    const r5 = applyRun(h, 5, { ...base, bounty: 20413, time: 300 }, false);
    expect([r5.bountyTime, r5.bountyBestBefore]).toEqual([300, undefined]);
    // A delve that isn't Quick Delve has no time line.
    const { bounty: _b, ...plain } = base;
    expect(applyRun(h, 6, plain, false).bountyTime).toBeUndefined();
  });

  it('is played on its own small map: two trash rooms, the named fight, then the hard fight guarding the boss door', () => {
    const g = genQuick();
    expect(hallsCheck({ rooms: g.rooms, corridors: g.corridors, door: g.door, packs: g.spots, layoutRooms: g.layoutRooms })).toEqual([]);
    for (const d of [20400, 20401, 20402, 20403, 20404, 20405]) {
      for (const maxTier of [2, 5, 9]) {
        const { b, w } = bountyWorld(d, maxTier);
        const m = w.halls!;
        expect(m, `${d} t${maxTier}`).toBeTruthy();
        expect(m.packs.map((p) => [p.role, p.enc, !!p.guard])).toEqual([['A', b.route[0], false], ['B', b.route[1], false], ['C', b.route[2], false], ['E', b.route[3], true]]);
        // The same map and packs for everyone that day, whatever their own run seed would have been.
        expect(JSON.stringify(bountyWorld(d, maxTier).w.halls)).toBe(JSON.stringify(m));
      }
    }
  });

  it('lights on the Notice Board after the third finished delve, won or lost', () => {
    const h = newHero();
    const run = (victory: boolean) => ({ victory, tier: 1, time: 200, kills: 10, level: 2, damageDealt: 5000, talents: {}, dungeon: 'kiln' as const });
    expect(NOTICE_BOARD_RUNS).toBe(3);
    expect(boardOpen(h)).toBe(false);
    applyRun(h, 1, run(true), false);
    applyRun(h, 2, run(false), false);
    expect(boardOpen(h)).toBe(false);
    applyRun(h, 3, run(false), false);
    expect(boardOpen(h)).toBe(true);
  });

  it('the autopilot can win a bounty at a reachable tier', () => {
    let wins = 0;
    for (let d = 0; d < 6; d++) {
      const { w } = bountyWorld(20400 + d, 2);
      play(w);
      if (w.victory) wins++;
    }
    expect(wins).toBeGreaterThan(0);
  }, 120000);
});
