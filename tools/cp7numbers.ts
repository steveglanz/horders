/**
 * Batch 6 step 8 (roadmap.md, "Checkpoint 7's numbers, ready to read"): turns play event rows (client/telemetry.ts,
 * migration 0010's public.play_events) into the five Checkpoint 7 measures, with the targets from the 1.0 plan:
 *
 *   tutorial finished       new players with tutorial_step 'opening_home' (the opening won)            target 90%+
 *   reached the free end    new players who won a tier 6+ delve in any place (free part: tiers 1-6)     target 40%+
 *   day-1 return            new players with an app_open 24-48 h after their first open                (no CP7 target;
 *   day-7 return            new players with an app_open 7-8 days (168-192 h) after their first open    soft launch: 30% / 10%)
 *   crash-free sessions     sessions whose session_end rows show no error, rejection, lost WebGL or gone  target 99.5%+
 *
 * The rules, so the dashboard SQL (tools/cp7numbers.sql) and this file say the same thing:
 * - A new player is a user_id with an app_open whose data.first is true; their start is the earliest such row. A player
 *   whose only opens say first: false started before the rows you have, so they are left out of every player measure.
 * - Day N is counted in hours from that player's own first open (no time zones). A player only counts toward day N once
 *   the report time is at least (N + 1) days after their first open, so a player who can't have come back yet never
 *   lowers the number.
 * - The free end is a run_end with won true whose run_start (same data.run) is tier FREE_LAST_TIER (6) or more, mode
 *   'delve', in any place: tiers are one ladder across places, and the Court's First Seal stands on the tier 7 door
 *   (docs/design/free-part.md). A run_end with no run_start row can't be placed and is not counted.
 * - A session's crash state comes from all its session_end rows (counts start again at zero after each row, and a late
 *   row with gone: true comes at the next open). Stalls are reported apart and are not crashes. Sessions with no
 *   session_end row at all are not counted (a crash in front sends a late row next open).
 *
 * - Rows after the report time are left out.
 *
 *   npx tsx tools/cp7numbers.ts <rows.json|rows.jsonl> [report time, ISO; default the newest row's time]
 *
 * Rows: a JSON array or one JSON object per line, each { user_id, session, event, build, data, at } as the table has
 * them (data may be a JSON string, as a CSV export gives it). Never point it at a live export without Steve's say-so:
 * it is checked on tests/fixtures/cp7-events.json (tests/cp7numbers.test.ts).
 */
import { readFileSync } from 'node:fs';

export interface EventRow {
  user_id: string;
  session: string;
  event: string;
  build?: string;
  platform?: string;
  data: Record<string, unknown> | string | null;
  at: string;
}

export interface Measure {
  name: string;
  hit: number;
  of: number;
  /** Percent, rounded to 2 places; null when `of` is 0. */
  pct: number | null;
  /** Checkpoint 7's bar in percent, or null when the plan sets none here. */
  target: number | null;
}

export interface Cp7Numbers {
  now: string;
  newPlayers: number;
  tutorial: Measure;
  freeEnd: Measure;
  day1: Measure;
  day7: Measure;
  crashFree: Measure;
  stallFree: Measure;
  /** Crash-free sessions per build, newest first (by the build's first session_end). */
  builds: { build: string; sessions: number; crashed: number; pct: number }[];
}

export const CP7_TARGETS = { tutorial: 90, freeEnd: 40, crashFree: 99.5 } as const;
/**
 * The free part's last tier, in any place (docs/design/free-part.md: the Court's First Seal is on the tier 7 door, so a
 * won tier 6 delve reaches the free end). Same number as free-part.md's FREE_PART.lastTier; when that constant is built
 * in sim/content/freepart.ts, read it from there, and change the 6 in tools/cp7numbers.sql with it.
 */
export const FREE_LAST_TIER = 6;
const HOUR = 3600_000;
const DAY = 24 * HOUR;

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
const pctOf = (hit: number, of: number): number | null => (of ? Math.round((10000 * hit) / of) / 100 : null);
const measure = (name: string, hit: number, of: number, target: number | null): Measure => ({ name, hit, of, pct: pctOf(hit, of), target });

