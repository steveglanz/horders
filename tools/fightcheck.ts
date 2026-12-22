/**
 * Batch 15 step 9 (polish.md F1, F2): every hit a hero takes, by what dealt it, in whole bot runs of every place.
 * Hooks World.hurtPlayer and World.addTelegraph and prints, per place, each kind of hit (the World method that dealt it,
 * the foe or cause) with a count, and every red mark under MIN_WARNING_SEC or with no owner and no cause.
 * A hit dealt by a method that shows no tell (no swing wind-up, no red mark, no cast bar) is a touch hit: F2 fails.
 *
 *   npx tsx tools/fightcheck.ts                       every place at its matrix tier, Emberwright + Bulwark, seeds 1-2
 *   PLACES=kiln,foundry CLASSES=lumen SEEDS=1-4 TIER=15   any slice (TIER overrides the place's own tier)
 *   OUT=fightcheck.json                               the raw rows as JSON
 */
import { writeFileSync } from 'fs';
import { World } from '../sim/world';
import { PLACES, playRun } from './matrix';
import type { ClassId } from '../sim/content/emberwright';
import type { DungeonId } from '../sim/content/dungeon';
import { MIN_WARNING_SEC } from '../client/style';

type Row = { place: string; tier: number; cls: string; by: string; who: string; rank: string; tell: boolean; n: number; dmg: number };
type Mark = { place: string; tier: number; who: string; dur: number; kind: string; n: number };
const hits = new Map<string, Row>();
const marks = new Map<string, Mark>();
let cur = { place: '', tier: 0, cls: '' };

const P = World.prototype as unknown as Record<string, (...a: unknown[]) => unknown>;
// The World method that called `fn` (skips arrow functions and the helpers that only loop over heroes).
const caller = (): string => {
  const lines = (new Error().stack ?? '').split('\n').slice(3);
  for (const l of lines) {
    const m = /at (?:World\.)?([A-Za-z_$][\w$]*) /.exec(l);
    if (m && !['eachHero', 'forEach', 'map', 'Array', 'anonymous', 'Object'].includes(m[1])) return m[1];
  }
  return '?';
};
const hurt = P.hurtPlayer;
P.hurtPlayer = function (this: World, amount: unknown, src: unknown = -1, unblockable: unknown = false, cause?: unknown) {
  const w = this as unknown as { enemies: { def: { name: string; rank: string } }[]; tellFrom: number; acting: number };
  const s = src as number;
  if ((amount as number) > 0) {
    const by = caller();
    const foe = s >= 0 ? w.enemies[s] : w.tellFrom >= 0 ? w.enemies[w.tellFrom] : undefined;
    const who = foe ? foe.def.name : (cause as string) ?? '(none)';
    const rank = foe ? foe.def.rank : '-';
    const tell = w.tellFrom !== -1;
    const k = [cur.place, cur.tier, cur.cls, by, who, tell].join('|');
    const r = hits.get(k) ?? { ...cur, by, who, rank, tell, n: 0, dmg: 0 };
    r.n++; r.dmg += amount as number;
    hits.set(k, r);
  }
  return hurt.call(this, amount, src, unblockable, cause);
};
const add = P.addTelegraph;
// Marks are checked one step after they are placed: some callers name the cause on the returned mark (t.cause = ...).
let fresh: { t: { dur: number; kind: string; owner: number; cause?: string }; w: World; by: string }[] = [];
P.addTelegraph = function (this: World, ...a: unknown[]) {
  const t = add.apply(this, a) as { dur: number; kind: string; owner: number; cause?: string } | undefined;
  if (t) fresh.push({ t, w: this, by: caller() });
  return t;
};
// Cast bars: every cast a foe starts, by foe and cast, with its length (the Quickened Omen shortens them).
const casts = new Map<string, { place: string; foe: string; rank: string; cast: string; dur: number; n: number }>();
const start = P.startCast;
P.startCast = function (this: World, i: unknown, ...a: unknown[]) {
  const ok = start.call(this, i, ...a);
  const e = (this as unknown as { enemies: { def: { name: string; rank: string }; castName: string; castDur: number }[] }).enemies[i as number];
  if (ok !== false && e) {
    const k = [cur.place, e.def.name, e.castName, e.castDur.toFixed(2)].join('|');
    const c = casts.get(k) ?? { place: cur.place, foe: e.def.name, rank: e.def.rank, cast: e.castName, dur: +e.castDur.toFixed(2), n: 0 };
    c.n++; casts.set(k, c);
  }
  return ok;
};
const step = P.step;
P.step = function (this: World, ...a: unknown[]) {
  for (const { t, w: ww, by } of fresh) {
    const w = ww as unknown as { enemies: { def: { name: string } }[] };
    const who = t.owner >= 0 ? w.enemies[t.owner]?.def.name ?? `#${t.owner}` : t.cause ? `cause: ${t.cause}` : `NO OWNER, NO CAUSE (${by})`;
    const k = [cur.place, cur.tier, who, t.dur.toFixed(2), t.kind].join('|');
    const m = marks.get(k) ?? { place: cur.place, tier: cur.tier, who, dur: +t.dur.toFixed(2), kind: t.kind, n: 0 };
    m.n++; marks.set(k, m);
  }
  fresh = [];
  return step.apply(this, a);
};

