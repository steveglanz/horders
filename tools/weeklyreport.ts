/**
 * Batch 9 step 6 (roadmap.md, "Checkpoint 7's weekly report, on a fixture"): one page from the play event log
 * (client/telemetry.ts, migration 0010's public.play_events), as docs/design/event-log.md asks for at Checkpoint 7:
 *
 *   1. The five gate numbers          tools/cp7numbers.ts at the report time (all rows up to it, its rules)
 *   2. Top 5 causes of death by place  losing run_end rows with a `cause`, placed by their run_start (same run, same player)
 *   3. Dead Sparks                     ids offered in draft_pick rows and never picked, most offered first
 *   4. Fight medians by place and class  fight_end rows by run_start's `dungeon` and `cls`, per fight kind
 *   5. D1 and D7 by first-open week    tools/cp7numbers.ts's day-N rules, split by the week (Monday, UTC) of the first open
 *   6. Crash-free sessions by build    tools/cp7numbers.ts's crash rule, on the week's session_end rows
 *   7. Tutorial finishers who buy      Checkpoint 8's buy rate (target 5%+; batch 10 step 5)
 *   8. The loot chase                  chests by kind and how often one beat what was worn, Delver's Craft ranks, Refires
 *   9. Keys                            Key runs won and their median level, by place, own Key or a lower pick
 *
 * The week: sections 2, 3, 4, 6, 8 and 9 read rows in the 7 days up to the report time (after now - 7 days, up to now).
 * Sections 1 and 5 read every row up to the report time, as players are counted from their first open.
 * The rules, so tools/weeklyreport.sql says the same thing (tools/weeklysqlcheck.sh compares the two on the fixture):
 * - Deaths: run_end with won false and a `cause` (a run left with Leave delve has none and is not a death). A run_end
 *   whose run_start (same `run`, same user_id, at or before the report time) never arrived can't be placed: left out.
 *   Every mode counts (the opening, a Quick Delve, Keys). Per place, ties go by the cause's name (byte order).
 * - Dead Sparks: an id counts once per draft_pick row whose `offered` holds it; dead = offered at least once, picked never.
 * - Fights: fight_end placed by its run_start as above (rows with none are left out). The median is of won fights'
 *   `secs` (the middle one, or the mean of the two middle ones), to 2 places; `of` counts lost fights too.
 * - Cohorts: a new player's week is the Monday 00:00 UTC on or before their first open (new players as cp7numbers).
 * - Buy rate: of the new players who finished the tutorial (section 1's rules), those with a `purchase` row of kind
 *   `broken` (the First Seal bought here, client/seal.ts) up to the report time. A later refund doesn't undo it and
 *   `restored` is not a buy. All rows up to the report time, like section 1.
 * - Loot (batch 17 step 8): chests are won run_ends with a `chest`, placed by their run_start as above, Key runs apart from
 *   every other mode; n = those whose `better` is true. Craft: each player's highest `craft` on the week's run_starts, of the
 *   players who sent one (older builds send none). Refires: the run_starts with `refires`, of those with a `craft`, and the sum.
 * - Keys: run_ends placed by a run_start with a `key`; lower = its `keyLower`. The median level counts won and lost runs.
 * - Builds: a session is in the week when it has a session_end row in the week; its build is its earliest such row's
 *   (ties by name), crashed when any of those rows shows an error, rejection, lost WebGL or gone (a stall is not a crash).
 *
 *   npx tsx tools/weeklyreport.ts <rows.json|rows.jsonl> [report time, ISO; default the newest row's time] [--rows]
 *
 * `--rows` prints the flat table tools/weeklyreport.sql gives (one CSV line per row, as `psql --csv`), for the check.
 * Never point it at a live export without Steve's say-so: it is checked on tests/fixtures/cp7-events.json
 * (tests/weeklyreport.test.ts).
 */
import { readFileSync } from 'node:fs';
import { cp7Numbers, parseRows, type Cp7Numbers, type EventRow, type Measure } from './cp7numbers';

const HOUR = 3600_000;
const DAY = 24 * HOUR;
export const WEEK_DAYS = 7;
export const TOP_CAUSES = 5;
/** Checkpoint 8 (roadmap.md): "5%+ of tutorial finishers buy". */
export const CP8_BUY_TARGET = 5;

