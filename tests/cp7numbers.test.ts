import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cp7Numbers, parseRows, report } from '../tools/cp7numbers';

// Batch 6 step 8: the Checkpoint 7 numbers on made-up rows (tools/cp7fixture.mjs writes them). Answers worked out by hand.
const rows = parseRows(readFileSync(new URL('./fixtures/cp7-events.json', import.meta.url), 'utf8'));
const NOW = '2026-12-20T00:00:00.000Z';

describe('Checkpoint 7 numbers on the fixture', () => {
  const n = cp7Numbers(rows, NOW);

  it('counts new players by their first: true open (u1-u10; u11 started earlier)', () => {
    expect(n.newPlayers).toBe(10);
  });

  it('tutorial finished: 9 of 10 (u10 left in the opening; u3 finishing twice counts once)', () => {
    expect(n.tutorial).toMatchObject({ hit: 9, of: 10, pct: 90 });
  });

  it('free end: 4 of 10 won a tier 6+ delve in any place (u1 Glarewell t6, u2 Kiln t6, u3 Coldmarrow t7, u9 Wrackline t6)', () => {
    expect(n.freeEnd).toMatchObject({ hit: 4, of: 10, pct: 40 });
  });

  it('free end leaves out u4 (won Kiln t3 only), u5 lost, u6 Quick Delve, u7 tier 5, u8 no run_start, u11 old', () => {
    const counted = (u: number) => cp7Numbers(rows.filter((r) => r.user_id.endsWith(String(u).padStart(12, '0')) || r.event === 'app_open'), NOW).freeEnd.hit;
    expect([1, 2, 3, 9].map(counted)).toEqual([1, 1, 1, 1]);
    expect([4, 5, 6, 7, 8, 11].map(counted)).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('day 1: 5 of the 8 old enough (24 h counts, 47 h counts, 23 h and 49 h do not, a repeat first: true does)', () => {
    expect(n.day1).toMatchObject({ hit: 5, of: 8, pct: 62.5 });
  });

  it('day 7: 2 of the 4 old enough (170 h and 191 h count, exactly 192 h is day 8)', () => {
    expect(n.day7).toMatchObject({ hit: 2, of: 4, pct: 50 });
  });

  it('crash-free: 18 of 22 sessions (error, rejection on a second session_end, late gone, lost WebGL; a stall is not a crash)', () => {
    expect(n.crashFree).toMatchObject({ hit: 18, of: 22, pct: 81.82 });
    expect(n.stallFree).toMatchObject({ hit: 21, of: 22, pct: 95.45 });
    expect(n.builds).toEqual([
      { build: 'b2', sessions: 12, crashed: 3, pct: 75 },
      { build: 'b1', sessions: 10, crashed: 1, pct: 90 },
    ]);
  });

  it('a player too new for day 7 is not counted against it, whatever the report time', () => {
    // Day 7 counts once a player is 8 days old: at 11:00 on the 18th that is u1 (10:00), u3 (08:00) and u4 (09:00), not u2 (12:00).
    expect(cp7Numbers(rows, '2026-12-18T11:00:00.000Z').day7).toMatchObject({ hit: 1, of: 3 });
    expect(cp7Numbers(rows, '2026-12-17T11:00:00.000Z').day7).toMatchObject({ hit: 0, of: 0, pct: null });
  });

  it('looks back from an earlier report time, leaving out later rows (tools/cp7sqlcheck.sh gives the same on the SQL)', () => {
    const back = cp7Numbers(rows, '2026-12-18T11:00:00.000Z');
    expect([back.tutorial, back.freeEnd, back.day1, back.day7, back.crashFree].map((m) => [m.hit, m.of])).toEqual([[8, 8], [3, 8], [5, 8], [1, 3], [15, 18]]);
  });

  it('reads JSON lines and data as a JSON string (a CSV export)', () => {
    const lines = rows.map((r) => JSON.stringify({ ...r, data: JSON.stringify(r.data) })).join('\n');
    expect(cp7Numbers(parseRows(lines), NOW)).toEqual(n);
  });

  it('prints pass and fail against the Checkpoint 7 bars', () => {
    const text = report(n);
    expect(text).toMatch(/Tutorial finished .* 90\.00%.*PASS \(target 90%\)/);
    expect(text).toMatch(/Reached the free end \(won tier 6\+\) .* 40\.00%.*PASS \(target 40%\)/);
    expect(text).toMatch(/Crash-free sessions .* 81\.82%.*FAIL \(target 99\.5%\)/);
  });
});
