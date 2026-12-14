import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { World, BOSS_FURY, IRON_FURY, type SimEvent } from '../sim/world';
import { botChoose, reactBot } from '../sim/bot';
import { equippedItems, toTreasures, type HeroProfile } from '../sim/hero';
import { plantOff } from './plantoff';

// Seeded bot fights from before plant to shoot.
plantOff();

/** Epic bosses step 5 (IRON_FURY): the Iron Uncle Cracks and gets furious at 80/60/40/20% of his health. */
type Cls = 'bulwark' | 'lumen' | 'emberwright' | 'duskblade';
const load = (cls: Cls): HeroProfile => toTreasures(JSON.parse(readFileSync(new URL(`../tools/heroes/matrix/${cls}/hero-t4.json`, import.meta.url), 'utf8')));
// A group fight, as the bot matrix plays it (tools/matrix.ts playRun): the main hero and three bots at average skill.
function fight(cls: Cls, seed: number) {
  const hero = load(cls);
  const party = (['bulwark', 'lumen', 'emberwright', 'duskblade'] as Cls[]).filter((c) => c !== cls).slice(0, 3)
    .map((c, k) => ({ cls: c, name: `${c}${k + 1}`, gear: equippedItems(load(c)), passives: load(c).passives }));
  const w = new World({ seed, dungeon: 'hammerdeep', tier: 4, omens: [], cls, halls: true, gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId, party });
  const drive = w.heroes.map((_, i) => reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed * 16 + i }));
  let maxWalk = 0, seconds = 0, jump = 0;
  let last: { x: number; y: number } | null = null;
  const cracks: number[] = [], furies: string[] = [], casts = new Set<string>();
  while (w.state !== 'ended' && w.time < 900) {
    if (w.state === 'draft') {
      const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0));
      w.use(h); const pick = botChoose(w); w.use(0);
      w.choose(pick, h);
      continue;
    }
    const inputs = w.heroes.map((_, i) => { w.use(i); const inp = drive[i](w); w.use(0); return inp; });
    w.step(inputs);
    for (const ev of w.events as SimEvent[]) {
      if (ev.type === 'castDone' && ev.id === 'kmCrack') { const b = w.enemies[w.bossIndex]; cracks.push(b.hp / b.maxHp); }
      if (ev.type === 'castDone' && ev.id === 'kmFury') furies.push(ev.name);
      if (ev.type === 'castStart' && ev.id === 'iuSecond') seconds++;
    }
    const b = w.bossSpawned ? w.enemies[w.bossIndex] : undefined;
    if (b?.alive && b.kind === 'ondrel') {
      if (b.castName) casts.add(b.castName);
      maxWalk = Math.max(maxWalk, (w as unknown as { foeWalk(e: unknown): number }).foeWalk(b));
      if (last) jump = Math.max(jump, Math.hypot(b.x - last.x, b.y - last.y));
      last = { x: b.x, y: b.y };
    }
  }
  return { w, cracks, furies, casts, maxWalk, seconds, jump };
}

describe('IRON_FURY on the Iron Uncle', () => {
  // Seed 3: a full-length fight (seed 2's 35-39 s fight had 0-1 Anvilfall after his first step, so it hung on one roll).
  const r = fight('bulwark', 3);
  it('four Cracks, each at or just under its step, and his four Fury names', () => {
    expect(r.w.summary().victory).toBe(true);
    expect(r.furies).toEqual(IRON_FURY.names);
    expect(r.cracks.length).toBe(4);
    r.cracks.forEach((f, k) => { expect(f).toBeLessThanOrEqual(BOSS_FURY.at[k]); expect(f).toBeGreaterThan(BOSS_FURY.at[k] - 0.15); });
  });

  it('brings Anvilfall down a second time and charges along a Hammer Run', () => {
    expect(r.seconds).toBeGreaterThanOrEqual(1);
    expect(r.casts.has('Hammer Run')).toBe(true);
    // The Run lands him in one go, well past a walk step.
    expect(r.jump).toBeGreaterThan(40);
  });

  it('walks at the Fury pace, never past the slowest hero', () => {
    expect(r.maxWalk).toBeGreaterThanOrEqual(BOSS_FURY.walk);
    expect(r.maxWalk).toBeLessThanOrEqual(BOSS_FURY.walkCap);
  });
});