export interface Weekly {
  now: string;
  /** Start of the week (exclusive). */
  since: string;
  gates: Cp7Numbers;
  deaths: { place: string; losses: number; top: { cause: string; n: number }[] }[];
  deadSparks: { id: string; offered: number }[];
  fights: { place: string; cls: string; kind: string; won: number; of: number; median: number | null }[];
  cohorts: { week: string; players: number; day1: Measure; day7: Measure }[];
  builds: { build: string; sessions: number; crashFree: number; pct: number }[];
  buy: Measure;
  chests: { mode: 'keys' | 'other'; kind: string; better: number; of: number; pct: number | null }[];
  craft: { rank: number; players: number; of: number; pct: number | null }[];
  refires: { delves: number; of: number; total: number };
  keys: { place: string; pick: 'own' | 'lower'; won: number; of: number; level: number }[];
}

function dataOf(r: EventRow): Record<string, unknown> {
  if (!r.data) return {};
  if (typeof r.data === 'string') {
    try {
      return JSON.parse(r.data) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return r.data;
}

const num = (v: unknown): number => (typeof v === 'number' ? v : typeof v === 'string' && v !== '' ? Number(v) || 0 : 0);
const yes = (v: unknown): boolean => v === true || v === 'true';
const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
const pctOf = (hit: number, of: number): number | null => (of ? Math.round((10000 * hit) / of) / 100 : null);
/** Byte order, as SQL's `collate "C"`. */
const cmp = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  const v = s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  return Math.round(v * 100) / 100;
}

/** Monday 00:00 UTC on or before `ms`, as YYYY-MM-DD. */
export function weekOf(ms: number): string {
  const d = new Date(ms);
  const day = (d.getUTCDay() + 6) % 7; // Monday 0
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)).toISOString().slice(0, 10);
}

