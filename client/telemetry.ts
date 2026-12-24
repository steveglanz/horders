/**
 * The play event log (1.0 CP2, engineering queue item 4; spec docs/design/event-log.md, table in
 * supabase/migrations/0010_play_events.sql). Pillar 5: honestly made, so we learn what is too hard or
 * too long from real play, not only from bots.
 *
 * Anonymous: rows carry only the anonymous account the game already makes for cloud saves (client/cloud.ts),
 * plus a random id per app open. Nothing here reads a name, an email, a device id or a location, and the
 * game never waits for a send: events wait in a small queue (memory and localStorage, at most 200, oldest
 * dropped) and go out in batches every 30 s, at the end of a run and when the page goes to the background.
 * Offline they wait; a send the server refuses is dropped after 3 tries. Settings > "Play stats" Off clears
 * the queue and sends nothing. The privacy page (client/public/privacy.html) lists every event sent here:
 * a new event or field changes that page, the spec and the migration in the same PR.
 *
 * The sim stays pure: RunWatch only reads World state and events the client already gets, as the end screen does.
 */
import { cloud } from './cloud';
import { BUILD_ID } from './resume';
import { TALENTS } from '../sim/content/emberwright';
import { equippedItems, gearUpgrades, heroScore, type HeroProfile } from '../sim/hero';
import type { Item } from '../sim/content/items';
import type { ChestKind } from '../sim/content/chests';

/** Every event name the table takes (migration 0010's check; tests/telemetry.test.ts keeps them the same). */
export const EVENT_NAMES = [
  'app_open', 'tutorial_step', 'run_start', 'fight_end', 'run_end', 'draft_pick',
  'ability_option', 'system_seen', 'quit_mid_run', 'offer_viewed', 'purchase', 'session_end',
] as const;
export type PlayEventName = (typeof EVENT_NAMES)[number];

/** The `purchase` event's kinds (docs/design/event-log.md row 11). */
export type SealEventKind = 'broken' | 'restored' | 'pending' | 'refunded';

export interface QueuedEvent {
  event: PlayEventName;
  session: string;
  build: string;
  platform: 'web' | 'ios' | 'android';
  data: Record<string, unknown>;
  /** Sends the server refused (offline doesn't count). */
  tries?: number;
}

/** Sends one batch; null when it didn't get through. `offline` is true when the server couldn't be reached. */
export type Sender = (batch: QueuedEvent[], keepalive: boolean) => Promise<{ ok: boolean; offline: boolean }>;

export const MAX_QUEUE = 200;
export const BATCH = 50;
export const SEND_MS = 30_000;
export const TRIES = 3;
/** Hidden longer than this mid-delve counts as a quit (spec event 9). */
export const QUIT_AFTER_MS = 60_000;
/** Back after this long away is a new session (a new random id and an app_open). */
export const NEW_SESSION_MS = 30 * 60_000;

const QUEUE_KEY = 'horders.events.v1';
const OFF_KEY = 'horders.stats.v1';
const FIRST_KEY = 'horders.firstOpen.v1';

interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
function storage(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** A random v4-shaped uuid (the table's session column is a uuid). */
export function randomUuid(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const b = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** 'ios' or 'android' inside the store app (Capacitor), else 'web'. */
export function platformOf(g: unknown = globalThis): QueuedEvent['platform'] {
  const p = (g as { Capacitor?: { getPlatform?: () => string } }).Capacitor?.getPlatform?.();
  return p === 'ios' || p === 'android' ? p : 'web';
}

/** The queue: what is waiting to be sent, kept across page loads, capped, with the off switch. */
export class EventQueue {
  items: QueuedEvent[] = [];
  private sending = false;

  constructor(private send: Sender, private store: Store | null = storage(), readonly build = 'dev', readonly platform: QueuedEvent['platform'] = 'web') {
    this.session = randomUuid();
    try {
      const raw = store?.getItem(QUEUE_KEY);
      const v = raw ? (JSON.parse(raw) as QueuedEvent[]) : [];
      if (Array.isArray(v)) this.items = v.slice(-MAX_QUEUE);
    } catch {
      this.items = [];
    }
    if (!this.enabled) this.clear();
  }

  session: string;

  /** Settings > Play stats. On unless the player turned it off. */
  get enabled(): boolean {
    try {
      return this.store?.getItem(OFF_KEY) !== 'off';
    } catch {
      return true;
    }
  }

  set enabled(on: boolean) {
    try {
      if (on) this.store?.removeItem(OFF_KEY);
      else this.store?.setItem(OFF_KEY, 'off');
    } catch {
      // Blocked storage: the choice holds for this page load only.
    }
    if (!on) this.clear();
  }

  /** `as` sends the event for an earlier page's session and build (a late session_end, batch 3 step 6). */
  push(event: PlayEventName, data: Record<string, unknown> = {}, as?: { session: string; build: string }): void {
    if (!this.enabled) return;
    this.items.push({ event, session: as?.session ?? this.session, build: (as?.build ?? this.build).slice(0, 16), platform: this.platform, data });
    if (this.items.length > MAX_QUEUE) this.items.splice(0, this.items.length - MAX_QUEUE);
    this.persist();
  }

  clear(): void {
    this.items = [];
    try {
      this.store?.removeItem(QUEUE_KEY);
    } catch {
      // Nothing stored.
    }
  }

  /** Sends what is waiting, one batch of up to 50 at a time. Never throws. */
  async flush(keepalive = false): Promise<void> {
    if (this.sending || !this.enabled) return;
    this.sending = true;
    try {
      while (this.items.length) {
        const batch = this.items.slice(0, BATCH);
        let r: { ok: boolean; offline: boolean };
        try {
          r = await this.send(batch.map(({ tries: _t, ...e }) => e), keepalive);
        } catch {
          r = { ok: false, offline: true };
        }
        if (!this.enabled) return;
        if (r.ok) {
          this.items.splice(0, batch.length);
          this.persist();
          continue;
        }
        if (!r.offline) {
          for (const e of batch) e.tries = (e.tries ?? 0) + 1;
          this.items = this.items.filter((e) => (e.tries ?? 0) < TRIES);
          this.persist();
        }
        return;
      }
    } finally {
      this.sending = false;
    }
  }

  private persist(): void {
    try {
      if (this.items.length) this.store?.setItem(QUEUE_KEY, JSON.stringify(this.items));
      else this.store?.removeItem(QUEUE_KEY);
    } catch {
      // Full or blocked storage: the queue still lives in memory.
    }
  }
}

/** The slice of World that RunWatch reads (a fake in tests). */
export interface WatchedWorld {
  time: number;
  hallsOn: boolean;
  halls?: { packs: { enc: string; role: string; gate?: string; state: 'asleep' | 'awake' | 'cleared'; job?: { kind: string } }[] } | null;
  events: { type: string; index?: number; id?: string }[];
  /** Top ten step 13: the Dares the sim kept for this run (it drops them in the opening, a party, a key run...). */
  dares?: readonly string[];
  /** Top ten step 5: the run's Sealed Jar, or null when it had none. */
  jar?: { state: 'hidden' | 'sealed' | 'broken'; result?: string } | null;
  /** The hero's Sparks by id (Fusions are the ones with `fusion` parts). */
  talents?: Partial<Record<string, number>>;
}

/** A job room (top ten steps 4 and 11) as run_end logs it: its kind, seconds from its pack waking, and whether it was cleared. */
export interface JobLog { kind: string; secs: number; done: boolean }

export type FightKind = 'trash' | 'named' | 'boss';

/** A fight's kind as tools/matrix.ts counts it: C, D and E packs and named gates are named fights. */
export function packKind(p: { role: string; gate?: string }): FightKind {
  return p.gate === 'named' || p.role === 'C' || p.role === 'D' || p.role === 'E' ? 'named' : 'trash';
}

/** Follows one delve's fights: emits fight_end when a pack or arena fight is cleared, and the fight it was lost in. */
export class RunWatch {
  private woke: number[] = [];
  private arena: { at: number; enc: string; named: boolean } | null = null;
  bossAt = -1;
  /** Fights finished so far (the quit event's `fight`). */
  fights = 0;
  /** The job room, once its pack woke (only one per delve). */
  job: JobLog | null = null;

  constructor(readonly run: string, private emit: (e: PlayEventName, data: Record<string, unknown>) => void) {}

  /** After each sim step the client draws. */
  watch(w: WatchedWorld): void {
    for (const ev of w.events) {
      if (ev.type === 'bossSpawn' && this.bossAt < 0) this.bossAt = w.time;
      if (w.hallsOn || this.bossAt >= 0) continue;
      if (ev.type === 'encounterStart') this.arena = { at: w.time, enc: ev.id ?? '', named: false };
      else if (ev.type === 'namedSpawn' && this.arena) this.arena.named = true;
      else if (ev.type === 'encounterClear' && this.arena) {
        if (this.arena.enc !== 'shrine') this.fight(this.arena.named ? 'named' : 'trash', this.arena.enc, w.time - this.arena.at, true);
        this.arena = null;
      }
    }
    if (!w.hallsOn || !w.halls) return;
    w.halls.packs.forEach((p, k) => {
      if (p.state === 'awake' && this.woke[k] === undefined) this.woke[k] = w.time;
      if (p.state === 'cleared' && this.woke[k] !== undefined && this.woke[k] >= 0) {
        if (p.job) this.job = { kind: p.job.kind, secs: secs1(w.time - this.woke[k]), done: true };
        if (p.enc !== 'shrine') this.fight(packKind(p), p.enc, w.time - this.woke[k], true);
        this.woke[k] = -1;
      }
    });
  }

  /** The job room at the run's end: cleared, or still awake (lost or left in it). Null when its pack never woke. */
  jobAt(w: WatchedWorld): JobLog | null {
    if (this.job) return this.job;
    const k = w.halls?.packs.findIndex((p, i) => p.job && (this.woke[i] ?? -1) >= 0) ?? -1;
    return k >= 0 ? { kind: w.halls!.packs[k].job!.kind, secs: secs1(w.time - this.woke[k]), done: false } : null;
  }

  /** The run ended: the boss fight on a win, or the fight it was lost in. */
  end(w: WatchedWorld, won: boolean): void {
    if (this.bossAt >= 0) { this.fight('boss', 'boss', w.time - this.bossAt, won); return; }
    if (won) return;
    if (this.arena) { this.fight(this.arena.named ? 'named' : 'trash', this.arena.enc, w.time - this.arena.at, false); return; }
    const k = w.halls?.packs.findIndex((p, i) => p.state === 'awake' && (this.woke[i] ?? -1) >= 0) ?? -1;
    if (k >= 0) { const p = w.halls!.packs[k]; this.fight(packKind(p), p.enc, w.time - this.woke[k], false); }
  }

  private fight(kind: FightKind, enc: string, secs: number, won: boolean): void {
    this.fights++;
    this.emit('fight_end', { run: this.run, kind, enc, secs: secs1(secs), won });
  }
}

/** Seconds to one decimal. */
function secs1(s: number): number {
  return Math.round(s * 10) / 10;
}

/** The Fusions (top ten steps 2-3) among a hero's Sparks, in the order taken. */
export function fusionsOf(talents: Partial<Record<string, number>> | undefined): string[] {
  return Object.keys(talents ?? {}).filter((id) => (talents![id] ?? 0) > 0 && !!TALENTS[id as keyof typeof TALENTS]?.fusion);
}

/** The Sealed Jar for run_end: what it broke into, 'sealed' when the hero reached it and left it, none when never reached. */
export function jarOf(jar: WatchedWorld['jar']): string | undefined {
  if (!jar || jar.state === 'hidden') return undefined;
  return jar.result ?? 'sealed';
}

/**
 * The Deeper Door (top ten step 6) on run_end: 'offered' (the card showed and the page went away before a choice),
 * 'left', 'taken' (went in and the page went away in the room), 'won' or 'lost'.
 */
export type DeeperLog = 'offered' | 'left' | 'taken' | 'won' | 'lost';

/** Batch 17 step 8: each worn piece's score for its hero (heroScore), taken before a run is banked, for `beatWorn`. */
export function wornScores(hero: HeroProfile): Map<string, number> {
  return new Map(equippedItems(hero).map((i) => [i.id, heroScore(hero, i)]));
}

/**
 * Batch 17 step 8: whether anything a run won beat what was worn when it started, as tools/keyups.ts counts it: a piece
 * the end screen calls better (gearUpgrades), one already put on (by the run, or into an empty slot), or a worn Treasure
 * a copy raised. `before` is wornScores from before applyRun; `items` are the pieces that came home.
 */
export function beatWorn(before: Map<string, number>, hero: HeroProfile, items: Item[]): boolean {
  return gearUpgrades(hero, items).length > 0 || equippedItems(hero).some((i) => heroScore(hero, i) > (before.get(i.id) ?? -Infinity));
}

/** What run_end can add (main.ts passes these). */
export interface RunEnd {
  won: boolean; fights: number; level: number; cause?: string; embers: number; opening: boolean; quit?: boolean; blueprint?: string;
  /** The Deeper Door's card shows after this run: run_end waits for the choice (deeper, deeperEnd). */
  deeper?: boolean;
  /** Boss Rush: each felled leg's seconds. */
  legs?: number[];
  /** Batch 17 step 8: the won delve's chest (wooden, iron, gilded, hoard). */
  chest?: ChestKind;
  /** Batch 17 step 8: whether the gear won beat what was worn (beatWorn); left out when the run brought no gear home. */
  better?: boolean;
}

export interface RunStart {
  dungeon: string; tier: number; cls: string; heroes: number; bots: number;
  mode: 'delve' | 'quick' | 'daily' | 'keys' | 'rush'; omens: string[]; opening: boolean;
  /** Batch 17 step 8: a Key run's level, and whether it was picked under the hero's own Key there. */
  key?: number; keyLower?: boolean;
  /** Batch 17 step 8: Delver's Craft ranks bought (0-5). */
  craft?: number;
}

/**
 * Crash and error counts (roadmap batch 3 step 6; Checkpoint 7 needs 99.5%+ crash-free sessions). Counted per session and
 * sent inside session_end's `data` (event names are fixed by migration 0010; `data` is free, so no migration):
 * - `error`: an uncaught error (window 'error'); `rejection`: an unhandled promise rejection;
 * - `glLost`: a WebGL context lost (the 3D view goes black); `stall`: a frame over STALL_MS while the page is in front.
 * The first ERROR_SAMPLES different ones keep a trimmed message (`m`, web addresses cut to the file name), the place
 * (`p`: the delve's dungeon, or 'hub') and for errors the file and line (`f`). Counts go out with each session_end and
 * start again from zero, so a session's total is the sum over its session_end rows.
 * The state is kept in localStorage too: a page that dies without being hidden (a hard crash, the phone killing it) has
 * its counts sent at the next open as a late session_end for that session and build, with `gone: true`.
 */
export const ERROR_KINDS = ['error', 'rejection', 'glLost', 'stall'] as const;
export type ErrorKind = (typeof ERROR_KINDS)[number];
/** A frame longer than this, with the page in front, is a stall. */
export const STALL_MS = 2000;
export const ERROR_SAMPLES = 3;
export const ERROR_MSG = 80;
const ERRORS_KEY = 'horders.errors.v1';
/**
 * Batch 11 step 7: the last RECENT_ERRORS errors and the last delve's place and tier, kept on this device only for
 * Settings > Copy bug report (client/bugreport.ts). Never sent; Delete my account and Play stats Off clear them.
 */
const RECENT_KEY = 'horders.recentErrors.v1';
const LAST_DELVE_KEY = 'horders.lastDelve.v1';
/** Batch 17 step 8: Refires bought since the last logged delve, kept over a page load; the next run_start sends and clears it. */
const REFIRES_KEY = 'horders.refires.v1';
export const RECENT_ERRORS = 5;
export interface RecentError { k: ErrorKind; m: string; p: string; f?: string; at: number }
export interface LastDelve { dungeon: string; tier: number; mode: string; at: number }

export interface ErrorSample { k: ErrorKind; m: string; p: string; f?: string }
export type ErrorLog = Partial<Record<ErrorKind, number>> & { first: ErrorSample[] };
/** What localStorage keeps for the live page: its session and build, whether it is in front, and its unsent counts. */
interface ErrorState { s: string; b: string; open: boolean; e?: ErrorLog }

/** An error's message for the log: one line, web addresses cut to their file name, at most ERROR_MSG characters. */
export function trimMessage(m: unknown): string {
  let s: string;
  try {
    s = m instanceof Error ? `${m.name}: ${m.message}` : typeof m === 'string' ? m : JSON.stringify(m) ?? String(m);
  } catch {
    s = String(m);
  }
  return s
    .replace(/\b(?:https?|blob|file|capacitor):\/\/[^\s)'"]*/g, (u) => u.split(/[?#]/)[0].split('/').pop() || 'url')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, ERROR_MSG);
}

/** A script position for the log: file name (no path or query), line and column. */
export function whereOf(file: string | undefined, line?: number, col?: number): string | undefined {
  if (!file) return undefined;
  const f = file.split(/[?#]/)[0].split('/').pop() || file;
  return `${f.slice(0, 40)}${line ? `:${line}` : ''}${col ? `:${col}` : ''}`;
}

/** Benign browser noise that isn't the game failing. */
export function ignoredError(message: string): boolean {
  return /^ResizeObserver loop/.test(message);
}

/**
 * The game's one telemetry object: the queue, the session, and the live run. main.ts wires it to the page
 * (install), GameScene feeds it sim events (watch, pick), the hub its ability options.
 */
export class Telemetry {
  readonly queue: EventQueue;
  private run: RunWatch | null = null;
  private sessionAt = Date.now();
  private hiddenAt = 0;
  private runs = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  /** run_start waits for the first sim step, so `dares` is what the World kept (it drops them outside a solo delve). */
  private starting: Record<string, unknown> | null = null;
  /** run_end of a won delve whose Deeper Door card is up: sent once the choice is known, or the page goes away. */
  private held: { data: Record<string, unknown>; at: number } | null = null;
  /** Batch 3 step 6: this session's errors since its last session_end, and the live delve's place. */
  errors: ErrorLog = { first: [] };
  private runPlace: string | null = null;
  private front = true;

  constructor(send: Sender, private store: Store | null = storage(), build = 'dev', platform: QueuedEvent['platform'] = 'web', private now = () => Date.now()) {
    this.queue = new EventQueue(send, store, build, platform);
    this.sessionAt = now();
  }

  get enabled(): boolean { return this.queue.enabled; }
  set enabled(on: boolean) {
    this.queue.enabled = on;
    if (!on) this.forgetErrors();
  }

  /** Off, or Delete my account: the error counts kept on this device go too. */
  forgetErrors(): void {
    this.errors = { first: [] };
    try {
      this.store?.removeItem(ERRORS_KEY);
      this.store?.removeItem(RECENT_KEY);
      this.store?.removeItem(LAST_DELVE_KEY);
      this.store?.removeItem(REFIRES_KEY);
    } catch {
      // Nothing stored.
    }
  }

  /** The live run's id, or null between runs. */
  get runId(): string | null { return this.run?.run ?? null; }

  track(event: PlayEventName, data: Record<string, unknown> = {}): void {
    if (this.starting) { const d = this.starting; this.starting = null; this.queue.push('run_start', d); }
    this.queue.push(event, data);
  }

  /** Seconds since this device first opened the game (tutorial_step's `secs`). */
  sinceFirstOpen(): number {
    try {
      const t = Number(this.store?.getItem(FIRST_KEY));
      return t > 0 ? Math.round((this.now() - t) / 1000) : 0;
    } catch {
      return 0;
    }
  }

  appOpen(view: 'portrait' | 'landscape', renderer: '3d' | '2d'): void {
    this.recover();
    let first = false;
    try {
      if (!this.store?.getItem(FIRST_KEY)) { first = true; this.store?.setItem(FIRST_KEY, String(this.now())); }
    } catch {
      // Blocked storage: every open looks like a first one, which the session id makes plain.
    }
    this.track('app_open', { first, view, renderer });
    this.front = true;
    this.keepErrors();
  }

  /** Where an error happened: the live delve's dungeon, or 'hub' between delves. */
  get place(): string {
    return this.runPlace ?? 'hub';
  }

  /** Counts one error (batch 3 step 6). `message` is trimmed here; `where` is a script position (whereOf). */
  error(kind: ErrorKind, message: unknown, where?: string): void {
    const m = trimMessage(message);
    if (ignoredError(m)) return;
    const e = this.errors;
    e[kind] = (e[kind] ?? 0) + 1;
    if (e.first.length < ERROR_SAMPLES && !e.first.some((x) => x.k === kind && x.m === m)) {
      e.first.push({ k: kind, m, p: this.place, ...(where ? { f: where } : {}) });
    }
    this.keepErrors();
    this.keepRecent({ k: kind, m, p: this.place, ...(where ? { f: where } : {}), at: this.now() });
  }

  /** Batch 11 step 7: the last RECENT_ERRORS errors on this device, oldest first (for the bug report only). */
  recentErrors(): RecentError[] {
    try {
      const v = JSON.parse(this.store?.getItem(RECENT_KEY) ?? '[]') as unknown;
      return Array.isArray(v) ? v.filter((x): x is RecentError => !!x && typeof x.m === 'string' && typeof x.at === 'number').slice(-RECENT_ERRORS) : [];
    } catch {
      return [];
    }
  }

  private keepRecent(r: RecentError): void {
    try {
      this.store?.setItem(RECENT_KEY, JSON.stringify([...this.recentErrors(), r].slice(-RECENT_ERRORS)));
    } catch {
      // Blocked storage: the report says no errors kept.
    }
  }

  /** Batch 11 step 7: the place and tier of the last delve started on this device (for the bug report only). */
  lastDelve(): LastDelve | null {
    try {
      const v = JSON.parse(this.store?.getItem(LAST_DELVE_KEY) ?? 'null') as LastDelve | null;
      return v && typeof v.dungeon === 'string' && typeof v.tier === 'number' ? v : null;
    } catch {
      return null;
    }
  }

  /** The counts for session_end's `data`, or none when nothing went wrong. */
  private errorData(e: ErrorLog = this.errors): Record<string, unknown> {
    return ERROR_KINDS.some((k) => e[k]) ? { errors: e } : {};
  }

  private keepErrors(): void {
    if (!this.enabled) return;
    const st: ErrorState = { s: this.queue.session, b: this.queue.build, open: this.front, ...(this.errorData().errors ? { e: this.errors } : {}) };
    try {
      this.store?.setItem(ERRORS_KEY, JSON.stringify(st));
    } catch {
      // Blocked storage: the counts still go out with this page's session_end.
    }
  }

  /** At app open: an earlier page that never sent its last session_end (it died in front, or had unsent counts). */
  private recover(): void {
    let st: ErrorState | null = null;
    try {
      st = JSON.parse(this.store?.getItem(ERRORS_KEY) ?? 'null') as ErrorState | null;
    } catch {
      st = null;
    }
    if (!st || typeof st.s !== 'string' || st.s === this.queue.session) return;
    if (st.open || st.e) {
      this.queue.push('session_end', { late: true, ...(st.open ? { gone: true } : {}), ...(st.e ? this.errorData(st.e) : {}) }, { session: st.s, build: String(st.b ?? '') || 'dev' });
    }
    try {
      this.store?.removeItem(ERRORS_KEY);
    } catch {
      // Nothing stored.
    }
  }

  tutorial(step: string): void {
    this.track('tutorial_step', { step, secs: this.sinceFirstOpen() });
  }

  /**
   * Batch 10 step 5: the First Seal through the store (client/seal.ts). `kind`: broken (bought, or a purchase that was
   * waiting went through), restored (an earlier purchase found by Restore or a check), pending (the store is waiting:
   * Ask to Buy, a pending payment), refunded (the server re-sealed it). No price, no store ids. Checkpoint 8's buy rate
   * counts `broken` (tools/weeklyreport.ts section 7).
   */
  seal(kind: SealEventKind): void {
    this.track('purchase', { kind });
  }

  /** Batch 17 step 8: a Refire was bought at the Forge (hub.ts); counted until the next run_start. */
  refired(): void {
    if (!this.enabled) return;
    try {
      this.store?.setItem(REFIRES_KEY, String(this.refires() + 1));
    } catch {
      // Blocked storage: not counted.
    }
  }

  private refires(): number {
    try {
      return Math.max(0, Math.floor(Number(this.store?.getItem(REFIRES_KEY)) || 0));
    } catch {
      return 0;
    }
  }

  startRun(r: RunStart): void {
    this.release();
    const run = randomUuid();
    this.run = new RunWatch(run, (e, d) => this.track(e, d));
    this.runs++;
    this.runPlace = r.dungeon;
    try {
      this.store?.setItem(LAST_DELVE_KEY, JSON.stringify({ dungeon: r.dungeon, tier: r.tier, mode: r.opening ? 'opening' : r.mode, at: this.now() } satisfies LastDelve));
    } catch {
      // Blocked storage: the report says no delve yet.
    }
    const refires = this.refires();
    try {
      this.store?.removeItem(REFIRES_KEY);
    } catch {
      // Blocked storage: nothing was counted.
    }
    if (r.opening) this.tutorial('opening_start');
    this.starting = { run, dungeon: r.dungeon, tier: r.tier, cls: r.cls, party: { heroes: r.heroes, bots: r.bots }, mode: r.mode, omens: r.omens,
      ...(r.key ? { key: r.key, ...(r.keyLower ? { keyLower: true } : {}) } : {}),
      ...(r.craft === undefined ? {} : { craft: r.craft }), ...(refires ? { refires } : {}),
    };
  }

  watch(w: WatchedWorld): void {
    if (this.starting) {
      // Straight to the queue: track() sends a waiting run_start first, so going through it logged every delve's start twice.
      const start = this.starting;
      this.starting = null;
      if (w.dares?.length) start.dares = [...w.dares];
      this.queue.push('run_start', start);
    }
    this.run?.watch(w);
  }

  pick(offered: string[], picked: string | undefined): void {
    if (!this.run || !picked) return;
    this.track('draft_pick', { run: this.run.run, picked, offered });
  }

  /**
   * The delve ended (won, lost, or left with Leave delve). `blueprint`: the Blueprint it found (1.0 CP4), only when one was.
   * The new systems' fields (Batch step 3) are there only when the run had them: `jar`, `job`, `fusions`, `legs`, `deeper`.
   */
  endRun(w: WatchedWorld, r: RunEnd): void {
    const run = this.run;
    if (!run) return;
    this.run = null;
    this.runPlace = null;
    if (r.quit) this.track('quit_mid_run', { run: run.run, secs: Math.round(w.time), fight: run.fights });
    else run.end(w, r.won);
    const jar = jarOf(w.jar);
    const job = run.jobAt(w);
    const fusions = fusionsOf(w.talents);
    const data: Record<string, unknown> = {
      run: run.run, won: r.won, secs: Math.round(w.time), fights: r.fights, level: r.level, ...(r.won || !r.cause ? {} : { cause: r.cause }), embers: r.embers,
      ...(r.blueprint ? { blueprint: r.blueprint } : {}),
      ...(r.chest ? { chest: r.chest } : {}),
      ...(r.better === undefined ? {} : { better: r.better }),
      ...(jar ? { jar } : {}),
      ...(job ? { job } : {}),
      ...(fusions.length ? { fusions } : {}),
      ...(r.legs?.length ? { legs: r.legs.map(secs1) } : {}),
    };
    if (r.opening && r.won) this.tutorial('opening_home');
    if (r.deeper && r.won && !r.quit) {
      // Waits for the Deeper Door's choice (deeper, deeperEnd); a new run or the page going away sends it as it stands.
      this.held = { data: { ...data, deeper: 'offered' satisfies DeeperLog }, at: w.time };
      return;
    }
    this.track('run_end', data);
    void this.queue.flush();
  }

  /** The Deeper Door's card was answered: 'left' sends run_end now; 'taken' waits for the room (deeperEnd). */
  deeper(choice: 'left' | 'taken', w?: WatchedWorld): void {
    if (!this.held) return;
    this.held.data.deeper = choice satisfies DeeperLog;
    if (w) this.held.at = w.time;
    if (choice === 'left') this.release();
  }

  /** The Deeper Door's room is over: run_end goes with the result and the room's seconds. */
  deeperEnd(w: WatchedWorld, won: boolean): void {
    if (!this.held) return;
    this.held.data.deeper = (won ? 'won' : 'lost') satisfies DeeperLog;
    this.held.data.deeperSecs = secs1(Math.max(0, w.time - this.held.at));
    this.release();
  }

  /** Sends a run_end that was waiting on the Deeper Door, as it stands. */
  private release(): void {
    const h = this.held;
    if (!h) return;
    this.held = null;
    this.track('run_end', h.data);
    void this.queue.flush();
  }

  /** The page went to the background. `secs` is the delve's sim time, when one is live. */
  hidden(liveSecs?: number): void {
    this.release();
    this.hiddenAt = this.now();
    this.track('session_end', { secs: Math.round((this.now() - this.sessionAt) / 1000), runs: this.runs, ...this.errorData() });
    this.errors = { first: [] };
    this.front = false;
    this.keepErrors();
    // A delve left in the background: kept aside, sent as a quit only if the page stays away a minute.
    if (this.run && liveSecs !== undefined) this.pendingQuit = { run: this.run.run, secs: Math.round(liveSecs), fight: this.run.fights };
    void this.queue.flush(true);
  }

  private pendingQuit: { run: string; secs: number; fight: number } | null = null;

  /** Back in front. Away a minute mid-delve is a quit; away half an hour is a new session. */
  shown(view: 'portrait' | 'landscape', renderer: '3d' | '2d'): void {
    if (!this.hiddenAt) return;
    const away = this.now() - this.hiddenAt;
    this.hiddenAt = 0;
    this.front = true;
    if (this.pendingQuit && away >= QUIT_AFTER_MS) this.track('quit_mid_run', this.pendingQuit);
    this.pendingQuit = null;
    if (away >= NEW_SESSION_MS) {
      this.queue.session = randomUuid();
      this.sessionAt = this.now();
      this.runs = 0;
      this.appOpen(view, renderer);
    }
    this.keepErrors();
  }

  /** The page is closing (pagehide): a live delve counts as quit now. */
  closing(liveSecs?: number): void {
    this.release();
    if (this.run && liveSecs !== undefined && !this.pendingQuit) this.track('quit_mid_run', { run: this.run.run, secs: Math.round(liveSecs), fight: this.run.fights });
    else if (this.pendingQuit) this.track('quit_mid_run', this.pendingQuit);
    this.pendingQuit = null;
    void this.queue.flush(true);
  }

  /** Sends every 30 s while the page is open. */
  startTimer(): void {
    if (this.timer) return;
    this.timer = setInterval(() => void this.queue.flush(), SEND_MS);
  }
}

/** The page as watchErrors sees it (a fake in tests). */
export interface ErrorPage {
  addEventListener(type: string, fn: (e: never) => void, capture?: boolean): void;
  requestAnimationFrame(fn: (t: number) => void): unknown;
  /** True while the page is in front. */
  visible(): boolean;
}

/**
 * Wires the page's error events and a frame watch to tel.error (batch 3 step 6). A gap between two frames over
 * STALL_MS counts as a stall only when the page stayed in front the whole time (a hidden tab stops its frames).
 */
export function watchErrors(tel: Telemetry, page: ErrorPage): void {
  page.addEventListener('error', (e: ErrorEvent) => {
    // Only script errors: a failed image or sound load fires 'error' on its element, which has no message.
    if (!(e && typeof e.message === 'string' && e.message)) return;
    tel.error('error', e.error instanceof Error ? e.error : e.message, whereOf(e.filename, e.lineno, e.colno));
  });
  page.addEventListener('unhandledrejection', (e: PromiseRejectionEvent) => tel.error('rejection', e?.reason));
  // webglcontextlost doesn't bubble; a capture listener on the window still sees it on any canvas in the page.
  page.addEventListener('webglcontextlost', () => tel.error('glLost', 'WebGL context lost'), true);
  let last = -1;
  let flipped = false;
  page.addEventListener('visibilitychange', () => { flipped = true; });
  const frame = (t: number) => {
    if (last >= 0 && !flipped && page.visible() && t - last > STALL_MS) tel.error('stall', `frame ${Math.round(t - last)} ms`);
    last = t;
    flipped = false;
    page.requestAnimationFrame(frame);
  };
  page.requestAnimationFrame(frame);
}

// The game's instance: sends through the anonymous cloud account (client/cloud.ts).
export const telemetry = new Telemetry((batch, keepalive) => cloud.logEvents(batch, keepalive), storage(), BUILD_ID, platformOf());
