// Security batch S step 8 (docs/design/security.md L1): the quick-delve function refuses an oversized body and a second
// claim within a minute BEFORE it replays anything. Runs server/quick-delve.ts's handle() with a stand-in Deno and a
// fake backend (nothing reaches Supabase); replayQuickDelve is wrapped so the test sees whether a replay ran.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { botChoose, botInput } from '../sim/bot';
import { bountyFor } from '../sim/content/bounty';
import { QUICK_CHECK, type QuickClaim } from '../sim/quickcheck';
import { quantize, RunLog } from '../sim/runlog';
import { World, type WorldOptions } from '../sim/world';

const replays = vi.hoisted(() => ({ n: 0 }));
vi.mock('../sim/quickcheck', async (orig) => {
  const real = await orig<typeof import('../sim/quickcheck')>();
  return { ...real, replayQuickDelve: (...a: Parameters<typeof real.replayQuickDelve>) => { replays.n++; return real.replayQuickDelve(...a); } };
});

const SIM = 'test-sim';
const g = globalThis as Record<string, unknown>;

/** Today's Quick Delve played by the bot as the client logs it (as tests/quickcheck.test.ts does). */
function play(day: number): { claim: QuickClaim; w: World } {
  const b = bountyFor(day, 2);
  const opts: WorldOptions = {
    seed: b.seed, tier: b.tier, dungeon: b.dungeon, route: [...b.route], omens: [b.twist], bounty: b.day, grit: 0, halls: true,
    cls: 'emberwright', day, stress: false, invulnerable: false, firstDelve: false, heroLevel: 1, passives: {}, gear: [],
  };
  const sent = JSON.parse(JSON.stringify(opts)) as WorldOptions;
  const w = new World(opts);
  const log = new RunLog();
  while (w.state !== 'ended' && w.time < 800) {
    if (w.state === 'draft') { const c = botChoose(w); log.pick(c, 0); w.choose(c); }
    else { const i = quantize(botInput(w, 1)); log.step(i); w.step(i); }
  }
  return { claim: { sim: SIM, opts: sent, ops: log.ops, seconds: w.time, name: 'Emberwright 1' }, w };
}

const DAY = (() => {
  for (let d = 20430; d < 20470; d++) if (play(d).w.victory) return d;
  throw new Error('the test bot lost every Quick Delve from day 20430 to 20469');
})();
const { claim } = play(DAY);

/** What the fake backend saw, and what quick_claim_gate answers next. */
const seen: string[] = [];
let gateReply: { status: number; body: unknown } = { status: 200, body: { ok: true } };

let handle: (req: Request) => Promise<Response>;
beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(DAY * 86400000 + 3600000);
  g.__SIM_HASH__ = SIM;
  g.Deno = { env: { get: (k: string) => (k === 'SUPABASE_URL' ? 'https://fake.supabase.co' : k.endsWith('_KEYS') ? '{"default":"k"}' : undefined) }, serve: () => undefined };
  vi.stubGlobal('fetch', async (url: string) => {
    const path = new URL(url).pathname;
    seen.push(path);
    if (path === '/auth/v1/user') return new Response(JSON.stringify({ id: `u-${userN}` }), { status: 200 });
    if (path === '/rest/v1/rpc/quick_claim_gate') return new Response(JSON.stringify(gateReply.body), { status: gateReply.status });
    if (path === '/rest/v1/rpc/submit_bounty_checked') return new Response(JSON.stringify({ ok: true, best: true, rank: 1 }), { status: 200 });
    return new Response('{}', { status: 404 });
  });
  ({ handle } = await import('../server/quick-delve'));
});
afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete g.Deno;
  delete g.__SIM_HASH__;
});

let userN = 0;
beforeEach(() => {
  userN++; // a fresh player each test: the function's own one-a-minute memory starts empty
  seen.length = 0;
  replays.n = 0;
  gateReply = { status: 200, body: { ok: true } };
});

const post = (body: string, headers: Record<string, string> = {}) =>
  handle(new Request('https://fake.supabase.co/functions/v1/quick-delve', { method: 'POST', body, headers: { Authorization: 'Bearer t', ...headers } }));