export function weeklyReport(all: EventRow[], nowIso?: string): Weekly {
  const t = (r: EventRow) => Date.parse(r.at);
  const now = nowIso ? Date.parse(nowIso) : Math.max(...all.map(t));
  const since = now - WEEK_DAYS * DAY;
  const rows = all.filter((r) => t(r) <= now);
  const week = rows.filter((r) => t(r) > since);
  const gates = cp7Numbers(rows, new Date(now).toISOString());

  // Where each run was: run_start rows up to the report time, keyed by player and run.
  const starts = new Map<string, { place: string; cls: string; mode: string; key: number; lower: boolean }>();
  for (const r of rows) {
    if (r.event !== 'run_start') continue;
    const d = dataOf(r);
    const run = str(d.run);
    if (run && !starts.has(`${r.user_id}|${run}`)) starts.set(`${r.user_id}|${run}`, { place: str(d.dungeon) ?? '', cls: str(d.cls) ?? '', mode: str(d.mode) ?? '', key: num(d.key), lower: yes(d.keyLower) });
  }
  const startOf = (r: EventRow, d: Record<string, unknown>) => (str(d.run) ? starts.get(`${r.user_id}|${str(d.run)}`) : undefined);

  const deathCount = new Map<string, Map<string, number>>();
  const offered = new Map<string, number>();
  const picked = new Map<string, number>();
  const fightRows = new Map<string, { place: string; cls: string; kind: string; won: number[]; of: number }>();
  const chestRows = new Map<string, Weekly['chests'][number]>();
  const keyRows = new Map<string, { place: string; pick: 'own' | 'lower'; won: number; levels: number[] }>();
  const craftOf = new Map<string, number>();
  const refires = { delves: 0, of: 0, total: 0 };
  const sessions = new Map<string, { build: string; at: number; crashed: boolean }>();

  for (const r of week) {
    const d = dataOf(r);
    if (r.event === 'run_start') {
      if (d.craft === undefined || d.craft === null) continue;
      craftOf.set(r.user_id, Math.max(craftOf.get(r.user_id) ?? 0, num(d.craft)));
      refires.of++;
      if (num(d.refires) > 0) { refires.delves++; refires.total += num(d.refires); }
    } else if (r.event === 'run_end') {
      const cause = str(d.cause);
      const s = startOf(r, d);
      const kind = str(d.chest);
      if (s && kind && yes(d.won)) {
        const mode = s.mode === 'keys' ? 'keys' : 'other';
        const c = chestRows.get(`${mode} ${kind}`) ?? { mode, kind, better: 0, of: 0, pct: null };
        c.of++;
        if (yes(d.better)) c.better++;
        c.pct = pctOf(c.better, c.of);
        chestRows.set(`${mode} ${kind}`, c);
      }
      if (s && s.key > 0) {
        const pick = s.lower ? 'lower' : 'own';
        const k = keyRows.get(`${s.place} ${pick}`) ?? { place: s.place, pick, won: 0, levels: [] };
        k.levels.push(s.key);
        if (yes(d.won)) k.won++;
        keyRows.set(`${s.place} ${pick}`, k);
      }
      if (yes(d.won) || !cause || !s) continue;
      const m = deathCount.get(s.place) ?? new Map<string, number>();
      m.set(cause, (m.get(cause) ?? 0) + 1);
      deathCount.set(s.place, m);
    } else if (r.event === 'draft_pick') {
      for (const id of Array.isArray(d.offered) ? d.offered.filter((x): x is string => typeof x === 'string') : []) offered.set(id, (offered.get(id) ?? 0) + 1);
      const p = str(d.picked);
      if (p) picked.set(p, (picked.get(p) ?? 0) + 1);
    } else if (r.event === 'fight_end') {
      const s = startOf(r, d);
      if (!s) continue;
      const kind = str(d.kind) ?? '';
      const k = `${s.place}|${s.cls}|${kind}`;
      const f = fightRows.get(k) ?? { place: s.place, cls: s.cls, kind, won: [], of: 0 };
      f.of++;
      if (yes(d.won)) f.won.push(num(d.secs));
      fightRows.set(k, f);
    } else if (r.event === 'session_end') {
      const e = (d.errors ?? {}) as Record<string, unknown>;
      const crashed = num(e.error) + num(e.rejection) + num(e.glLost) > 0 || yes(d.gone);
      const at = t(r);
      const build = r.build ?? '';
      const s = sessions.get(r.session);
      if (!s) sessions.set(r.session, { build, at, crashed });
      else {
        s.crashed ||= crashed;
        if (at < s.at || (at === s.at && cmp(build, s.build) < 0)) { s.at = at; s.build = build; }
      }
    }
  }

  const deaths = [...deathCount.entries()]
    .sort((a, b) => cmp(a[0], b[0]))
    .map(([place, m]) => ({
      place,
      losses: [...m.values()].reduce((a, b) => a + b, 0),
      top: [...m.entries()].sort((a, b) => b[1] - a[1] || cmp(a[0], b[0])).slice(0, TOP_CAUSES).map(([cause, n]) => ({ cause, n })),
    }));

  const deadSparks = [...offered.entries()]
    .filter(([id]) => !picked.has(id))
    .sort((a, b) => b[1] - a[1] || cmp(a[0], b[0]))
    .map(([id, n]) => ({ id, offered: n }));

  const fights = [...fightRows.values()]
    .sort((a, b) => cmp(a.place, b.place) || cmp(a.cls, b.cls) || cmp(a.kind, b.kind))
    .map((f) => ({ place: f.place, cls: f.cls, kind: f.kind, won: f.won.length, of: f.of, median: median(f.won) }));

  // Cohorts: the same new players and day-N rules as cp7numbers, split by the week of the first open.
  const firstOpen = new Map<string, number>();
  const opens = new Map<string, number[]>();
  for (const r of rows) {
    if (r.event !== 'app_open') continue;
    const at = t(r);
    if (!opens.has(r.user_id)) opens.set(r.user_id, []);
    opens.get(r.user_id)!.push(at);
    if (yes(dataOf(r).first) && !(firstOpen.get(r.user_id)! <= at)) firstOpen.set(r.user_id, at);
  }
  const byWeek = new Map<string, string[]>();
  for (const [u, f] of firstOpen) {
    const w = weekOf(f);
    byWeek.set(w, [...(byWeek.get(w) ?? []), u]);
  }
  const back = (players: string[], n: number, label: string): Measure => {
    const due = players.filter((u) => now - firstOpen.get(u)! >= (n + 1) * DAY);
    const hit = due.filter((u) => {
      const f = firstOpen.get(u)!;
      return opens.get(u)!.some((a) => a - f >= n * DAY && a - f < (n + 1) * DAY);
    });
    return { name: label, hit: hit.length, of: due.length, pct: pctOf(hit.length, due.length), target: null };
  };
  const cohorts = [...byWeek.entries()]
    .sort((a, b) => cmp(a[0], b[0]))
    .map(([week, players]) => ({ week, players: players.length, day1: back(players, 1, 'Day-1 return'), day7: back(players, 7, 'Day-7 return') }));

  // 7. Checkpoint 8's buy rate: new players who finished the tutorial, and which of them bought the First Seal.
  const finished = new Set<string>();
  const bought = new Set<string>();
  for (const r of rows) {
    const d = dataOf(r);
    if (r.event === 'tutorial_step' && d.step === 'opening_home') finished.add(r.user_id);
    else if (r.event === 'purchase' && d.kind === 'broken') bought.add(r.user_id);
  }
  const finishers = [...firstOpen.keys()].filter((u) => finished.has(u));
  const buyers = finishers.filter((u) => bought.has(u)).length;
  const buy: Measure = { name: 'Tutorial finishers who buy', hit: buyers, of: finishers.length, pct: pctOf(buyers, finishers.length), target: CP8_BUY_TARGET };

  const chests = [...chestRows.entries()].sort((a, b) => cmp(a[0], b[0])).map(([, c]) => c);
  const keys = [...keyRows.entries()].sort((a, b) => cmp(a[0], b[0]))
    .map(([, k]) => ({ place: k.place, pick: k.pick, won: k.won, of: k.levels.length, level: median(k.levels)! }));
  const ranks = [...craftOf.values()];
  const craft = [...new Set(ranks)].sort((a, b) => a - b).map((rank) => {
    const players = ranks.filter((x) => x === rank).length;
    return { rank, players, of: ranks.length, pct: pctOf(players, ranks.length) };
  });

  const byBuild = new Map<string, { sessions: number; ok: number }>();
  for (const s of sessions.values()) {
    const b = byBuild.get(s.build) ?? { sessions: 0, ok: 0 };
    b.sessions++;
    if (!s.crashed) b.ok++;
    byBuild.set(s.build, b);
  }
  const builds = [...byBuild.entries()]
    .sort((a, b) => cmp(a[0], b[0]))
    .map(([build, b]) => ({ build, sessions: b.sessions, crashFree: b.ok, pct: pctOf(b.ok, b.sessions)! }));

  return { now: new Date(now).toISOString(), since: new Date(since).toISOString(), gates, deaths, deadSparks, fights, cohorts, builds, buy, chests, craft, refires, keys };
}

