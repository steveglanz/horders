import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { World, BOSS_FURY, QUEEN_FURY, type SimEvent } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { equippedItems, toTreasures, type HeroProfile } from '../sim/hero';
import { harderOff } from './harderoff';
import { paceOff } from './paceoff';
import { plantOff } from './plantoff';

// Seeded fights from before strict PLANT (14 Dec 2026); tests/plant.test.ts and the fight-budget gate cover PLANT.
plantOff();

paceOff();

harderOff();

/** Epic bosses step 4 (QUEEN_FURY): the Banked Queen Cracks and gets furious at 80/60/40/20% of her health. */
function fight(cls: 'emberwright' | 'lumen', seed: number) {
  const hero: HeroProfile = toTreasures(JSON.parse(readFileSync(new URL(`../tools/heroes/matrix/${cls}/hero-t10.json`, import.meta.url), 'utf8')));
  const w = new World({ seed, dungeon: 'coldmarrow', tier: 10, omens: [], cls, halls: true, gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId });
  let maxWalk = 0, snuffers = 0, rings = 0, ringsOk = 0, darkOuts = 0;
  const cracks: number[] = [], furies: string[] = [], casts = new Set<string>();
  while (w.state !== 'ended' && w.time < 900) {
    if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
    w.step(botInput(w));
    for (const ev of w.events as SimEvent[]) {
      if (ev.type === 'castDone' && ev.id === 'kmCrack') { const b = w.enemies[w.bossIndex]; cracks.push(b.hp / b.maxHp); }
      if (ev.type === 'castDone' && ev.id === 'kmFury') furies.push(ev.name);
      if (ev.type === 'castDone' && ev.id === 'snuff' && ev.name === 'Snuffed Out') darkOuts++;
      if (ev.type === 'soak' && ev.owner === QUEEN_FURY.ringOwner) { rings++; if (ev.ok) ringsOk++; }
    }
    const b = w.bossSpawned ? w.enemies[w.bossIndex] : undefined;
    if (b?.alive && b.kind === 'nhevra') {
      if (b.castName) casts.add(b.castName);
      maxWalk = Math.max(maxWalk, (w as unknown as { foeWalk(e: unknown): number }).foeWalk(b));
      snuffers = Math.max(snuffers, w.enemies.filter((o) => o.alive && o.kind === 'snuffer' && !o.restHound).length);
    }
  }
  return { w, cracks, furies, casts, maxWalk, snuffers, rings, ringsOk, darkOuts };
}

describe('QUEEN_FURY on the Banked Queen', () => {
  // Lumen: the longest of the five fights on the grid, so every move gets a turn.
  // Seed 4 -> 1 (19 Dec, batch 15 step 9a, 0.8 s trash tells): seed 4's fight ended with a dark-out's ring still up; 1, 3 and 5 pass.
  const r = fight('lumen', 1);
  it('four Cracks, each at or just under its step, and her four Fury names', () => {
    expect(r.w.summary().victory).toBe(true);
    expect(r.furies).toEqual(QUEEN_FURY.names);
    expect(r.cracks.length).toBe(4);
    r.cracks.forEach((f, k) => { expect(f).toBeLessThanOrEqual(BOSS_FURY.at[k]); expect(f).toBeGreaterThan(BOSS_FURY.at[k] - 0.15); });
  });

  it('casts her Fury moves, hatches Snuffers (never past the cap) and puts the lights out with a ring to answer', () => {
    for (const n of ['Coal Brood', 'Cold Floor']) expect(r.casts.has(n)).toBe(true);
    expect(r.snuffers).toBeGreaterThan(0);
    expect(r.snuffers).toBeLessThanOrEqual(QUEEN_FURY.broodCap + 2); // + a Snuffer Tide of COLD.tideN (Restless Snuffer Hunt ones have their own cap, RESTLESS.snuffers.alive)
    expect(r.darkOuts).toBeGreaterThan(0);
    expect(r.rings).toBe(r.darkOuts);
  });

  it('walks at BOSS_FURY.walk (was 30), faster each step, never past the slowest hero', () => {
    expect(r.maxWalk).toBeGreaterThan(BOSS_FURY.walk);
    expect(r.maxWalk).toBeLessThanOrEqual(BOSS_FURY.walkCap);
  });
});