describe('quick-delve: cheap refusals before the replay', () => {
  it('a real win is gated, replayed once and posted', async () => {
    const r = await (await post(JSON.stringify(claim))).json();
    expect(r).toMatchObject({ ok: true, checked: true });
    expect(replays.n).toBe(1);
    expect(seen).toEqual(['/auth/v1/user', '/rest/v1/rpc/quick_claim_gate', '/rest/v1/rpc/submit_bounty_checked']);
  });

  it('the real claim is far under the body cap, and the cap fits a 30 min run that moves the stick every tick', () => {
    expect(JSON.stringify(claim).length).toBeLessThan(QUICK_CHECK.maxBody / 4);
    const ops: number[][] = [];
    for (let t = 0; t < QUICK_CHECK.maxTicks; t++) ops.push([1, t % 2 ? -1.23 : 1.23, -1.23, 255]);
    const worst = JSON.stringify({ ...claim, ops });
    expect(worst.length).toBeLessThan(QUICK_CHECK.maxBody);
    expect(QUICK_CHECK.maxBody).toBeLessThan(1.25 * 1024 * 1024); // was 4 MB
  });

  it('an oversized body is refused before the sign-in check, by its stated length', async () => {
    const res = await post('{}', { 'Content-Length': String(QUICK_CHECK.maxBody + 1) });
    expect(res.status).toBe(413);
    expect((await res.json()).reason).toBe('too_big');
    expect(seen).toEqual([]);
    expect(replays.n).toBe(0);
  });

  it('an oversized body with no stated length is refused while it is read, with no replay', async () => {
    const big = JSON.stringify({ ...claim, pad: 'x'.repeat(QUICK_CHECK.maxBody) });
    const res = await handle(new Request('https://fake.supabase.co/functions/v1/quick-delve', {
      method: 'POST', headers: { Authorization: 'Bearer t' },
      body: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(big)); c.close(); } }),
      duplex: 'half',
    } as RequestInit));
    expect(res.status).toBe(413);
    expect(seen).toEqual(['/auth/v1/user']);
    expect(replays.n).toBe(0);
  });

  it('a second claim within a minute is refused with no replay and no database call', async () => {
    await post(JSON.stringify(claim));
    seen.length = 0;
    replays.n = 0;
    vi.setSystemTime(Date.now() + 30_000);
    const r = await (await post(JSON.stringify(claim))).json();
    expect(r).toEqual({ ok: false, reason: 'too_soon' });
    expect(replays.n).toBe(0);
    expect(seen).toEqual(['/auth/v1/user']);
  });

  it('the database gate refuses a claim another instance let through a moment ago, with no replay', async () => {
    gateReply = { status: 200, body: { ok: false, reason: 'too_soon' } };
    const r = await (await post(JSON.stringify(claim))).json();
    expect(r).toEqual({ ok: false, reason: 'too_soon' });
    expect(replays.n).toBe(0);
    expect(seen).not.toContain('/rest/v1/rpc/submit_bounty_checked');
  });

  it('a lost or made-up run still spends the minute: the next claim is refused before its replay', async () => {
    const ops = claim.ops.slice(0, Math.floor(claim.ops.length / 2));
    expect((await (await post(JSON.stringify({ ...claim, ops }))).json()).reason).toBe('did_not_win');
    expect(replays.n).toBe(1);
    vi.setSystemTime(Date.now() + 10_000);
    expect((await (await post(JSON.stringify(claim))).json()).reason).toBe('too_soon');
    expect(replays.n).toBe(1);
  });

  it('junk is refused without spending the minute or calling the gate', async () => {
    expect((await (await post(JSON.stringify({ ...claim, sim: 'old' }))).json()).reason).toBe('wrong_build');
    expect((await (await post(JSON.stringify({ ...claim, ops: [[1, 9, 0, 0]] }))).json()).reason).toBe('bad_input');
    expect(seen).not.toContain('/rest/v1/rpc/quick_claim_gate');
    expect(replays.n).toBe(0);
    expect((await (await post(JSON.stringify(claim))).json()).ok).toBe(true);
  });

  it('before migration 0018 is applied (gate missing) the instance memory alone stands', async () => {
    gateReply = { status: 404, body: { code: 'PGRST202' } };
    expect((await (await post(JSON.stringify(claim))).json()).ok).toBe(true);
    expect((await (await post(JSON.stringify(claim))).json()).reason).toBe('too_soon');
    expect(replays.n).toBe(1);
  });

  it('a gate that errors refuses without a replay', async () => {
    gateReply = { status: 500, body: {} };
    const res = await post(JSON.stringify(claim));
    expect(res.status).toBe(502);
    expect(replays.n).toBe(0);
  });

  it('a claim a minute later is replayed again', async () => {
    await post(JSON.stringify(claim));
    vi.setSystemTime(Date.now() + 60_000);
    replays.n = 0;
    expect((await (await post(JSON.stringify(claim))).json()).ok).toBe(true);
    expect(replays.n).toBe(1);
  });
});
