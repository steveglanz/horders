// Batch 13 step 4: the nightly tier sweep's fail band (tools/matrix.ts sweepMisses), on made-up cells.
import { describe, expect, it } from 'vitest';
import { Cell, SWEEP_BAND, sweepMisses, sweepReport } from '../tools/matrix';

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
});
