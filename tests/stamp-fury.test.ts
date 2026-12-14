import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { World, BOSS_FURY, STAMP_FURY, type SimEvent } from '../sim/world';
import { botChoose, reactBot } from '../sim/bot';
import { equippedItems, toTreasures, type HeroProfile } from '../sim/hero';
import { plantOff } from './plantoff';

// Seeded bot fights from before plant to shoot.
plantOff();

/** Epic bosses step 5 (STAMP_FURY): Cousin Stamp Cracks and gets furious at 80/60/40/20% of his health. */
type Cls = 'bulwark' | 'lumen' | 'emberwright' | 'duskblade';
const load = (cls: Cls): HeroProfile => toTreasures(JSON.parse(readFileSync(new URL(`../tools/heroes/matrix/${cls}/hero-t10.json`, import.meta.url), 'utf8')));
// A group fight, as the bot matrix plays it (tools/matrix.ts playRun): the main hero and three bots at average skill.
function fight(cls: Cls, seed: number) {
  const hero = load(cls);
  const party = (['bulwark', 'lumen', 'emberwright', 'duskblade'] as Cls[]).filter((c) => c !== cls).slice(0, 3)
    .map((c, k) => ({ cls: c, name: `${c}${k + 1}`, gear: equippedItems(load(c)), passives: load(c).passives }));
  const w = new World({ seed, dungeon: 'pressworks', tier: 10, omens: [], cls, halls: true, gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId, party });
  const drive = w.heroes.map((_, i) => reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed * 16 + i }));
  let maxWalk = 0;
  const cracks: number[] = [], furies: string[] = [], starts = new Set<string>();
  let crossMarks = 0, throughMarks = 0;
  while (w.state !== 'ended' && w.time < 900) {
    if (w.state === 'draft') {
      const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0));
      w.use(h); const pick = botChoose(w); w.use(0);
      w.choose(pick, h);
      continue;
    }
    const inputs = w.heroes.map((_, i) => { w.use(i); const inp = drive[i](w); w.use(0); return inp; });
    const before = new Set(w.telegraphs.filter((t) => t.alive));
    w.step(inputs);
    for (const ev of w.events as SimEvent[]) {
      if (ev.type === 'castDone' && ev.id === 'kmCrack') { const b = w.enemies[w.bossIndex]; cracks.push(b.hp / b.maxHp); }
      if (ev.type === 'castDone' && ev.id === 'kmFury') furies.push(ev.name);
      if (ev.type === 'castStart') starts.add(ev.id);
    }
    for (const t of w.telegraphs) {
      if (!t.alive || before.has(t) || t.t > 0.05) continue;
      if (t.r === STAMP_FURY.crossR) crossMarks++;
      if (t.r === STAMP_FURY.throughR && t.dur === 2) throughMarks++;
    }
    const b = w.bossSpawned ? w.enemies[w.bossIndex] : undefined;
    if (b?.alive && b.kind === 'oskel') maxWalk = Math.max(maxWalk, (w as unknown as { foeWalk(e: unknown): number }).foeWalk(b));
  }
  return { w, cracks, furies, starts, maxWalk, crossMarks, throughMarks };
}

describe('STAMP_FURY on Cousin Stamp', () => {
  const r = fight('bulwark', 4);
  it('four Cracks, each at or just under its step, and his four Fury names', () => {
    expect(r.w.summary().victory).toBe(true);
    expect(r.furies).toEqual(STAMP_FURY.names);
    expect(r.cracks.length).toBe(4);
    r.cracks.forEach((f, k) => { expect(f).toBeLessThanOrEqual(BOSS_FURY.at[k]); expect(f).toBeGreaterThan(BOSS_FURY.at[k] - 0.15); });
  });

  it('rings out an Afterstroke, crosses his Rivets, stamps through the tank and drops a Platen', () => {
    expect(r.starts.has('csAfter')).toBe(true);
    expect(r.crossMarks).toBeGreaterThanOrEqual(4);
    expect(r.throughMarks).toBeGreaterThanOrEqual(1);
    expect(r.starts.has('csPlaten')).toBe(true);
  });

  it('walks at the Fury pace, never past the cap', () => {
    expect(r.maxWalk).toBeGreaterThanOrEqual(BOSS_FURY.walk);
    expect(r.maxWalk).toBeLessThanOrEqual(BOSS_FURY.walkCap);
  });
});
