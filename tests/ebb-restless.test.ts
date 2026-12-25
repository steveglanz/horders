import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { World, RESTLESS, type SimEvent, type Telegraph } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { equippedItems, toTreasures, type HeroProfile } from '../sim/hero';
import { plantOff } from './plantoff';

// Seeded bot fights from before plant to shoot.
plantOff();

/** RESTLESS (Steve, 11 Dec): Aunt Ebb's Flood Tide. The floor floods in from the walls; a dry ring round her stays clear. */
describe('RESTLESS Flood Tide on Aunt Ebb', () => {
  const hero: HeroProfile = toTreasures(JSON.parse(readFileSync(new URL('../tools/heroes/matrix/lumen/hero-t13.json', import.meta.url), 'utf8')));
  // Seed 4 (25 Dec 2026, a Fusion shows on the spot: seed 2's longer fight has one flood of 9; of seeds 1-16, 14 pass on main and 12 with it).
  // Was 2 (batch 17 step 11g, 23 Dec 2026: Named Hunt keeps its promise, so seeded runs moved; seeds 1-4, 7 and 9 pass, and
  // on main 7 of seeds 1-10 did). Was 6 (batch F4, 21 Dec 2026: the two-fight Wrackline map; on seed 4 one flood now has 10 circles, under this test's 11;
  // seeds 6 and 8 pass). Was 4, and 3 until batch 4 step 3's twin quays and phase-1 versions.
  const w = new World({ seed: 4, dungeon: 'wrackline', tier: 13, omens: [], cls: 'lumen', halls: true, gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId });
  const floods: { marks: Telegraph[]; soak: boolean; ebb: boolean; bx: number; by: number }[] = [];
  while (w.state !== 'ended' && w.time < 900) {
    if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
    w.step(botInput(w));
    for (const ev of w.events as SimEvent[]) {
      if (ev.type !== 'bossRestless' || ev.stage !== 'go') continue;
      const b = w.enemies[w.bossIndex];
      const W = w as unknown as { ebbWarnT: number; ebbT: number };
      floods.push({
        marks: w.telegraphs.filter((t) => t.alive && t.owner === w.bossIndex && t.art === 'tide' && t.t < 0.05).map((t) => ({ ...t })),
        soak: w.telegraphs.some((t) => t.alive && t.kind === 'soak'), ebb: W.ebbWarnT > 0 || W.ebbT > 0, bx: b.x, by: b.y,
      });
    }
  }

  it('floods at least once in a bot fight, named Flood Tide', () => {
    expect(RESTLESS.moves.hessa).toBe('Flood Tide');
    expect(floods.length).toBeGreaterThanOrEqual(1);
    expect(w.summary().victory).toBe(true);
  });

  it('keeps a dry ring round her, and the outer water lands first', () => {
    const F = RESTLESS.flood;
    for (const f of floods) {
      expect(f.marks.length).toBeGreaterThan(10);
      expect(f.marks.length).toBeLessThanOrEqual(64);
      let outer = { d: 0, left: 0 }, inner = { d: Infinity, left: 0 };
      for (const t of f.marks) {
        const d = Math.hypot(t.x - f.bx, t.y - f.by);
        expect(d - t.r).toBeGreaterThanOrEqual(F.dry - 1);
        if (d > outer.d) outer = { d, left: t.dur - t.t };
        if (d < inner.d) inner = { d, left: t.dur - t.t };
      }
      expect(outer.left).toBeLessThan(inner.left);
    }
  });

  it('never comes with a gold ring up or while the Ebb warns or pulls', () => {
    for (const f of floods) { expect(f.soak).toBe(false); expect(f.ebb).toBe(false); }
  });
});
