import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { World, BOSS_FURY, EBB_FURY, RESTLESS, type SimEvent } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { equippedItems, toTreasures, type HeroProfile } from '../sim/hero';
import { harderOff } from './harderoff';
import { paceOff } from './paceoff';
import { plantOff } from './plantoff';

// Seeded bot fights from before plant to shoot.
plantOff();

paceOff();

harderOff();

/** Epic bosses step 4 (EBB_FURY): Aunt Ebb Cracks and gets furious at 80/60/40/20% of her health. */
function fight(cls: 'emberwright' | 'lumen', seed: number) {
  const hero: HeroProfile = toTreasures(JSON.parse(readFileSync(new URL(`../tools/heroes/matrix/${cls}/hero-t13.json`, import.meta.url), 'utf8')));
  const w = new World({ seed, dungeon: 'wrackline', tier: 13, omens: [], cls, halls: true, gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId });
  let maxWalk = 0, moved = 0, floods = 0;
  let at: { x: number; y: number } | null = null;
  const cracks: number[] = [], furies: string[] = [], casts = new Set<string>();
  while (w.state !== 'ended' && w.time < 900) {
    if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
    w.step(botInput(w));
    for (const ev of w.events as SimEvent[]) {
      if (ev.type === 'castDone' && ev.id === 'kmCrack') { const b = w.enemies[w.bossIndex]; cracks.push(b.hp / b.maxHp); }
      if (ev.type === 'castDone' && ev.id === 'kmFury') furies.push(ev.name);
      if (ev.type === 'castStart' && ev.id === 'aeFlood') floods++;
    }
    const b = w.bossSpawned ? w.enemies[w.bossIndex] : undefined;
    if (b?.alive && b.kind === 'hessa') {
      if (b.castName) casts.add(b.castName);
      maxWalk = Math.max(maxWalk, (w as unknown as { foeWalk(e: unknown): number }).foeWalk(b));
      if (!at) at = { x: b.x, y: b.y };
      moved = Math.max(moved, Math.hypot(b.x - at.x, b.y - at.y));
    }
  }
  return { w, cracks, furies, casts, maxWalk, moved, floods };
}

describe('EBB_FURY on Aunt Ebb', () => {
  // Lumen: the longest of the five fights on the grid, so every move gets a turn. Her Restless Flood Tide is off here
  // (it shortens this fight enough that the Flood step may not get a turn); tests/ebb-restless.test.ts covers it.
  // Seed 4 (was 2 until the Flood waited for gold rings, panel follow-up 1c: seed 2 now ends between Flood halves).
  // Clarity pass 5 moved it to 5; with FOE_PACE (#1159) on main too, seed 4 again (5-7 end with one Flood).
  // Batch 4 step 3 (her version from phase 1, Wrackline twin quays): seed 5 (4 now ends with no Crosstide).
  const move = RESTLESS.moves.hessa;
  delete RESTLESS.moves.hessa;
  const r = fight('lumen', 5);
  RESTLESS.moves.hessa = move;
  it('four Cracks, each at or just under its step, and her four Fury names', () => {
    expect(r.w.summary().victory).toBe(true);
    expect(r.furies).toEqual(EBB_FURY.names);
    expect(r.cracks.length).toBe(4);
    r.cracks.forEach((f, k) => { expect(f).toBeLessThanOrEqual(BOSS_FURY.at[k]); expect(f).toBeGreaterThan(BOSS_FURY.at[k] - 0.15); });
  });

  it('casts Tide Lane, Crosstide and the Flood (each Flood in two halves)', () => {
    for (const n of ['Tide Lane', 'Crosstide', 'Flood']) expect(r.casts.has(n)).toBe(true);
    expect(r.floods).toBeGreaterThanOrEqual(2);
    expect(r.floods % 2).toBe(0);
  });

  it('still holds the drain: she never walks', () => {
    expect(r.moved).toBeLessThan(1);
  });
});
