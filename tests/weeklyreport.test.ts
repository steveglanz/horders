import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cp7Numbers, parseRows } from '../tools/cp7numbers';
import { flatRows, median, weekOf, weeklyReport, weeklyText } from '../tools/weeklyreport';

// Batch 9 step 6: Checkpoint 7's weekly report on made-up rows (tools/cp7fixture.mjs writes them; its comments say which
// row is which). Answers worked out by hand; tools/weeklysqlcheck.sh checks the SQL twin gives the same rows.
const rows = parseRows(readFileSync(new URL('./fixtures/cp7-events.json', import.meta.url), 'utf8'));
const NOW = '2026-12-20T00:00:00.000Z';
const BACK = '2026-12-18T11:00:00.000Z';

describe('weekly report on the fixture', () => {
  const w = weeklyReport(rows, NOW);

  it('reads the 7 days up to the report time', () => {
    expect(w.since).toBe('2026-12-13T00:00:00.000Z');
  });

  it('section 1 is the five gate numbers, the same as cp7numbers', () => {
    expect(w.gates).toEqual(cp7Numbers(rows, NOW));
    expect([w.gates.tutorial, w.gates.freeEnd, w.gates.day1, w.gates.day7, w.gates.crashFree].map((m) => [m.hit, m.of])).toEqual([[9, 10], [4, 10], [5, 8], [2, 4], [18, 22]]);
  });

  it('section 2: top 5 causes of death per place, ties by name; no cause, no run_start or outside the week left out', () => {
    // Foundry: Dowager Bellows (r5, r5b), Ballast x2, Kettle, Crawler, Glass Warden, Platter, Twin Jugs = 9; the top 5 cut
    // Platter and Twin Jugs. r7c (left, no cause), r8x (no run_start, Crock) and r1b (10 Dec, Urn Warden) are not here.
    expect(w.deaths).toEqual([
      { place: 'foundry', losses: 9, top: [{ cause: 'Ballast', n: 2 }, { cause: 'Dowager Bellows', n: 2 }, { cause: 'Crawler', n: 1 }, { cause: 'Glass Warden', n: 1 }, { cause: 'Kettle', n: 1 }] },
      { place: 'kiln', losses: 1, top: [{ cause: 'Kiln Mother', n: 1 }] },
      { place: 'wrackline', losses: 1, top: [{ cause: 'Bilge Pot', n: 1 }] },
    ]);
  });

  it('section 3: dead Sparks are offered this week and never picked, most offered first', () => {
    // extraOrb offered 4 times, heatSink once; emberRain (picked 10 Dec) is outside the week.
    expect(w.deadSparks).toEqual([{ id: 'extraOrb', offered: 4 }, { id: 'heatSink', offered: 1 }]);
  });

  it('section 4: fight medians of won fights by place, class and kind; lost fights only in `of`', () => {
    expect(w.fights).toEqual([
      { place: 'foundry', cls: 'bulwark', kind: 'boss', won: 0, of: 1, median: null },
      { place: 'foundry', cls: 'bulwark', kind: 'named', won: 1, of: 1, median: 40 },
      { place: 'foundry', cls: 'bulwark', kind: 'trash', won: 2, of: 3, median: 23.5 },
      { place: 'foundry', cls: 'emberwright', kind: 'boss', won: 0, of: 1, median: null },
      { place: 'foundry', cls: 'emberwright', kind: 'trash', won: 2, of: 2, median: 25 },
      { place: 'kiln', cls: 'emberwright', kind: 'boss', won: 1, of: 1, median: 61 },
      { place: 'kiln', cls: 'emberwright', kind: 'trash', won: 2, of: 2, median: 15.15 },
      { place: 'wrackline', cls: 'duskblade', kind: 'trash', won: 1, of: 2, median: 33.3 },
      { place: 'wrackline', cls: 'emberwright', kind: 'boss', won: 2, of: 2, median: 75 },
      { place: 'wrackline', cls: 'emberwright', kind: 'trash', won: 3, of: 3, median: 24 },
    ]);
  });

  it('section 5: D1 and D7 by first-open week; the weeks add up to the gate numbers', () => {
    // Week of 7 Dec: u1-u4 (D1 u1, u2, u3; D7 u1, u2). Week of 14 Dec: u5-u10 (D1 due u5-u8, back u5, u7; none 8 days old).
    expect(w.cohorts.map((c) => [c.week, c.players, c.day1.hit, c.day1.of, c.day7.hit, c.day7.of, c.day7.pct])).toEqual([
      ['2026-12-07', 4, 3, 4, 2, 4, 50],
      ['2026-12-14', 6, 2, 4, 0, 0, null],
    ]);
    expect(w.cohorts.reduce((a, c) => a + c.day1.hit, 0)).toBe(w.gates.day1.hit);
    expect(w.cohorts.reduce((a, c) => a + c.day7.of, 0)).toBe(w.gates.day7.of);
  });

  it('section 6: crash-free sessions by build, this week only', () => {
    // Every b1 session ended before 13 Dec; b2's 12 lost 3 (u5 rejection, u6 late gone, u8 lost WebGL).
    expect(w.builds).toEqual([{ build: 'b2', sessions: 12, crashFree: 9, pct: 75 }]);
  });

  it('looks back from an earlier report time (the SQL check runs this time too)', () => {
    const b = weeklyReport(rows, BACK);
    expect(b.since).toBe('2026-12-11T11:00:00.000Z');
    expect(b.deaths.map((d) => d.place)).toEqual(['foundry']); // u9 and u10 (19 Dec) are after it
    expect(b.deadSparks).toEqual([{ id: 'extraOrb', offered: 3 }, { id: 'searingBurn', offered: 1 }]); // u9 picked searingBurn on the 19th
    expect(b.fights.find((f) => f.place === 'wrackline' && f.kind === 'trash')).toMatchObject({ won: 2, median: 21 });
    expect(b.cohorts.map((c) => [c.week, c.players, c.day7.hit, c.day7.of])).toEqual([['2026-12-07', 4, 1, 3], ['2026-12-14', 4, 0, 0]]);
    expect(b.builds).toEqual([{ build: 'b1', sessions: 5, crashFree: 4, pct: 80 }, { build: 'b2', sessions: 8, crashFree: 6, pct: 75 }]);
  });

  it('reads JSON lines with data as a JSON string (a CSV export)', () => {
    const lines = rows.map((r) => JSON.stringify({ ...r, data: JSON.stringify(r.data) })).join('\n');
    expect(weeklyReport(parseRows(lines), NOW)).toEqual(w);
  });

  it("Checkpoint 8's buy rate: finishers among new players with a broken purchase (refund kept, restore and non-finisher not)", () => {
    // u1 (pending then broken), u7 (broken then refunded), u9 (broken on the 19th); u6 only restored; u10 bought but
    // never finished the opening.
    expect(w.buy).toEqual({ name: 'Tutorial finishers who buy', hit: 3, of: 9, pct: 33.33, target: 5 });
    // On the 18th at 11:00, u9 and u10 aren't players yet: u1 and u7 of 8.
    expect(weeklyReport(rows, '2026-12-18T11:00:00Z').buy).toMatchObject({ hit: 2, of: 8, pct: 25 });
    expect(weeklyText(w)).toMatch(/Tutorial finishers who buy +33\.33% {2}3 \/ 9 {2}PASS \(target 5%\)/);
  });

  it('section 8 (batch 17 step 8): won chests by kind, Keys apart; r1 (before the week) and r8 (no run_start) left out', () => {
    expect(w.chests).toEqual([
      { mode: 'keys', kind: 'gilded', better: 1, of: 2, pct: 50 }, // k5a yes, k7 no
      { mode: 'keys', kind: 'iron', better: 0, of: 1, pct: 0 }, // k9
      { mode: 'other', kind: 'wooden', better: 1, of: 2, pct: 50 }, // r7 yes, r9 no
    ]);
    // u5 went from rank 2 to 3 in the week and counts once, at 3.
    expect(w.craft.map((c) => [c.rank, c.players, c.of])).toEqual([[0, 1, 3], [1, 1, 3], [3, 1, 3]]);
    expect(w.refires).toEqual({ delves: 2, of: 5, total: 4 });
    expect(weeklyText(w)).toContain('Refires: 4 bought, before 2 of 5 delves');
  });

  it('section 9: Key runs by place, own or lower, with the median level of won and lost runs', () => {
    expect(w.keys).toEqual([
      { place: 'coldmarrow', pick: 'own', won: 1, of: 2, level: 13 },
      { place: 'kiln', pick: 'lower', won: 1, of: 2, level: 7.5 },
      { place: 'wrackline', pick: 'own', won: 1, of: 1, level: 10 },
    ]);
  });

  it('prints one page with every section, and the flat rows the SQL gives', () => {
    const text = weeklyText(w);
    for (const h of ['1. Checkpoint 7 gates', '2. Top 5 causes', '3. Dead Sparks', '4. Fight medians', '5. Day-1 and day-7', '6. Crash-free sessions by build', '8. The loot chase', '9. Key runs by place']) expect(text).toContain(h);
    expect(text).toContain('foundry (9 deaths): Ballast 2, Dowager Bellows 2, Crawler 1, Glass Warden 1, Kettle 1');
    expect(text).toMatch(/Crash-free sessions .* 81\.82%.*FAIL/);
    expect(text.split('\n').length).toBeLessThan(75);
    const flat = flatRows(w);
    expect(flat).toHaveLength(42);
    expect(flat).toContain('7 buy,Tutorial finishers who buy,,,3,9,33.33');
    expect(flat).toContain('4 fight,kiln,emberwright,trash,2,2,15.15');
    expect(flat).toContain('5 cohort,2026-12-14,D7,,0,0,');
  });
});

describe('weekly report helpers', () => {
  it('median: the middle one, or the mean of the two middle ones, to 2 places', () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([15.2, 15.1])).toBe(15.15);
  });

  it('weekOf: Monday 00:00 UTC on or before the time', () => {
    expect(weekOf(Date.parse('2026-12-14T00:00:00Z'))).toBe('2026-12-14'); // a Monday
    expect(weekOf(Date.parse('2026-12-13T23:59:59Z'))).toBe('2026-12-07'); // the Sunday before
    expect(weekOf(Date.parse('2026-12-19T11:00:00Z'))).toBe('2026-12-14');
  });

  it('an empty week still prints a page', () => {
    const text = weeklyText(weeklyReport(rows, '2026-12-30T00:00:00Z'));
    expect(text).toContain('(no deaths this week)');
    expect(text).toContain('(no sessions this week)');
  });
});