/** The flat table tools/weeklyreport.sql gives: section, k1, k2, k3, n, of_total, val (CSV, as `psql --csv`). */
export function flatRows(w: Weekly): string[] {
  const v = (x: number | null) => (x === null ? '' : x.toFixed(2));
  const q = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const line = (section: string, k1: string, k2: string, k3: string, n: number, of: number | null, val: number | null) =>
    [section, q(k1), q(k2), q(k3), String(n), of === null ? '' : String(of), v(val)].join(',');
  const g = w.gates;
  return [
    ...[g.tutorial, g.freeEnd, g.day1, g.day7, g.crashFree].map((m) => line('1 gate', m.name, '', '', m.hit, m.of, m.pct)),
    ...w.deaths.flatMap((d) => d.top.map((c) => line('2 death', d.place, c.cause, '', c.n, d.losses, null))),
    ...w.deadSparks.map((s) => line('3 dead spark', s.id, '', '', 0, s.offered, null)),
    ...w.fights.map((f) => line('4 fight', f.place, f.cls, f.kind, f.won, f.of, f.median)),
    ...w.cohorts.flatMap((c) => [
      line('5 cohort', c.week, 'players', '', c.players, null, null),
      line('5 cohort', c.week, 'D1', '', c.day1.hit, c.day1.of, c.day1.pct),
      line('5 cohort', c.week, 'D7', '', c.day7.hit, c.day7.of, c.day7.pct),
    ]),
    ...w.builds.map((b) => line('6 build', b.build, '', '', b.crashFree, b.sessions, b.pct)),
    line('7 buy', w.buy.name, '', '', w.buy.hit, w.buy.of, w.buy.pct),
    ...w.chests.map((c) => line('8 loot', 'chest', c.mode, c.kind, c.better, c.of, c.pct)),
    ...w.craft.map((c) => line('8 loot', 'craft', `rank ${c.rank}`, '', c.players, c.of, c.pct)),
    line('8 loot', 'refires', '', '', w.refires.delves, w.refires.of, w.refires.total),
    ...w.keys.map((k) => line('9 key', k.place, k.pick, '', k.won, k.of, k.level)),
  ];
}

