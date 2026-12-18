import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { supabaseSignal } from '../client/net/signal';
import { supabaseLobby } from '../client/net/lobby';

// Security batch S step 6: co-op joins Realtime privately with the player's token (migration 0016), falls back to a
// public join once when the private one is refused, and sends a fresh token on the heartbeat when it changes.

type Frame = { topic: string; event: string; payload: Record<string, unknown>; ref: string; join_ref?: string };

class FakeSocket {
  static last: FakeSocket;
  static OPEN = 1;
  readyState = 0;
  sent: Frame[] = [];
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  constructor(readonly url: string) { FakeSocket.last = this; }
  send(f: string) { this.sent.push(JSON.parse(f) as Frame); }
  close() { this.readyState = 3; }
  open() { this.readyState = 1; this.onopen?.(); }
  reply(topic: string, status: 'ok' | 'error') {
    this.onmessage?.({ data: JSON.stringify({ topic, event: 'phx_reply', payload: { status, response: {} }, ref: '1' }) });
  }
  joins() { return this.sent.filter((f) => f.event === 'phx_join'); }
}

const tick = () => new Promise<void>((r) => setTimeout(r, 0));
const PARTY = 'realtime:horders-party-K7QWZ';

beforeEach(() => { vi.stubGlobal('WebSocket', FakeSocket); });
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('private Realtime joins for co-op', () => {
  it('joins a party privately with the player token', async () => {
    const s = supabaseSignal('https://x.supabase.co', 'pk', 'K7QWZ', 8000, async () => 'tok1');
    FakeSocket.last.open();
    await tick();
    const [j] = FakeSocket.last.joins();
    expect(j.topic).toBe(PARTY);
    expect(j.payload).toMatchObject({ config: { private: true }, access_token: 'tok1' });
    FakeSocket.last.reply(PARTY, 'ok');
    await expect(s.ready).resolves.toBeUndefined();
    s.close();
  });

  it('falls back to a public join once when the private one is refused (0016 not applied)', async () => {
    const s = supabaseSignal('https://x.supabase.co', 'pk', 'K7QWZ', 8000, async () => 'tok1');
    FakeSocket.last.open();
    await tick();
    FakeSocket.last.reply(PARTY, 'error');
    const joins = FakeSocket.last.joins();
    expect(joins).toHaveLength(2);
    expect(joins[1].payload).toEqual({ config: { broadcast: { ack: false, self: false }, presence: { enabled: false }, private: false } });
    expect(joins[1].join_ref).toBe('2');
    FakeSocket.last.reply(PARTY, 'ok');
    await expect(s.ready).resolves.toBeUndefined();
    s.send({ t: 'hello', from: 'a' });
    expect(FakeSocket.last.sent.at(-1)).toMatchObject({ event: 'broadcast', join_ref: '2' });
    s.close();
  });

  it('gives up after the public join is refused too (public access off, no token)', async () => {
    const s = supabaseSignal('https://x.supabase.co', 'pk', 'K7QWZ', 8000, async () => null);
    FakeSocket.last.open();
    await tick();
    expect(FakeSocket.last.joins()[0].payload).toMatchObject({ config: { private: false } });
    expect(FakeSocket.last.joins()[0].payload).not.toHaveProperty('access_token');
    FakeSocket.last.reply(PARTY, 'error');
    await expect(s.ready).rejects.toThrow('join refused');
    expect(FakeSocket.last.joins()).toHaveLength(1);
  });

  it('a token call that throws joins publicly', async () => {
    const s = supabaseSignal('https://x.supabase.co', 'pk', 'K7QWZ', 8000, async () => { throw new Error('offline'); });
    FakeSocket.last.open();
    await tick();
    expect(FakeSocket.last.joins()[0].payload).toMatchObject({ config: { private: false } });
    s.close();
  });

  it('sends a fresh token on the heartbeat only when it changed', async () => {
    vi.useFakeTimers();
    let tok = 'tok1';
    const s = supabaseSignal('https://x.supabase.co', 'pk', 'K7QWZ', 8000, async () => tok);
    FakeSocket.last.open();
    await vi.advanceTimersByTimeAsync(0);
    FakeSocket.last.reply(PARTY, 'ok');
    await s.ready;
    await vi.advanceTimersByTimeAsync(20000);
    expect(FakeSocket.last.sent.filter((f) => f.event === 'access_token')).toHaveLength(0);
    tok = 'tok2';
    await vi.advanceTimersByTimeAsync(20000);
    const sent = FakeSocket.last.sent.filter((f) => f.event === 'access_token');
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ topic: PARTY, payload: { access_token: 'tok2' } });
    s.close();
  });

  it('the lobby joins privately with presence, and falls back the same way', async () => {
    const l = supabaseLobby('https://x.supabase.co', 'pk', 8000, async () => 'tok1');
    FakeSocket.last.open();
    await tick();
    const [j] = FakeSocket.last.joins();
    expect(j.topic).toBe('realtime:horders-lobby');
    expect(j.payload).toMatchObject({ config: { presence: { enabled: true }, private: true }, access_token: 'tok1' });
    FakeSocket.last.reply('realtime:horders-lobby', 'error');
    expect(FakeSocket.last.joins()[1].payload).toMatchObject({ config: { private: false } });
    FakeSocket.last.reply('realtime:horders-lobby', 'ok');
    await expect(l.ready).resolves.toBeUndefined();
    l.close();
  });
});
