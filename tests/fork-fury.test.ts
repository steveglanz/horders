import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { World, BOSS_FURY, ENTRY_BOSS, FORK_FURY, YSMERETV2, type SimEvent } from '../sim/world';
import { botChoose, reactBot } from '../sim/bot';
import { equippedItems, toTreasures, type HeroProfile } from '../sim/hero';
import { plantOff } from './plantoff';

// Seeded bot fights from before plant to shoot.
plantOff();
// Her Fury steps, not her pacing: batch 6 step 1's tier-7 row (longer fight, softer hits) makes this hero-t6 party
// lose most seeds (it was tuned on hero-t10 heroes, the level the Ashvents door opens at), so the fight here keeps the
// pre-batch-6 tier-7 shape.
delete ENTRY_BOSS.ashvents?.[7];

/** Epic bosses step 5 (FORK_FURY): Cousin Fork Cracks and gets furious at 80/60/40/20% of her whole health (both flames). */
type Cls = 'bulwark' | 'lumen' | 'emberwright' | 'duskblade';
const load = (cls: Cls): HeroProfile => toTreasures(JSON.parse(readFileSync(new URL(`../tools/heroes/matrix/${cls}/hero-t6.json`, import.meta.url), 'utf8')));
// A group fight, as the bot matrix plays it (tools/matrix.ts playRun): the main hero and three bots at average skill.
function fight(cls: Cls, seed: number) {
  const hero = load(cls);
  const party = (['bulwark', 'lumen', 'emberwright', 'duskblade'] as Cls[]).filter((c) => c !== cls).slice(0, 3)
    .map((c, k) => ({ cls: c, name: `${c}${k + 1}`, gear: equippedItems(load(c)), passives: load(c).passives }));
  const w = new World({ seed, dungeon: 'ashvents', tier: 7, omens: [], cls, halls: true, gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId, party });
  const drive = w.heroes.map((_, i) => reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed * 16 + i }));
  const cracks: number[] = [], furies: string[] = [], names = new Set<string>();
  let maxWalk = 0;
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
      if (ev.type === 'castDone' && ev.id === 'kmCrack') { const b = w.enemies[w.bossIndex]; cracks.push((w.ysStage === 2 ? YSMERETV2.split : 1) * b.hp / b.maxHp); }
      if (ev.type === 'castDone' && ev.id === 'kmFury') furies.push(ev.name);
      if (ev.type === 'castStart') names.add(ev.name);
    }
    const b = w.bossSpawned ? w.enemies[w.bossIndex] : undefined;
    if (b?.alive && b.kind === 'ysmeret' && w.ysStage === 1) maxWalk = Math.max(maxWalk, (w as unknown as { foeWalk(e: unknown): number }).foeWalk(b));
  }
  return { w, cracks, furies, names, maxWalk };
}

describe('FORK_FURY on Cousin Fork', () => {
  // Seed 3 (batch 16 step 5zzzk, 23 Dec 2026: two Sparks from one screen, so seeded runs moved; this party wins 13 of seeds
  // 1-20 before and after). Was 2 (batch 17 step 11g, 23 Dec 2026: Named Hunt keeps its promise, so seeded runs moved; this party wins 5 of seeds
  // 1-10 before and after). Was 6 (was 4, before that 3): step 5zw's nearer start and batch F step F7's two-fight map each moved every seeded
  // run; seed 4's party now loses before her last Fury (seeds 5, 7, 8 too: this hero-t6 party is under the door's level).
  const r = fight('bulwark', 3);
  it('four Cracks over her whole health (both flames), and her four Fury names', () => {
    expect(r.w.summary().victory).toBe(true);
    expect(r.furies).toEqual(FORK_FURY.names);
    expect(r.cracks.length).toBe(4);
    r.cracks.forEach((f, k) => { expect(f).toBeLessThanOrEqual(BOSS_FURY.at[k] + 0.01); expect(f).toBeGreaterThan(BOSS_FURY.at[k] - 0.15); });
  });

  it('throws Fork Fire and Third Tine, bridges her flames and lashes their guards', () => {
    for (const n of FORK_FURY.names) expect(r.names.has(n), n).toBe(true);
  });

  it('walks at the Fury pace before she splits, never past the cap', () => {
    expect(r.maxWalk).toBeGreaterThanOrEqual(BOSS_FURY.walk);
    expect(r.maxWalk).toBeLessThanOrEqual(BOSS_FURY.walkCap);
  });
});