export function cp7Numbers(rows: EventRow[], nowIso?: string): Cp7Numbers {
  const t = (r: EventRow) => Date.parse(r.at);
  const now = nowIso ? Date.parse(nowIso) : Math.max(...rows.map(t));
  rows = rows.filter((r) => t(r) <= now); // a report looks back from its time, as the SQL does
  const firstOpen = new Map<string, number>();
  const opens = new Map<string, number[]>();
  const finished = new Set<string>();
  const freeRuns = new Map<string, string>(); // run id -> user_id, for runs that count toward the free end
  const wonRuns: { user: string; run: string }[] = [];
  const sessions = new Map<string, { build: string; at: number; crashed: boolean; stalled: boolean }>();

  for (const r of rows) {
    const d = dataOf(r);
    const at = t(r);
    if (r.event === 'app_open') {
      if (!opens.has(r.user_id)) opens.set(r.user_id, []);
      opens.get(r.user_id)!.push(at);
      if (yes(d.first) && !(firstOpen.get(r.user_id)! <= at)) firstOpen.set(r.user_id, at);
    } else if (r.event === 'tutorial_step' && d.step === 'opening_home') {
      finished.add(r.user_id);
    } else if (r.event === 'run_start') {
      if (num(d.tier) >= FREE_LAST_TIER && d.mode === 'delve' && typeof d.run === 'string') freeRuns.set(d.run, r.user_id);
    } else if (r.event === 'run_end') {
      if (yes(d.won) && typeof d.run === 'string') wonRuns.push({ user: r.user_id, run: d.run });
    } else if (r.event === 'session_end') {
      const e = (d.errors ?? {}) as Record<string, unknown>;
      const crashed = num(e.error) + num(e.rejection) + num(e.glLost) > 0 || yes(d.gone);
      const s = sessions.get(r.session);
      if (s) {
        s.crashed ||= crashed;
        s.stalled ||= num(e.stall) > 0;
        if (at < s.at) { s.at = at; s.build = r.build ?? ''; }
      } else sessions.set(r.session, { build: r.build ?? '', at, crashed, stalled: num(e.stall) > 0 });
    }
  }

  const players = [...firstOpen.keys()];
  const reached = new Set(wonRuns.filter((w) => freeRuns.get(w.run) === w.user).map((w) => w.user));
  const back = (n: number) => {
    const due = players.filter((u) => now - firstOpen.get(u)! >= (n + 1) * DAY);
    const hit = due.filter((u) => {
      const f = firstOpen.get(u)!;
      return opens.get(u)!.some((a) => a - f >= n * DAY && a - f < (n + 1) * DAY);
    });
    return { hit: hit.length, of: due.length };
  };
  const d1 = back(1);
  const d7 = back(7);

  const all = [...sessions.values()];
  const byBuild = new Map<string, { at: number; sessions: number; crashed: number }>();
  for (const s of all) {
    const b = byBuild.get(s.build) ?? { at: s.at, sessions: 0, crashed: 0 };
    b.at = Math.min(b.at, s.at);
    b.sessions++;
    if (s.crashed) b.crashed++;
    byBuild.set(s.build, b);
  }

  return {
    now: new Date(now).toISOString(),
    newPlayers: players.length,
    tutorial: measure('Tutorial finished', players.filter((u) => finished.has(u)).length, players.length, CP7_TARGETS.tutorial),
    freeEnd: measure(`Reached the free end (won tier ${FREE_LAST_TIER}+)`, players.filter((u) => reached.has(u)).length, players.length, CP7_TARGETS.freeEnd),
    day1: measure('Day-1 return', d1.hit, d1.of, null),
    day7: measure('Day-7 return', d7.hit, d7.of, null),
    crashFree: measure('Crash-free sessions', all.filter((s) => !s.crashed).length, all.length, CP7_TARGETS.crashFree),
    stallFree: measure('Stall-free sessions (not a CP7 gate)', all.filter((s) => !s.stalled).length, all.length, null),
    builds: [...byBuild.entries()]
      .sort((a, b) => b[1].at - a[1].at)
      .map(([build, b]) => ({ build, sessions: b.sessions, crashed: b.crashed, pct: pctOf(b.sessions - b.crashed, b.sessions)! })),
  };
}

export function parseRows(text: string): EventRow[] {
  const s = text.trim();
  if (s.startsWith('[')) return JSON.parse(s) as EventRow[];
  return s.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as EventRow);
}

export function report(n: Cp7Numbers): string {
  const line = (m: Measure) => {
    const pct = m.pct === null ? '  n/a' : `${m.pct.toFixed(2).padStart(6)}%`;
    const bar = m.target === null ? '' : m.pct === null ? `  (target ${m.target}%: no data)` : m.pct >= m.target ? `  PASS (target ${m.target}%)` : `  FAIL (target ${m.target}%)`;
    return `${m.name.padEnd(44)} ${pct}  ${String(m.hit).padStart(6)} / ${String(m.of).padEnd(6)}${bar}`;
  };
  return [
    `Checkpoint 7 numbers at ${n.now} (${n.newPlayers} new players)`,
    line(n.tutorial),
    line(n.freeEnd),
    line(n.day1),
    line(n.day7),
    line(n.crashFree),
    line(n.stallFree),
    'Crash-free by build:',
    ...n.builds.map((b) => `  ${b.build.padEnd(16)} ${b.pct.toFixed(2).padStart(6)}%  ${b.sessions - b.crashed} / ${b.sessions}`),
  ].join('\n');
}

if (process.argv[1]?.endsWith('cp7numbers.ts')) {
  const [file, now] = process.argv.slice(2);
  if (!file) {
    console.error('usage: npx tsx tools/cp7numbers.ts <rows.json|rows.jsonl> [report time ISO]');
    process.exit(2);
  }
  console.log(report(cp7Numbers(parseRows(readFileSync(file, 'utf8')), now)));
}