export function weeklyText(w: Weekly): string {
  const pct = (p: number | null) => (p === null ? '   n/a' : `${p.toFixed(2).padStart(6)}%`);
  const out: string[] = [];
  out.push(`Weekly report at ${w.now} (the week: after ${w.since})`, '');
  out.push(`1. Checkpoint 7 gates (${w.gates.newPlayers} new players, all rows to the report time)`);
  for (const m of [w.gates.tutorial, w.gates.freeEnd, w.gates.day1, w.gates.day7, w.gates.crashFree]) {
    const bar = m.target === null ? '' : m.pct === null ? `  (target ${m.target}%: no data)` : m.pct >= m.target ? `  PASS (target ${m.target}%)` : `  FAIL (target ${m.target}%)`;
    out.push(`   ${m.name.padEnd(40)} ${pct(m.pct)}  ${m.hit} / ${m.of}${bar}`);
  }
  out.push('', `2. Top ${TOP_CAUSES} causes of death by place`);
  if (!w.deaths.length) out.push('   (no deaths this week)');
  for (const d of w.deaths) out.push(`   ${d.place} (${d.losses} deaths): ${d.top.map((c) => `${c.cause} ${c.n}`).join(', ')}`);
  out.push('', '3. Dead Sparks (offered, never picked)');
  out.push(w.deadSparks.length ? `   ${w.deadSparks.map((s) => `${s.id} (offered ${s.offered})`).join(', ')}` : '   (none)');
  out.push('', '4. Fight medians by place and class (won fights, seconds; budgets: trash 15-30, named 30-45, boss 60-90)');
  if (!w.fights.length) out.push('   (no fights this week)');
  for (const f of w.fights) out.push(`   ${`${f.place} ${f.cls} ${f.kind}`.padEnd(32)} ${f.median === null ? '   n/a' : f.median.toFixed(2).padStart(6)} s  ${f.won} won of ${f.of}`);
  out.push('', '5. Day-1 and day-7 return by first-open week (Monday, UTC)');
  for (const c of w.cohorts) out.push(`   ${c.week}  ${String(c.players).padStart(4)} players  D1 ${pct(c.day1.pct)} (${c.day1.hit} / ${c.day1.of})  D7 ${pct(c.day7.pct)} (${c.day7.hit} / ${c.day7.of})`);
  out.push('', '6. Crash-free sessions by build (this week; target 99.5%)');
  if (!w.builds.length) out.push('   (no sessions this week)');
  for (const b of w.builds) out.push(`   ${b.build.padEnd(16)} ${pct(b.pct)}  ${b.crashFree} / ${b.sessions}`);
  const m = w.buy;
  const bar = m.pct === null ? `  (target ${m.target}%: no data)` : m.pct >= m.target! ? `  PASS (target ${m.target}%)` : `  FAIL (target ${m.target}%)`;
  out.push('', '7. Checkpoint 8: tutorial finishers who bought the First Seal (all rows to the report time)');
  out.push(`   ${m.name.padEnd(40)} ${pct(m.pct)}  ${m.hit} / ${m.of}${bar}`);
  out.push('', "8. The loot chase (this week): won chests that beat what was worn, Delver's Craft, Refires");
  if (!w.chests.length) out.push('   (no chests this week)');
  for (const c of w.chests) out.push(`   ${`${c.mode === 'keys' ? 'Keys' : 'Other delves'}, ${c.kind}`.padEnd(32)} ${pct(c.pct)}  ${c.better} better of ${c.of}`);
  if (w.craft.length) out.push(`   Delver's Craft: ${w.craft.map((c) => `rank ${c.rank} ${c.players}`).join(', ')} (of ${w.craft[0].of} players)`);
  out.push(`   Refires: ${w.refires.total} bought, before ${w.refires.delves} of ${w.refires.of} delves`);
  out.push('', '9. Key runs by place (this week; own = at their own Key, lower = a lower one picked)');
  if (!w.keys.length) out.push('   (no Key runs this week)');
  for (const k of w.keys) out.push(`   ${`${k.place} ${k.pick}`.padEnd(32)} ${k.won} won of ${k.of}, median Key +${k.level}`);
  return out.join('\n');
}

if (process.argv[1]?.endsWith('weeklyreport.ts')) {
  const args = process.argv.slice(2);
  const flat = args.includes('--rows');
  const [file, now] = args.filter((a) => a !== '--rows');
  if (!file) {
    console.error('usage: npx tsx tools/weeklyreport.ts <rows.json|rows.jsonl> [report time ISO] [--rows]');
    process.exit(2);
  }
  const w = weeklyReport(parseRows(readFileSync(file, 'utf8')), now);
  console.log(flat ? flatRows(w).join('\n') : weeklyText(w));
}
