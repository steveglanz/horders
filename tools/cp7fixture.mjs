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
const t1 = t;
const s1 = open(1, t, { first: true, body: (s, m) => { tutorial(1, s, m); run(1, s, m, 'r1', 'glarewell', 6, 'delve', true, true, { chest: 'hoard', better: true }); } });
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
const t5 = t;
const s5 = open(5, t, { first: true, body: (s, m) => { tutorial(5, s, m); run(5, s, m, 'r5', 'foundry', 6, 'delve', false, true, { cause: 'Dowager Bellows' }); row(5, s, 'session_end', { secs: 600, runs: 1 }, m + 600_000); }, errors: { rejection: 2 } });
const s5b = open(5, t + 24 * H);
// u6: won tier 6 but as a Quick Delve (not the free part's end); its first session died in front (late gone row on day 4).
t = T('2026-12-15T07:00:00Z');
const t6 = t;
const s6 = open(6, t, { first: true, body: (s, m) => { tutorial(6, s, m); run(6, s, m, 'r6', 'kiln', 6, 'quick', true); } });
open(6, t + 96 * H, { body: (s, m) => row(6, s6, 'session_end', { late: true, gone: true }, m + 1000, 'b2') });
// u7: won Wrackline t5 only (one short); storage blocked, so its day-1 open (30 h) says first: true again (start stays the earliest).
t = T('2026-12-15T08:00:00Z');
const t7 = t;
const s7 = open(7, t, { first: true, body: (s, m) => { tutorial(7, s, m); run(7, s, m, 'r7', 'wrackline', 5, 'delve', true, true, { chest: 'wooden', better: true }); } });
open(7, t + 30 * H, { first: true });
// u8: a won run_end whose run_start never arrived (can't be placed); lost WebGL once.
t = T('2026-12-15T09:00:00Z');
const t8 = t;
const s8 = open(8, t, { first: true, body: (s, m) => { tutorial(8, s, m); run(8, s, m, 'r8', 'kiln', 6, 'delve', true, false, { chest: 'hoard', better: true }); }, errors: { glLost: 1 } });
// u9: new on the 19th (too new for day 1), won Wrackline t6; one stall (not a crash).
t = T('2026-12-19T10:00:00Z');
const t9 = t;
const s9 = open(9, t, { first: true, body: (s, m) => { tutorial(9, s, m); run(9, s, m, 'r9', 'wrackline', 6, 'delve', true, true, { chest: 'wooden', better: false }); }, errors: { stall: 1 } });
// u10: new on the 19th, left in the opening.
t = T('2026-12-19T11:00:00Z');
const t10 = t;
const s10 = open(10, t, { first: true, body: (s, m) => tutorial(10, s, m, false) });
// u11: started before these rows (first: false only); won Kiln t6. Left out of every player measure, its session counts.
t = T('2026-12-12T09:00:00Z');
open(11, t, { body: (s, m) => run(11, s, m, 'r11', 'kiln', 6, 'delve', true) });

