// The fight-budget and 60%-floor gate's rules (tools/matrix.ts, docs/design/fight-budgets.md), on made-up cells.
import { describe, expect, it } from 'vitest';
import { Cell, gate, mergeBaseline } from '../tools/matrix';

const cell = (cls: Cell['cls'], wins: number, boss: number | null, trash = 20): Cell => ({
  place: 'kiln', tier: 1, cls, seeds: 10, wins,
  median: { trash, named: 35, boss }, n: { trash: 4, named: 2, boss: wins }, delve: 400,
});

describe('fight-budget gate', () => {
  const base = [cell('emberwright', 10, 80), cell('lumen', 8, 120), cell('bulwark', 4, 70)];
  it('passes the baseline against itself', () => expect(gate(base, base)).toEqual([]));
  it('fails a cell pushed over a ceiling it was inside', () => {
    const f = gate([cell('emberwright', 10, 95), base[1], base[2]], base);
    expect(f).toHaveLength(1);
    expect(f[0]).toMatch(/emberwright boss: median 95 s is over the 90 s/);
  });
  it('lets a cell already over budget move by up to 10%, not more', () => {
    expect(gate([base[0], cell('lumen', 8, 132), base[2]], base)).toEqual([]);
    expect(gate([base[0], cell('lumen', 8, 133), base[2]], base)[0]).toMatch(/lumen boss: .* more than 10% slower/);
  });
  it('fails a class dropping under the 60% floor', () => {
    expect(gate([base[0], cell('lumen', 5, 120), base[2]], base)[0]).toMatch(/lumen floor: wins 5\/10 are 50%/);
  });
  it('lets a class already under the floor slip by 0.1 at most', () => {
    expect(gate([base[0], base[1], cell('bulwark', 3, 70)], base)).toEqual([]);
    expect(gate([base[0], base[1], cell('bulwark', 2, 70)], base)[0]).toMatch(/bulwark floor: already under, fell from 40% to 20%/);
  });
  it('reads the floor against the best class now: a better best class can sink the others', () => {
    const b = [cell('emberwright', 6, 80), cell('lumen', 4, 80)];
    expect(gate([cell('emberwright', 10, 80), cell('lumen', 4, 80)], b)[0]).toMatch(/lumen floor/);
  });
  it('fails a boss inside its budget that gets more than 20% (and 5 s) slower', () => {
    const b = [cell('emberwright', 10, 40), cell('lumen', 10, 20)];
    expect(gate([cell('emberwright', 10, 48), cell('lumen', 10, 25)], b)).toEqual([]);
    const f = gate([cell('emberwright', 10, 49), cell('lumen', 10, 26)], b);
    expect(f).toHaveLength(2);
    expect(f[0]).toMatch(/emberwright boss: median 49 s is more than 20% slower than the baseline's 40 s/);
  });
  it('fails a boss pushed under the 60 s floor, and lets one already under get at most 10% shorter', () => {
    const b = [cell('emberwright', 10, 65), cell('lumen', 10, 50)];
    expect(gate([cell('emberwright', 10, 60), cell('lumen', 10, 46)], b)).toEqual([]);
    const f = gate([cell('emberwright', 10, 59), cell('lumen', 10, 45)], b);
    expect(f).toHaveLength(2);
    expect(f[0]).toMatch(/emberwright boss: median 59 s is under the 60 s budget floor \(was 65 s\)/);
    expect(f[1]).toMatch(/lumen boss: median 45 s, already under the 60 s floor at 50 s, is more than 10% shorter/);
    // Trash and named keep their ceilings only.
    expect(gate([cell('emberwright', 10, 65, 5), b[1]], b)).toEqual([]);
  });
  it('a bot-party place (one cell) has no floor: its wins may fall by 2 at most', () => {
    const one = (wins: number, boss = 70): Cell => ({ ...cell('lumen', wins, boss), place: 'crucible', tier: 12 });
    expect(gate([one(4)], [one(6)])).toEqual([]);
    expect(gate([one(3)], [one(6)])[0]).toMatch(/crucible\/lumen wins: 3\/10, down more than 2 from the baseline's 6\/10/);
    expect(gate([one(6, 95)], [one(6)])[0]).toMatch(/crucible\/lumen boss: median 95 s is over the 90 s/);
  });
  it('an UPDATE of one slice keeps the other cells, in place then class order', () => {
    const k = cell('lumen', 10, 50);
    const f: Cell = { ...cell('emberwright', 10, 70), place: 'foundry', tier: 4 };
    const m = mergeBaseline([f, k], [cell('emberwright', 9, 55)], '1-6');
    expect(m.cells.map((c) => `${c.place}/${c.cls}/${c.median.boss}`)).toEqual(['kiln/emberwright/55', 'kiln/lumen/50', 'foundry/emberwright/70']);
  });
});
