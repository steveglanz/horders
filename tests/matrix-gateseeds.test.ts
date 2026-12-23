import { describe, expect, it } from 'vitest';
import { Cell, gate, worseWins } from '../tools/matrix';

const row = (wins: number, seeds: number): Cell => ({ place: 'smeltery', tier: 12, cls: 'lumen', seeds, wins, median: { trash: 15, named: 35, boss: 70 }, n: { trash: 9, named: 9, boss: wins }, delve: 130 });

describe('a bot-party row on more seeds (batch 16 step 5zzzzq)', () => {
  it('6 seeds may lose 2 wins, 24 seeds 4', () => { expect([worseWins(6), worseWins(24)]).toEqual([2, 4]); });
  it('fails a drop of 5 of 24, passes 4', () => {
    expect(gate([row(9, 24)], [row(13, 24)])).toEqual([]);
    expect(gate([row(8, 24)], [row(13, 24)]).join()).toMatch(/wins: 8\/24, down more than 4/);
  });
});
