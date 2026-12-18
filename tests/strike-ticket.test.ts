import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Security batch S step 7 (migration 0017): a delve asks the server for a run ticket when it starts, and its world boss
// strike names that ticket, once. Without a ticket (offline at the start, or a server before 0017) the old call is used.

const store = new Map<string, string>();
const calls: { path: string; body: Record<string, unknown> }[] = [];
let startRunAnswer: Response | null = null;

beforeEach(() => {
  store.clear();
  calls.length = 0;
  store.set('horders.auth.v1', JSON.stringify({ access_token: 't', refresh_token: 'r', expires_at: Date.now() / 1000 + 3600, user_id: 'u' }));
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname;
    calls.push({ path, body: JSON.parse(String(init.body ?? '{}')) as Record<string, unknown> });
    if (path.endsWith('/start_run')) return startRunAnswer ?? new Response(JSON.stringify({ ok: true, ticket: 'tk-1' }), { status: 200 });
    return new Response(JSON.stringify({ ok: true, dealt: 1, hp: 1, max_hp: 2 }), { status: 200 });
  });
  vi.resetModules();
});
afterEach(() => { vi.unstubAllGlobals(); startRunAnswer = null; });

describe('world boss strikes name the run the server saw start', () => {
  it('strikes through the ticket, once', async () => {
    const { cloud } = await import('../client/cloud');
    await cloud.startRun();
    await cloud.strike(5000, 120, 100, 10);
    expect(calls.map((c) => c.path.split('/').pop())).toEqual(['start_run', 'strike_world_boss_checked']);
    expect(calls[1].body).toEqual({ p_ticket: 'tk-1', p_damage: 5000, p_seconds: 120, p_shadow_damage: 100, p_shadow_seconds: 10 });
    await cloud.strike(5000, 120);
    expect(calls[2].path.split('/').pop()).toBe('strike_world_boss');
  });

  it('uses the old call when the server has no start_run yet', async () => {
    startRunAnswer = new Response('{}', { status: 404 });
    const { cloud } = await import('../client/cloud');
    await cloud.startRun();
    await cloud.strike(5000, 120);
    expect(calls.map((c) => c.path.split('/').pop())).toEqual(['start_run', 'strike_world_boss']);
  });

  it('a new delve drops the last delve\'s unused ticket', async () => {
    const { cloud } = await import('../client/cloud');
    await cloud.startRun();
    startRunAnswer = new Response('{}', { status: 500 });
    await cloud.startRun();
    await cloud.strike(5000, 120);
    expect(calls.at(-1)!.path.split('/').pop()).toBe('strike_world_boss');
  });
});