// The weekly report's rows (batch 9 step 6, tools/weeklyreport.ts; answers in tests/weeklyreport.test.ts). They add no
// player, open or session_end, so every Checkpoint 7 answer above stays the same. Report time 2026-12-20: the week is
// after 2026-12-13 00:00, so u1's rows here (10 Dec) fall outside it.
const M = 60_000;
const fight = (u, s, ms, id, kind, secs, won) => row(u, s, 'fight_end', { run: id, kind, enc: kind === 'boss' ? 'boss' : 'p1', secs, won }, ms);
const pick = (u, s, ms, id, offered, picked) => row(u, s, 'draft_pick', { run: id, picked, offered }, ms);
/** A delve with its own class (run() above is always the Emberwright); `cause` only on a loss, none = left the delve. */
const delve = (u, s, ms, id, dungeon, tier, cls, won, cause, start = true) => {
  if (start) row(u, s, 'run_start', { run: id, dungeon, tier, cls, party: { heroes: 1, bots: 0 }, mode: 'delve', omens: [] }, ms);
  row(u, s, 'run_end', { run: id, won, secs: 300, fights: 3, level: 4, ...(cause ? { cause } : {}), embers: 5 }, ms + 5 * M);
};
// Fights. Foundry Emberwright (r5): trash 20 + 30 won, lost at the boss.
fight(5, s5, t5 + 8 * M, 'r5', 'trash', 20, true); fight(5, s5, t5 + 10 * M, 'r5', 'trash', 30, true); fight(5, s5, t5 + 14 * M, 'r5', 'boss', 75, false);
// Wrackline Emberwright (r7, r9): trash 18, 24, 26 (median 24), boss 80 and 70 (median 75).
fight(7, s7, t7 + 8 * M, 'r7', 'trash', 18, true); fight(7, s7, t7 + 10 * M, 'r7', 'trash', 24, true); fight(7, s7, t7 + 14 * M, 'r7', 'boss', 80, true);
fight(9, s9, t9 + 8 * M, 'r9', 'trash', 26, true); fight(9, s9, t9 + 14 * M, 'r9', 'boss', 70, true);
// Kiln Emberwright as a Quick Delve (r6; every mode counts here): trash 15.1 + 15.2 (median 15.15), boss 61.
fight(6, s6, t6 + 8 * M, 'r6', 'trash', 15.1, true); fight(6, s6, t6 + 9 * M, 'r6', 'trash', 15.2, true); fight(6, s6, t6 + 14 * M, 'r6', 'boss', 61, true);
// Foundry Bulwark: r5b trash 25, named 40, lost at the boss (Dowager Bellows); r7b trash 22 won, then lost in a trash pack (Kettle).
delve(5, s5b, t5 + 24 * H + M, 'r5b', 'foundry', 5, 'bulwark', false, 'Dowager Bellows');
fight(5, s5b, t5 + 24 * H + 2 * M, 'r5b', 'trash', 25, true); fight(5, s5b, t5 + 24 * H + 3 * M, 'r5b', 'named', 40, true); fight(5, s5b, t5 + 24 * H + 5 * M, 'r5b', 'boss', 50, false);
delve(7, s7, t7 + 16 * M, 'r7b', 'foundry', 4, 'bulwark', false, 'Kettle');
fight(7, s7, t7 + 17 * M, 'r7b', 'trash', 22, true); fight(7, s7, t7 + 18 * M, 'r7b', 'trash', 10, false);
// Wrackline Duskblade (r9b): trash 33.3 won, then lost to a Bilge Pot.
delve(9, s9, t9 + 16 * M, 'r9b', 'wrackline', 6, 'duskblade', false, 'Bilge Pot');
fight(9, s9, t9 + 17 * M, 'r9b', 'trash', 33.3, true); fight(9, s9, t9 + 19 * M, 'r9b', 'trash', 12, false);
// More Foundry deaths, so the place has 7 causes and the top 5 cut two (ties go by name): Ballast x2, Crawler, Glass Warden, Platter, Twin Jugs.
[['r5c', 'Ballast'], ['r5d', 'Ballast'], ['r5e', 'Crawler'], ['r5f', 'Glass Warden'], ['r5g', 'Platter'], ['r5h', 'Twin Jugs']]
  .forEach(([id, cause], i) => delve(5, s5b, t5 + 25 * H + i * 10 * M, id, 'foundry', 5, 'emberwright', false, cause));