const only = process.env.PLACES?.split(',') as DungeonId[] | undefined;
const classes = (process.env.CLASSES ?? 'emberwright,bulwark').split(',') as ClassId[];
const [a, b] = (process.env.SEEDS ?? '1-2').split('-').map(Number);
const runs: string[] = [];
for (const p of PLACES) {
  if (only && !only.includes(p.place)) continue;
  const tier = process.env.TIER ? Number(process.env.TIER) : p.tier;
  for (const cls of p.lead ? [p.lead] : classes) for (let s = a; s <= (b ?? a); s++) {
    cur = { place: p.place, tier, cls };
    const r = playRun(p.place, tier, cls, s, p.hero, !!p.lead);
    runs.push(`${p.place} t${tier} ${cls} seed ${s}: ${r.win ? 'win' : 'loss'} ${Math.round(r.time)} s`);
  }
}
console.log(runs.join('\n'));
console.log('\n## Hits by what dealt them\n\n| Place | Tier | Class | Dealt by (World method) | Foe or cause | Rank | From a red mark | Hits |\n|---|---|---|---|---|---|---|---|');
for (const r of [...hits.values()].sort((x, y) => x.place.localeCompare(y.place) || x.by.localeCompare(y.by) || y.n - x.n)) {
  console.log(`| ${r.place} | ${r.tier} | ${r.cls} | ${r.by} | ${r.who} | ${r.rank} | ${r.tell ? 'yes' : ''} | ${r.n} |`);
}
const bad = [...marks.values()].filter((m) => m.dur < MIN_WARNING_SEC - 1e-6 || m.who.startsWith('NO OWNER'));
console.log(`\n## Red marks under ${MIN_WARNING_SEC} s or with no owner and no cause (${bad.length} of ${marks.size} kinds)\n`);
if (!bad.length) console.log('None.');
else { console.log('| Place | Tier | Owner or cause | Warning (s) | Kind | Times |\n|---|---|---|---|---|---|'); for (const m of bad) console.log(`| ${m.place} | ${m.tier} | ${m.who} | ${m.dur} | ${m.kind} | ${m.n} |`); }
if (process.env.ALLMARKS) { console.log('\n## Every red mark kind\n\n| Place | Tier | Owner or cause | Warning (s) | Kind | Times |\n|---|---|---|---|---|---|'); for (const m of marks.values()) console.log(`| ${m.place} | ${m.tier} | ${m.who} | ${m.dur} | ${m.kind} | ${m.n} |`); }
const short = [...casts.values()].filter((c) => c.dur < MIN_WARNING_SEC - 1e-6);
console.log(`\n## Cast bars under ${MIN_WARNING_SEC} s (${short.length} of ${casts.size} kinds)\n`);
if (!short.length) console.log('None.');
else { console.log('| Place | Foe | Rank | Cast | Length (s) | Times |\n|---|---|---|---|---|---|'); for (const c of short) console.log(`| ${c.place} | ${c.foe} | ${c.rank} | ${c.cast} | ${c.dur} | ${c.n} |`); }
const byMethod = new Map<string, number>();
for (const r of hits.values()) byMethod.set(r.by, (byMethod.get(r.by) ?? 0) + r.n);
console.log('\n## Hits per World method (all places)\n');
for (const [k, v] of [...byMethod].sort((x, y) => y[1] - x[1])) console.log(`- ${k}: ${v}`);
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify({ runs, hits: [...hits.values()], marks: [...marks.values()], casts: [...casts.values()] }, null, 1));
