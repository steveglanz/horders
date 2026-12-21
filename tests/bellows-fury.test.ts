import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { World, BOSS_FURY, BELLOWS_FURY, type SimEvent } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { equippedItems, toTreasures, type HeroProfile } from '../sim/hero';

/** Epic bosses step 4 (BELLOWS_FURY): the Dowager Bellows Cracks and gets furious at 80/60/40/20% of her health. */
// Seed 3 -> 4 (batch F step F1, 21 Dec 2026: the Foundry's two-fight map rolls every seed's fight anew; seed 3's
// shorter fight skipped Inhale; seeds 4-7 show every move).
function fight(cls: 'emberwright' | 'duskblade', seed = 4) {
  const hero: HeroProfile = toTreasures(JSON.parse(readFileSync(new URL(`../tools/heroes/matrix/${cls}/hero-t4.json`, import.meta.url), 'utf8')));
  const w = new World({ seed, dungeon: 'foundry', tier: 4, omens: [], cls, halls: true, gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId });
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
    if (b?.alive && b.kind === 'maelra') {
      if (b.castName) casts.add(b.castName);
      maxWalk = Math.max(maxWalk, (w as unknown as { foeWalk(e: unknown): number }).foeWalk(b));
    }
  }
  return { w, cracks, furies, casts, maxWalk };
}

describe('BELLOWS_FURY on the Dowager Bellows', () => {
  const r = fight('emberwright');
  it('four Cracks, each at or just under its step, and her four Fury names', () => {
    expect(r.w.summary().victory).toBe(true);
    expect(r.furies).toEqual(BELLOWS_FURY.names);
    expect(r.cracks.length).toBe(4);
    r.cracks.forEach((f, k) => { expect(f).toBeLessThanOrEqual(BOSS_FURY.at[k]); expect(f).toBeGreaterThan(BOSS_FURY.at[k] - 0.15); });
  });

  it('uses her Fury moves: Gust, Twin Gust and Inhale', () => {
    for (const n of ['Gust', 'Twin Gust', 'Inhale']) expect(r.casts.has(n)).toBe(true);
  });

  it('walks at BOSS_FURY.walk (was 36), faster each step, never past the slowest hero', () => {
    expect(r.maxWalk).toBeGreaterThan(BOSS_FURY.walk);
    expect(r.maxWalk).toBeLessThanOrEqual(BOSS_FURY.walkCap);
  });
});