// Not deaths: r7c left the delve (no cause); r8x lost with no run_start (can't be placed); r10 is u10's lost opening (Kiln Mother).
delve(7, s7, t7 + 30 * M, 'r7c', 'foundry', 4, 'bulwark', false);
delve(8, s8, t8 + 16 * M, 'r8x', 'kiln', 6, 'emberwright', false, 'Crock', false);
fight(8, s8, t8 + 17 * M, 'r8x', 'trash', 44, true); // no run_start: no class or place, left out of the fights too
delve(10, s10, t10 + 6 * M, 'r10', 'kiln', 1, 'emberwright', false, 'Kiln Mother');
// Outside the week (10 Dec): a Glarewell death and fight, and a Spark pick.
delve(1, s1, t1 + 16 * M, 'r1b', 'glarewell', 6, 'lumen', false, 'Urn Warden');
fight(1, s1, t1 + 17 * M, 'r1b', 'trash', 99, true);
pick(1, s1, t1 + 8 * M, 'r1', ['emberRain', 'quickcast', 'extraOrb'], 'emberRain');
// Spark picks in the week: extraOrb offered 4 times and heatSink once, never picked (dead); quickcast 1 of 3, searingBurn 1 of 2.
pick(5, s5, t5 + 8 * M, 'r5', ['quickcast', 'searingBurn', 'extraOrb'], 'quickcast');
pick(7, s7, t7 + 8 * M, 'r7', ['quickcast', 'cinderSkin', 'extraOrb'], 'cinderSkin');
pick(9, s9, t9 + 8 * M, 'r9', ['searingBurn', 'extraOrb', 'heatSink'], 'searingBurn');
pick(6, s6, t6 + 8 * M, 'r6', ['quickcast', 'mend', 'extraOrb'], 'mend');

// Batch 10 step 5: the First Seal's `purchase` rows, for Checkpoint 8's "tutorial finishers who buy" (weekly report
// section 7). Buyers = finishers among new players with a `broken` row up to the report time (a later refund doesn't
// undo the buy; restored is not a buy). At 2026-12-20: u1, u7, u9 of 9 finishers. At 2026-12-18 11:00: u1, u7 of 8.
const seal = (u, s, ms, kind) => row(u, s, 'purchase', { kind }, ms);
seal(1, s1, t1 + 20 * M, 'pending'); seal(1, s1, t1 + 21 * M, 'broken');
seal(7, s7, t7 + 40 * M, 'broken'); seal(7, s7, t7 + 45 * M, 'refunded');
seal(9, s9, t9 + 22 * M, 'broken');
seal(6, s6, t6 + 30 * M, 'restored'); // not a buy
seal(10, s10, t10 + 10 * M, 'broken'); // bought without finishing the opening: not in the finishers' count

// Batch 17 step 8: the loot chase (weekly report sections 8 and 9). Chests in the week: r7 and r9 above (wooden), and three
// won Keys here; r1's hoard is before the week and r8's has no run_start, so neither counts. k5b was left (no cause, not a
// death). Craft: u5's highest is 3, u7 1, u9 0. Refires: 3 + 1, on 2 of the 5 delves that say their craft.
const key = (u, s, ms, id, dungeon, start, end) => {
  row(u, s, 'run_start', { run: id, dungeon, tier: 15, cls: 'emberwright', party: { heroes: 1, bots: 0 }, mode: 'keys', omens: [], ...start }, ms);
  row(u, s, 'run_end', { run: id, secs: 200, fights: 3, level: 5, embers: 40, ...end }, ms + 5 * M);
};
key(5, s5b, t5 + 27 * H, 'k5a', 'coldmarrow', { key: 12, craft: 2, refires: 3 }, { won: true, chest: 'gilded', better: true });
key(5, s5b, t5 + 27 * H + 10 * M, 'k5b', 'coldmarrow', { key: 14, craft: 3 }, { won: false });
key(7, s7, t7 + 50 * M, 'k7', 'wrackline', { key: 10, craft: 1, refires: 1 }, { won: true, chest: 'gilded', better: false });
key(9, s9, t9 + 30 * M, 'k9', 'kiln', { key: 6, keyLower: true, craft: 0 }, { won: true, chest: 'iron', better: false });
key(9, s9, t9 + 40 * M, 'k9b', 'kiln', { key: 9, keyLower: true, craft: 0 }, { won: false });

rows.sort((a, b) => a.at.localeCompare(b.at));
writeFileSync(new URL('../tests/fixtures/cp7-events.json', import.meta.url), JSON.stringify(rows, null, 1) + '\n');
console.log(`${rows.length} rows`);
