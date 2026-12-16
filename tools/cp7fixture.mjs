// Writes tests/fixtures/cp7-events.json: made-up play event rows with known Checkpoint 7 answers (batch 6 step 8).
// The answers are worked out by hand in tests/cp7numbers.test.ts; change both together.  node tools/cp7fixture.mjs
import { writeFileSync } from 'node:fs';

const H = 3600_000;
const rows = [];
let n = 0;
const uid = (u) => `00000000-0000-4000-8000-${String(u).padStart(12, '0')}`;
const sid = () => `10000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
const iso = (ms) => new Date(ms).toISOString();
const build = (ms) => (ms < Date.parse('2026-12-15T00:00:00Z') ? 'b1' : 'b2');
const row = (u, session, event, data, ms, b = build(ms)) => rows.push({ user_id: uid(u), session, event, build: b, platform: 'web', data, at: iso(ms) });

/** One app open: app_open, then whatever `body` adds, then a session_end 20 min later (unless `end` is false). */
function open(u, ms, { first = false, body = () => {}, errors, end = true } = {}) {
  const s = sid();
  row(u, s, 'app_open', { first, view: 'portrait', renderer: '3d' }, ms);
  body(s, ms);
  if (end) row(u, s, 'session_end', { secs: 1200, runs: 1, ...(errors ? { errors: { ...errors, first: [] } } : {}) }, ms + 20 * 60_000);
  return s;
}
const tutorial = (u, s, ms, home = true) => {
  row(u, s, 'tutorial_step', { step: 'wake', secs: 1 }, ms + 1000);
  row(u, s, 'tutorial_step', { step: 'opening_start', secs: 20 }, ms + 20_000);
  if (home) row(u, s, 'tutorial_step', { step: 'opening_home', secs: 300 }, ms + 300_000);
};
const run = (u, s, ms, id, dungeon, tier, mode, won, start = true, extra = {}) => {
  if (start) row(u, s, 'run_start', { run: id, dungeon, tier, cls: 'emberwright', party: { heroes: 1, bots: 0 }, mode, omens: [] }, ms + 400_000);
  row(u, s, 'run_end', { run: id, won, secs: 420, fights: 6, level: 5, embers: 12, ...extra }, ms + 900_000);
};
const T = (s) => Date.parse(s);

// u1: finished, won Glarewell t6 (the free end outside the Kiln), back on day 1 (30 h) and day 7 (170 h).
let t = T('2026-12-10T10:00:00Z');
open(1, t, { first: true, body: (s, m) => { tutorial(1, s, m); run(1, s, m, 'r1', 'glarewell', 6, 'delve', true); } });
open(1, t + 30 * H); open(1, t + 170 * H);
// u2: won Kiln t6, back at 25 h and 191 h; its day-1 session had a script error.
t = T('2026-12-10T12:00:00Z');
open(2, t, { first: true, body: (s, m) => { tutorial(2, s, m); run(2, s, m, 'r2', 'kiln', 6, 'delve', true); } });
open(2, t + 25 * H, { errors: { error: 1 } }); open(2, t + 191 * H);
// u3: opening_home twice, won Coldmarrow t7 through the Deeper Door, back at 47 h and at exactly 192 h (day 8, not day 7).
t = T('2026-12-10T08:00:00Z');
open(3, t, { first: true, body: (s, m) => { tutorial(3, s, m); row(3, s, 'tutorial_step', { step: 'opening_home', secs: 900 }, m + 900_000); run(3, s, m, 'r3', 'coldmarrow', 7, 'delve', true, true, { deeper: 'won', deeperSecs: 40 }); } });
open(3, t + 47 * H); open(3, t + 192 * H);
// u4: won Kiln t3 only (the old free end, not the new one), back at 23 h (still day 0) and 49 h (day 2): no day-1 or day-7 return.
t = T('2026-12-10T09:00:00Z');
open(4, t, { first: true, body: (s, m) => { tutorial(4, s, m); run(4, s, m, 'r4', 'kiln', 3, 'delve', true); } });
open(4, t + 23 * H); open(4, t + 49 * H);
// u5: lost Foundry t6; back at exactly 24 h. Its first session sends two session_end rows, the second with 2 rejections.
t = T('2026-12-15T06:00:00Z');
open(5, t, { first: true, body: (s, m) => { tutorial(5, s, m); run(5, s, m, 'r5', 'foundry', 6, 'delve', false, true, { cause: 'Dowager Bellows' }); row(5, s, 'session_end', { secs: 600, runs: 1 }, m + 600_000); }, errors: { rejection: 2 } });
open(5, t + 24 * H);
// u6: won tier 6 but as a Quick Delve (not the free part's end); its first session died in front (late gone row on day 4).
t = T('2026-12-15T07:00:00Z');
const s6 = open(6, t, { first: true, body: (s, m) => { tutorial(6, s, m); run(6, s, m, 'r6', 'kiln', 6, 'quick', true); } });
open(6, t + 96 * H, { body: (s, m) => row(6, s6, 'session_end', { late: true, gone: true }, m + 1000, 'b2') });
// u7: won Wrackline t5 only (one short); storage blocked, so its day-1 open (30 h) says first: true again (start stays the earliest).
t = T('2026-12-15T08:00:00Z');
open(7, t, { first: true, body: (s, m) => { tutorial(7, s, m); run(7, s, m, 'r7', 'wrackline', 5, 'delve', true); } });
open(7, t + 30 * H, { first: true });
// u8: a won run_end whose run_start never arrived (can't be placed); lost WebGL once.
t = T('2026-12-15T09:00:00Z');
open(8, t, { first: true, body: (s, m) => { tutorial(8, s, m); run(8, s, m, 'r8', 'kiln', 6, 'delve', true, false); }, errors: { glLost: 1 } });
// u9: new on the 19th (too new for day 1), won Wrackline t6; one stall (not a crash).
t = T('2026-12-19T10:00:00Z');
open(9, t, { first: true, body: (s, m) => { tutorial(9, s, m); run(9, s, m, 'r9', 'wrackline', 6, 'delve', true); }, errors: { stall: 1 } });
// u10: new on the 19th, left in the opening.
t = T('2026-12-19T11:00:00Z');
open(10, t, { first: true, body: (s, m) => tutorial(10, s, m, false) });
// u11: started before these rows (first: false only); won Kiln t6. Left out of every player measure, its session counts.
t = T('2026-12-12T09:00:00Z');
open(11, t, { body: (s, m) => run(11, s, m, 'r11', 'kiln', 6, 'delve', true) });

rows.sort((a, b) => a.at.localeCompare(b.at));
writeFileSync(new URL('../tests/fixtures/cp7-events.json', import.meta.url), JSON.stringify(rows, null, 1) + '\n');
console.log(`${rows.length} rows`);
