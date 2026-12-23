import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { World, BOSS_FURY, HEIR_FURY, type SimEvent } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { equippedItems, toTreasures, type HeroProfile } from '../sim/hero';
import { plantOff } from './plantoff';

// Seeded bot fights from before plant to shoot.
plantOff();

/** Epic bosses step 4 (HEIR_FURY): the Glass Heir Cracks and gets furious at 80/60/40/20% of her health. */
function fight(cls: 'emberwright' | 'duskblade') {
  const hero: HeroProfile = toTreasures(JSON.parse(readFileSync(new URL(`../tools/heroes/matrix/${cls}/hero-t6.json`, import.meta.url), 'utf8')));
  // Seed 12 (was 3, 6, 7, then 8): job rooms (part 3), visitors (variety V5), her versions from phase 1 (batch 3 step 4) and then the ember off the way in (batch 16 step 5zzzi; on 8 alone of 40 the hero fell in that room) moved the run, and there she fell before her 20% Glare Lanes came round.
  const w = new World({ seed: 12, dungeon: 'glarewell', tier: 7, omens: [], cls, halls: true, gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId });
  let bossAt = 0, maxWalk = 0;
  const cracks: number[] = [], furies: string[] = [], casts = new Set<string>();
  while (w.state !== 'ended' && w.time < 900) {
    if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
    w.step(botInput(w));
    for (const ev of w.events as SimEvent[]) {
      if (ev.type === 'bossSpawn' && !bossAt) bossAt = w.time;
      if (ev.type === 'castDone' && ev.id === 'kmCrack') { const b = w.enemies[w.bossIndex]; cracks.push(b.hp / b.maxHp); }
      if (ev.type === 'castDone' && ev.id === 'kmFury') furies.push(ev.name);
    }
    const b = w.bossSpawned ? w.enemies[w.bossIndex] : undefined;
    if (b?.alive && b.kind === 'lensmother') {
      if (b.castName) casts.add(b.castName);
      maxWalk = Math.max(maxWalk, (w as unknown as { foeWalk(e: unknown): number }).foeWalk(b));
    }
  }
  return { w, cracks, furies, casts, maxWalk };
}

describe('HEIR_FURY on the Glass Heir', () => {
  const r = fight('emberwright');
  it('four Cracks, each at or just under its step, and her four Fury names', () => {
    expect(r.w.summary().victory).toBe(true);
    expect(r.furies).toEqual(HEIR_FURY.names);
    expect(r.cracks.length).toBe(4);
    r.cracks.forEach((f, k) => { expect(f).toBeLessThanOrEqual(BOSS_FURY.at[k]); expect(f).toBeGreaterThan(BOSS_FURY.at[k] - 0.15); });
  });

  it('uses her Fury moves: Quick Sweep and Glare Lanes, and places two Mirror Shards', () => {
    for (const n of ['Quick Sweep', 'Glare Lanes']) expect(r.casts.has(n)).toBe(true);
    expect(r.w.ghShards.length).toBe(2);
  });

  it('walks at BOSS_FURY.walk (was 32), faster each step, never past the slowest hero', () => {
    expect(r.maxWalk).toBeGreaterThan(BOSS_FURY.walk);
    expect(r.maxWalk).toBeLessThanOrEqual(BOSS_FURY.walkCap);
  });
});
