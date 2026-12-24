// Batch 13 step 4: the nightly tier sweep's fail band (tools/matrix.ts sweepMisses), on made-up cells.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import { CLASSES, Cell, PLACES, SWEEP_BAND, firstTopCells, sweepCells, sweepMisses, sweepReport } from '../tools/matrix';

const cell = (cls: Cell['cls'], tier: number, wins: number, boss: number | null): Cell => ({
  place: 'foundry', tier, cls, seeds: 2, wins,
  median: { trash: 20, named: 35, boss }, n: { trash: 4, named: 2, boss: wins }, delve: 400,
});

describe('nightly tier sweep', () => {
  it('fails only a boss outside 50-100 s', () => {
    expect(SWEEP_BAND).toEqual([50, 100]);
    const { fails, notes } = sweepMisses([cell('emberwright', 5, 2, 75), cell('lumen', 5, 2, 95), cell('bulwark', 5, 2, 55), cell('duskblade', 5, 2, 100), cell('slagbinder', 5, 2, 50)]);
    expect(fails).toEqual([]);
    expect(notes).toEqual(['foundry t5 lumen: boss 95 s (budget 60-90 s)', 'foundry t5 bulwark: boss 55 s (budget 60-90 s)', 'foundry t5 duskblade: boss 100 s (budget 60-90 s)', 'foundry t5 slagbinder: boss 50 s (budget 60-90 s)']);
  });
  it('fails a boss at 49 s or 101 s', () => {
    const { fails } = sweepMisses([cell('emberwright', 6, 2, 49), cell('lumen', 6, 2, 101), cell('bulwark', 6, 2, 70)]);
    expect(fails).toEqual(['foundry t6 emberwright: boss 49 s (fail band 50-100 s)', 'foundry t6 lumen: boss 101 s (fail band 50-100 s)']);
  });
  it('lists, not fails, no win and a class under the floor, per tier', () => {
    const { fails, notes } = sweepMisses([cell('emberwright', 7, 2, 70), cell('lumen', 7, 0, null), cell('emberwright', 8, 1, 70), cell('lumen', 8, 1, 70)]);
    expect(fails).toEqual([]);
    expect(notes).toEqual(['foundry t7 lumen: no win (0/2)', 'foundry t7 lumen: wins 0/2, 0% of the best class (floor 60%)']);
  });
  it('reports the table and both lists', () => {
    const r = sweepReport([cell('emberwright', 6, 2, 120)], '1-2');
    expect(r).toMatch(/seeds 1-2/);
    expect(r).toMatch(/\| foundry \| 6 \| \*\*120\*\* ▲ \(2\/2\)/);
    expect(r).toMatch(/fail band: 1\n\n- foundry t6 emberwright: boss 120 s/);
  });
  // Batch 17 steps 12b and 12d: hero-t13 is level 13-19; a hero climbing in hour two is level 7-10 at tiers 11-14.
  it('plays tiers 11-14 of the solo places, and the Wrackline gate row, with a hero a player has there', () => {
    for (const p of ['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline'] as const) {
      const cells = sweepCells([10, 11, 12, 13, 14, 15], [p]);
      expect(cells.map((c) => c.hero)).toEqual(['hero-t10', 'climb-t11', 'climb-t12', 'climb-t13', 'climb-t14', 'hero-t13']);
    }
    expect(PLACES.find((p) => p.place === 'wrackline')!.hero).toBe('climb-t13');
    for (const cls of CLASSES) for (const t of [11, 12, 13, 14]) {
      const f = `tools/heroes/matrix/${cls}/climb-t${t}.json`;
      expect(existsSync(f)).toBe(true);
      const h = JSON.parse(readFileSync(f, 'utf8'));
      expect(h.maxTier).toBe(t);
      expect(h.level).toBeLessThanOrEqual(10);
    }
  });
  // 24 Dec 2026: the raid doors open at levels 15-18; hero-t13 (gear 22-28) is nobody who can walk in.
  it('plays every raid tier with a hero of the door\'s own level, for every class', () => {
    for (const [p, l] of [['crucible', 15], ['hoard', 16], ['smeltery', 17], ['flue', 18]] as const) {
      expect(new Set(sweepCells(undefined, [p]).map((c) => c.hero))).toEqual(new Set([`hero-l${l}`]));
      for (const cls of CLASSES) expect(JSON.parse(readFileSync(`tools/heroes/matrix/${cls}/hero-l${l}.json`, 'utf8')).level).toBe(l);
    }
  });
  // Batch 17 step 12f: FIRST=1 plays a first visit to tier 15 with a hero who has just opened it.
  it('plays a first visit to tier 15 with climb-t15', () => {
    expect(firstTopCells().map((c) => [c.place, c.tier, c.hero])).toEqual(['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline'].map((p) => [p, 15, 'climb-t15']));
    for (const cls of CLASSES) {
      const h = JSON.parse(readFileSync(`tools/heroes/matrix/${cls}/climb-t15.json`, 'utf8'));
      expect(h.maxTier).toBe(15);
      expect(h.level).toBeLessThanOrEqual(12);
    }
  });
});
