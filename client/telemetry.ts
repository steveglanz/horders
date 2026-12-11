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

/** Every event name the table takes (migration 0010's check; tests/telemetry.test.ts keeps them the same). */
export const EVENT_NAMES = [
  'app_open', 'tutorial_step', 'run_start', 'fight_end', 'run_end', 'draft_pick',
  'ability_option', 'system_seen', 'quit_mid_run', 'offer_viewed', 'purchase', 'session_end',
] as const;
export type PlayEventName = (typeof EVENT_NAMES)[number];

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

  push(event: PlayEventName, data: Record<string, unknown> = {}): void {
    if (!this.enabled) return;
    this.items.push({ event, session: this.session, build: this.build.slice(0, 16), platform: this.platform, data });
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
  halls?: { packs: { enc: string; role: string; gate?: string; state: 'asleep' | 'awake' | 'cleared' }[] } | null;
  events: { type: string; index?: number; id?: string }[];
}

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
        if (p.enc !== 'shrine') this.fight(packKind(p), p.enc, w.time - this.woke[k], true);
        this.woke[k] = -1;
      }
    });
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
    this.emit('fight_end', { run: this.run, kind, enc, secs: Math.round(secs * 10) / 10, won });
  }
}

export interface RunStart {
  dungeon: string; tier: number; cls: string; heroes: number; bots: number;
  mode: 'delve' | 'quick' | 'daily' | 'keys' | 'rush'; omens: string[]; opening: boolean;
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

  constructor(send: Sender, private store: Store | null = storage(), build = 'dev', platform: QueuedEvent['platform'] = 'web', private now = () => Date.now()) {
    this.queue = new EventQueue(send, store, build, platform);
    this.sessionAt = now();
  }

  get enabled(): boolean { return this.queue.enabled; }
  set enabled(on: boolean) { this.queue.enabled = on; }

  /** The live run's id, or null between runs. */
  get runId(): string | null { return this.run?.run ?? null; }

  track(event: PlayEventName, data: Record<string, unknown> = {}): void {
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
    let first = false;
    try {
      if (!this.store?.getItem(FIRST_KEY)) { first = true; this.store?.setItem(FIRST_KEY, String(this.now())); }
    } catch {
      // Blocked storage: every open looks like a first one, which the session id makes plain.
    }
    this.track('app_open', { first, view, renderer });
  }

  tutorial(step: string): void {
    this.track('tutorial_step', { step, secs: this.sinceFirstOpen() });
  }

  startRun(r: RunStart): void {
    const run = randomUuid();
    this.run = new RunWatch(run, (e, d) => this.track(e, d));
    this.runs++;
    if (r.opening) this.tutorial('opening_start');
    this.track('run_start', { run, dungeon: r.dungeon, tier: r.tier, cls: r.cls, party: { heroes: r.heroes, bots: r.bots }, mode: r.mode, omens: r.omens });
  }

  watch(w: WatchedWorld): void {
    this.run?.watch(w);
  }

  pick(offered: string[], picked: string | undefined): void {
    if (!this.run || !picked) return;
    this.track('draft_pick', { run: this.run.run, picked, offered });
  }

  /** The delve ended (won, lost, or left with Leave delve). `blueprint`: the Blueprint it found (1.0 CP4), only when one was. */
  endRun(w: WatchedWorld, r: { won: boolean; fights: number; level: number; cause?: string; embers: number; opening: boolean; quit?: boolean; blueprint?: string }): void {
    const run = this.run;
    if (!run) return;
    this.run = null;
    if (r.quit) this.track('quit_mid_run', { run: run.run, secs: Math.round(w.time), fight: run.fights });
    else run.end(w, r.won);
    this.track('run_end', { run: run.run, won: r.won, secs: Math.round(w.time), fights: r.fights, level: r.level, ...(r.won || !r.cause ? {} : { cause: r.cause }), embers: r.embers, ...(r.blueprint ? { blueprint: r.blueprint } : {}) });
    if (r.opening && r.won) this.tutorial('opening_home');
    void this.queue.flush();
  }

  /** The page went to the background. `secs` is the delve's sim time, when one is live. */
  hidden(liveSecs?: number): void {
    this.hiddenAt = this.now();
    this.track('session_end', { secs: Math.round((this.now() - this.sessionAt) / 1000), runs: this.runs });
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
    if (this.pendingQuit && away >= QUIT_AFTER_MS) this.track('quit_mid_run', this.pendingQuit);
    this.pendingQuit = null;
    if (away >= NEW_SESSION_MS) {
      this.queue.session = randomUuid();
      this.sessionAt = this.now();
      this.runs = 0;
      this.appOpen(view, renderer);
    }
  }

  /** The page is closing (pagehide): a live delve counts as quit now. */
  closing(liveSecs?: number): void {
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

// The game's instance: sends through the anonymous cloud account (client/cloud.ts).
export const telemetry = new Telemetry((batch, keepalive) => cloud.logEvents(batch, keepalive), storage(), BUILD_ID, platformOf());
