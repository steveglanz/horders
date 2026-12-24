/**
 * Quick Delve server check (1.0 CP6, docs/design/quick-delve.md "Leaderboard"): a time goes on the daily board only
 * after the server has played the run again from its inputs and seen the same win.
 *
 * The client sends what pause/resume already keeps (sim/runlog.ts): the run's WorldOptions and its input log. This
 * file is pure and shared: the client builds the claim with it, and the Supabase Edge Function
 * (supabase/functions/quick-delve) runs checkQuickDelve on it. The sim is deterministic on every engine only because
 * it uses sim/dmath.ts, never Math.sin and friends.
 *
 * What it proves: someone played today's run, with these inputs, to a win in this time. What it can't prove: that the
 * hero's gear and talents were earned, since saves live on the player's device. It does check they look like a real
 * hero's (item levels, counts) so a made-up god hero is refused.
 */
import { BOUNTY_DUNGEON_IDS } from './content/dungeon';
import { bountyFor } from './content/bounty';
import { CLASS_IDS } from './content/classes';
import { SLOTS, STATS } from './content/items';
import { heroMaxLevel } from './hero';
import { MAX_TIER } from './content/scaling';
import { weekOf } from './content/omens';
import { replayRun, type RunOp } from './runlog';
import { World, type WorldOptions } from './world';

export const QUICK_CHECK = {
  /** Same as the board (migration 0006): 40 s to 30 min. */
  minSeconds: 40,
  maxSeconds: 1800,
  /** The replay stops here even if the run hasn't ended (30 min of ticks at 30 a second, plus slack). */
  maxTicks: 1800 * 30 + 300,
  /** Ops in a log: one per input change. A 30 min run that changes input every tick is 54,000. */
  maxOps: 60000,
  /** Highest item level: drops reach hero level + tier + 2 and the Forge a few more (forge.ts); kept loose. */
  maxIlvl: 80,
  /** A stat can be up to 1.6 x perLevel x (ilvl + 5) (makeItem, forge.ts); this allows twice that, for old saves. */
  statSlack: 3.2,
  /**
   * Security batch S step 8: the biggest claim body the quick-delve function reads, in bytes (it was 4 MB). The longest
   * claim a real run can send is a full 30 min run whose stick changes every tick: one op per tick, each at most
   * `[1,-1.23,-1.23,255],` (20 bytes), plus the run's options (a whole hero: gear, Blueprints, looks; well under 64 KB).
   * Measured 18 Dec 2026 with the bot on 45 Quick Delves (3 days, tiers 1/7/14, every class): at most 244 KB (a 976 s
   * run), 16 bytes an op, an op every ~2 ticks. Twice that would refuse a phone player whose stick moves every tick for
   * 16+ min, so the cap is the hard bound instead (~1.1 MB, a quarter of before).
   */
  maxBody: (1800 * 30 + 300) * 20 + 64 * 1024,
};

/** What the client posts. */
export interface QuickClaim {
  /** SIM_HASH of the build that played the run; the server only replays its own sim. */
  sim: string;
  opts: WorldOptions;
  ops: RunOp[];
  /** The time the player saw (summary.time), in seconds. */
  seconds: number;
  name?: string;
}

export type QuickReason =
  | 'bad_input' | 'wrong_build' | 'not_today' | 'not_the_quick_delve' | 'odd_hero' | 'too_long' | 'did_not_win' | 'time_differs';

export type QuickResult =
  | { ok: true; day: number; tier: number; dungeon: string; cls: string; seconds: number }
  | { ok: false; reason: QuickReason };

const OK_KEYS = new Set<keyof WorldOptions>([
  'seed', 'heroName', 'gear', 'passives', 'heroLevel', 'nextItemId', 'route', 'tier', 'cls', 'stance', 'alt', 'alts',
  'blueprints', 'trick', 'unlockLevel', 'week', 'day', 'omens', 'bossOmen', 'worldBoss', 'dungeon', 'grit', 'firstClear',
  'runsDone', 'bounty', 'halls', 'stress', 'invulnerable', 'firstDelve', 'looks',
]);

const sameList = (a: unknown, b: readonly unknown[]) =>
  Array.isArray(a) && a.length === b.length && a.every((v, i) => v === b[i]);

/**
 * The options the server replays with: the claim's own, after checking they are today's Quick Delve for its tier and a
 * plain solo run (no god mode, no party, no bots). Returns a reason instead when they aren't.
 */
