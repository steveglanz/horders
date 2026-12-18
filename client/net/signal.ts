/**
 * Signalling: the tiny channel two browsers use to find each other before a
 * direct WebRTC connection exists. Only the handshake goes through here (a few
 * dozen messages per party), never game traffic, because the Supabase free
 * plan allows 2M Realtime messages a month and 100 a second for the whole
 * project (docs: supabase.com/docs/guides/realtime/limits).
 */

export interface SignalMsg {
  t: 'hello' | 'offer' | 'answer' | 'ice' | 'full' | 'bye';
  from: string;
  to?: string;
  [k: string]: unknown;
}

export interface Signal {
  /** Resolves once joined; rejects if the room can't be reached. */
  ready: Promise<void>;
  send(msg: SignalMsg): void;
  onMessage: ((msg: SignalMsg) => void) | null;
  close(): void;
}

/** Same-browser signalling over BroadcastChannel, for tests and two-tab play. */
export function localSignal(room: string): Signal {
  const ch = new BroadcastChannel('horders-party-' + room);
  const s: Signal = {
    ready: Promise.resolve(),
    send: (msg) => ch.postMessage(msg),
    onMessage: null,
    close: () => ch.close(),
  };
  ch.onmessage = (e) => s.onMessage?.(e.data as SignalMsg);
  return s;
}

/** The player's Supabase token for a private Realtime join, or null (offline, or sign-in refused). */
export type TokenFn = () => Promise<string | null>;

/**
 * Joining a Realtime channel privately (security batch S step 6, migration 0016_private_realtime.sql): with the
 * player's token the join asks for `private: true`, so Realtime checks the RLS policies on realtime.messages.
 * Without a token, or when the private join is refused (0016 not applied yet), it joins publicly once, as before;
 * once Steve turns off "Allow public access" that public join is refused too. The token goes in the phx_join
 * payload and, when it changes, in an `access_token` message, so a channel outlives the hour-long token
 * (supabase.com/docs/guides/realtime/protocol).
 */
export class RealtimeJoin {
  /** Whether the join under way (or done) is private. */
  isPrivate = false;
  private triedPublic = false;
  private sent: string | null = null;
  joinRef = 0;

  constructor(private readonly token: TokenFn | undefined, private readonly config: object) {}

  private async fresh(): Promise<string | null> {
    try { return this.token ? await this.token() : null; } catch { return null; }
  }

  /** The first phx_join payload. */
  async first(): Promise<object> {
    const t = await this.fresh();
    this.joinRef++;
    if (!t) { this.triedPublic = true; return { config: { ...this.config, private: false } }; }
    this.isPrivate = true;
    this.sent = t;
    return { config: { ...this.config, private: true }, access_token: t };
  }

  /** After a refused join: the public phx_join payload to try once, or null to give up. */
  retry(): object | null {
    if (this.triedPublic) return null;
    this.triedPublic = true;
    this.isPrivate = false;
    this.joinRef++;
    return { config: { ...this.config, private: false } };
  }

  /** On each heartbeat: the token to send in an `access_token` message when it changed, else null. */
  async refreshed(): Promise<string | null> {
    if (!this.isPrivate) return null;
    const t = await this.fresh();
    if (!t || t === this.sent) return null;
    this.sent = t;
    return t;
  }
}

/**
 * Supabase Realtime Broadcast over a raw WebSocket (protocol 1.0.0, JSON text
 * frames), following supabase.com/docs/guides/realtime/protocol: join with
 * phx_join, send `broadcast` events, heartbeat on topic `phoenix` at least
 * every 25 s. No client library, to keep the single-file build small.
 */
export function supabaseSignal(projectUrl: string, apiKey: string, room: string, timeoutMs = 8000, token?: TokenFn): Signal {
  const topic = 'realtime:horders-party-' + room;
  const ws = new WebSocket(`${projectUrl.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(apiKey)}&vsn=1.0.0`);
  let ref = 0;
  const join = new RealtimeJoin(token, { broadcast: { ack: false, self: false }, presence: { enabled: false } });
  const out: string[] = [];
  let joined = false;
  let beat: ReturnType<typeof setInterval> | null = null;
  const push = (event: string, payload: object, withJoin = true) => {
    const frame = JSON.stringify({ topic: event === 'heartbeat' ? 'phoenix' : topic, event, payload, ref: String(++ref), ...(withJoin ? { join_ref: String(join.joinRef) } : {}) });
    if (joined || event === 'phx_join' || event === 'heartbeat') ws.readyState === WebSocket.OPEN ? ws.send(frame) : out.push(frame);
    else out.push(frame);
  };
  const s: Signal = {
    ready: new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('signal timeout')), timeoutMs);
      ws.onopen = () => {
        void join.first().then((p) => push('phx_join', p));
        beat = setInterval(() => {
          push('heartbeat', {}, false);
          void join.refreshed().then((t) => { if (t) push('access_token', { access_token: t }); });
        }, 20000);
      };
      ws.onerror = () => { clearTimeout(timer); reject(new Error('signal error')); };
      ws.onmessage = (e) => {
        const m = JSON.parse(String(e.data)) as { event: string; topic: string; payload: { status?: string; event?: string; payload?: SignalMsg } };
        if (m.event === 'phx_reply' && m.topic === topic && !joined) {
          if (m.payload.status !== 'ok') {
            const again = join.retry();
            if (again) { push('phx_join', again); return; }
            clearTimeout(timer); reject(new Error('join refused')); return;
          }
          joined = true;
          clearTimeout(timer);
          for (const f of out.splice(0)) ws.send(f);
          resolve();
        } else if (m.event === 'broadcast' && m.topic === topic && m.payload.payload) {
          s.onMessage?.(m.payload.payload);
        }
      };
    }),
    send: (msg) => push('broadcast', { type: 'broadcast', event: 'signal', payload: msg }),
    onMessage: null,
    close: () => {
      if (beat) clearInterval(beat);
      try { ws.close(); } catch { /* already closed */ }
    },
  };
  return s;
}