export function quickOpts(opts: WorldOptions, today: number): WorldOptions | QuickReason {
  if (!opts || typeof opts !== 'object') return 'bad_input';
  for (const k of Object.keys(opts)) if (!OK_KEYS.has(k as keyof WorldOptions)) return 'not_the_quick_delve';
  const day = opts.bounty;
  if (typeof day !== 'number' || !Number.isInteger(day)) return 'not_the_quick_delve';
  // Today's run, or yesterday's for a run that started just before midnight UTC (submit_bounty allows 30 minutes).
  if (day !== today && day !== today - 1) return 'not_today';
  const tier = opts.tier;
  if (typeof tier !== 'number' || !Number.isInteger(tier) || tier < 1 || tier > MAX_TIER) return 'bad_input';
  const b = bountyFor(day, tier + 1);
  if (opts.seed !== b.seed || opts.dungeon !== b.dungeon || opts.tier !== b.tier || !sameList(opts.route, b.route)
    || !sameList(opts.omens, [b.twist]) || !BOUNTY_DUNGEON_IDS.includes(b.dungeon)) return 'not_the_quick_delve';
  // The world boss Omen is left out of the Quick Delve (World), so every player gets the same run.
  if (opts.bossOmen !== undefined) return 'not_the_quick_delve';
  if (opts.grit !== 0 || opts.halls !== true || opts.stress || opts.invulnerable || opts.firstDelve) return 'not_the_quick_delve';
  if (opts.day !== undefined && opts.day !== day) return 'not_the_quick_delve';
  if (opts.week !== undefined && opts.week !== weekOf(day * 86400000)) return 'not_the_quick_delve';
  if (!CLASS_IDS.includes(opts.cls as never)) return 'bad_input';
  const gear = opts.gear ?? [];
  if (!Array.isArray(gear) || gear.length > SLOTS.length) return 'odd_hero';
  for (const it of gear) {
    if (!it || typeof it.ilvl !== 'number' || !Number.isInteger(it.ilvl) || it.ilvl < 1 || it.ilvl > QUICK_CHECK.maxIlvl || !Array.isArray(it.stats)) return 'odd_hero';
    for (const st of it.stats) {
      const def = st && STATS[st.stat];
      if (!def || typeof st.value !== 'number' || !Number.isFinite(st.value) || st.value < 0
        || st.value > def.perLevel * (it.ilvl + 5) * QUICK_CHECK.statSlack + 0.1) return 'odd_hero';
    }
  }
  const lvl = opts.heroLevel ?? 1;
  if (!Number.isInteger(lvl) || lvl < 1 || lvl > heroMaxLevel()) return 'odd_hero';
  if (opts.unlockLevel !== undefined && opts.unlockLevel > lvl) return 'odd_hero';
  const spent = Object.values(opts.passives ?? {}).reduce((n: number, v) => n + (typeof v === 'number' ? v : NaN), 0);
  if (!(spent >= 0 && spent <= lvl - 1)) return 'odd_hero';
  return { ...opts, invulnerable: false, stress: false, party: undefined, partySize: undefined, fillBots: undefined, heat: undefined, keyLevel: undefined, firstDelve: false } as WorldOptions;
}

function opsOk(ops: unknown): ops is RunOp[] {
  if (!Array.isArray(ops) || ops.length > QUICK_CHECK.maxOps) return false;
  for (const o of ops) {
    if (!Array.isArray(o) || !o.every((v) => typeof v === 'number' && Number.isFinite(v))) return false;
    if (o[0] < 0 ? o.length !== 3 || o[0] !== -1 : o.length !== 4 || !Number.isInteger(o[0]) || o[0] > QUICK_CHECK.maxTicks
      || Math.abs(o[1]) > 1.5 || Math.abs(o[2]) > 1.5 || !Number.isInteger(o[3]) || o[3] < 0 || o[3] > 255) return false;
  }
  return true;
}

/**
 * Everything the check can say without playing the run (cheap): the build, the time, the log's shape and length, and
 * that the options are today's Quick Delve. Returns the options to replay with, or why the claim is refused. The
 * quick-delve function runs this before its one-claim-a-minute gate (security batch S step 8), so junk never costs a
 * player's minute or a replay.
 */
export function quickPrecheck(claim: QuickClaim, today: number, simHash: string): WorldOptions | QuickReason {
  if (!claim || typeof claim !== 'object') return 'bad_input';
  if (claim.sim !== simHash) return 'wrong_build';
  if (typeof claim.seconds !== 'number' || !(claim.seconds >= QUICK_CHECK.minSeconds && claim.seconds <= QUICK_CHECK.maxSeconds)) return 'bad_input';
  if (!opsOk(claim.ops)) return 'bad_input';
  const opts = quickOpts(claim.opts, today);
  if (typeof opts === 'string') return opts;
  let ticks = 0;
  for (const o of claim.ops) if (o[0] > 0) ticks += o[0];
  if (ticks > QUICK_CHECK.maxTicks) return 'too_long';
  return opts;
}

/** The server's check: replay the claim and say whether it is the win it says it is. */
export function checkQuickDelve(claim: QuickClaim, today: number, simHash: string): QuickResult {
  const opts = quickPrecheck(claim, today, simHash);
  if (typeof opts === 'string') return { ok: false, reason: opts };
  return replayQuickDelve(claim, opts);
}

/** The expensive half: play the run again with the prechecked options and compare the end with the claim. */
export function replayQuickDelve(claim: QuickClaim, opts: WorldOptions): QuickResult {
  const w = new World(opts);
  replayRun(w, claim.ops, { op: 0, done: 0 });
  if (w.state !== 'ended' || !w.victory) return { ok: false, reason: 'did_not_win' };
  // The replayed clock must be the clock the player saw (to the tick).
  if (Math.abs(w.time - claim.seconds) > 1e-6) return { ok: false, reason: 'time_differs' };
  return { ok: true, day: opts.bounty!, tier: opts.tier!, dungeon: opts.dungeon!, cls: opts.cls!, seconds: Math.floor(w.time) };
}
