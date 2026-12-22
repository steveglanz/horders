/**
 * Supabase Edge Function "quick-delve" (Deno): the Quick Delve server check. Source here; `npx tsx tools/quickfn.ts`
 * bundles it with the sim into supabase/functions/quick-delve/index.ts, which is what gets deployed.
 *
 * POST, signed in (the player's own access token): body = QuickClaim (sim/quickcheck.ts). The function finds who is
 * asking, replays the run, and only a replayed win goes on the board, through submit_bounty_checked (migration 0011),
 * which only this function's secret key may call. GET answers the sim hash it was built from, so a deploy can be
 * checked against the client build.
 *
 * Uses only the platform's default secrets (SUPABASE_URL, SUPABASE_PUBLISHABLE_KEYS, SUPABASE_SECRET_KEYS):
 * nothing to set by hand.
 */
import { dayOf } from '../sim/content/bounty';
import { QUICK_CHECK, quickPrecheck, replayQuickDelve, type QuickClaim } from '../sim/quickcheck';

declare const __SIM_HASH__: string;
declare const Deno: {
  env: { get(k: string): string | undefined };
  serve(h: (req: Request) => Response | Promise<Response>): void;
};

/** Security batch S step 8: the longest claim a real run can send (sim/quickcheck.ts QUICK_CHECK.maxBody, ~1.1 MB). */
const MAX_BODY = QUICK_CHECK.maxBody;
/** One claim a minute per player reaches the replay (migration 0018 quick_claim_gate). */
const CLAIM_GAP_MS = 60_000;
/** This instance's own memory of the last claim per player: refuses a burst without a database call. */
const lastClaim = new Map<string, number>();

/** The body as text, or null once it passes `max` characters (read in pieces, so a huge body is never held whole). */
async function readCapped(req: Request, max: number): Promise<string | null> {
  if (!req.body) return '';
  const reader = req.body.getReader();
  const dec = new TextDecoder();
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += dec.decode(value, { stream: true });
    if (text.length > max) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
  }
  return text + dec.decode();
}

/**
 * One claim a minute per player, checked BEFORE the replay. First this instance's own memory (free), then the
 * database's quick_claim_gate (all instances). If 0018 isn't applied yet (the function answers PGRST202 / 404) the
 * instance's memory alone stands, so a deploy before the migration still works. Any other database error refuses
 * without a replay.
 */
async function claimGate(base: string, secret: string, user: string, now: number): Promise<'ok' | 'too_soon' | 'board_down'> {
  const last = lastClaim.get(user);
  if (last !== undefined && now - last < CLAIM_GAP_MS) return 'too_soon';
  if (lastClaim.size > 10_000) for (const [k, t] of lastClaim) if (now - t >= CLAIM_GAP_MS) lastClaim.delete(k);
  lastClaim.set(user, now);
  const res = await fetch(`${base}/rest/v1/rpc/quick_claim_gate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: secret },
    body: JSON.stringify({ p_user: user }),
  }).catch(() => null);
  if (!res) return 'board_down';
  if (res.status === 404) {
    console.log(JSON.stringify({ user, gate: 'missing (migration 0018 not applied): this instance only' }));
    return 'ok';
  }
  if (!res.ok) return 'board_down';
  const g = (await res.json().catch(() => null)) as { ok?: boolean; reason?: string } | null;
  if (g?.ok === true) return 'ok';
  return g?.reason === 'too_soon' ? 'too_soon' : 'board_down';
}

function firstKey(name: string): string {
  try {
    const keys = JSON.parse(Deno.env.get(name) ?? '{}') as Record<string, string>;
    return keys.default ?? Object.values(keys)[0] ?? '';
  } catch {
    return '';
  }
}

/** The game's own pages: the web build, the iOS/Android shells (Capacitor) and local dev. */
function allowOrigin(origin: string | null): string {
  if (!origin) return 'https://horders.netlify.app';
  if (origin === 'https://horders.netlify.app' || origin === 'capacitor://localhost' || /^https?:\/\/localhost(:\d+)?$/.test(origin)
    || /^https:\/\/[a-z0-9-]+--horders\.netlify\.app$/.test(origin)) return origin;
  return 'https://horders.netlify.app';
}

function reply(req: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': allowOrigin(req.headers.get('Origin')),
      'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
      'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
      Vary: 'Origin',
    },
  });
}

export async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return reply(req, 200, { ok: true });
  if (req.method === 'GET') return reply(req, 200, { ok: true, sim: __SIM_HASH__ });
  if (req.method !== 'POST') return reply(req, 405, { ok: false, reason: 'bad_input' });

  // Cheap refusals first (security batch S step 8): a body too big for any real run is refused before the sign-in check.
  const length = Number(req.headers.get('Content-Length') ?? NaN);
  if (length > MAX_BODY) return reply(req, 413, { ok: false, reason: 'too_big' });

  const base = Deno.env.get('SUPABASE_URL') ?? '';
  const auth = req.headers.get('Authorization') ?? '';
  if (!/^Bearer \S+$/.test(auth)) return reply(req, 401, { ok: false, reason: 'sign_in' });
  const who = await fetch(`${base}/auth/v1/user`, { headers: { Authorization: auth, apikey: firstKey('SUPABASE_PUBLISHABLE_KEYS') } });
  if (!who.ok) return reply(req, 401, { ok: false, reason: 'sign_in' });
  const user = (await who.json()) as { id?: string };
  if (!user.id) return reply(req, 401, { ok: false, reason: 'sign_in' });

  const text = await readCapped(req, MAX_BODY);
  if (text === null) return reply(req, 413, { ok: false, reason: 'too_big' });
  let claim: QuickClaim;
  try {
    claim = JSON.parse(text) as QuickClaim;
  } catch {
    return reply(req, 400, { ok: false, reason: 'bad_input' });
  }

  const today = dayOf(Date.now());
  let opts;
  try {
    opts = quickPrecheck(claim, today, __SIM_HASH__);
  } catch {
    opts = 'bad_input' as const;
  }
  if (typeof opts === 'string') {
    console.log(JSON.stringify({ user: user.id, refused: opts }));
    return reply(req, 200, { ok: false, reason: opts });
  }

  // One claim a minute reaches the replay, whatever it holds.
  const secret = firstKey('SUPABASE_SECRET_KEYS');
  const gate = await claimGate(base, secret, user.id, Date.now());
  if (gate === 'board_down') return reply(req, 502, { ok: false, reason: 'board_down' });
  if (gate === 'too_soon') return reply(req, 200, { ok: false, reason: 'too_soon' });

  let result;
  try {
    result = replayQuickDelve(claim, opts);
  } catch {
    // A replay that throws is not a run this sim can play.
    result = { ok: false as const, reason: 'bad_input' as const };
  }
  if (!result.ok) {
    console.log(JSON.stringify({ user: user.id, refused: result.reason }));
    return reply(req, 200, result);
  }

  const res = await fetch(`${base}/rest/v1/rpc/submit_bounty_checked`, {
    method: 'POST',
    // Secret keys go on the apikey header only: they aren't JWTs (docs/guides/api/api-keys).
    headers: { 'Content-Type': 'application/json', apikey: secret },
    body: JSON.stringify({
      p_user: user.id, p_day: result.day, p_tier: result.tier, p_dungeon: result.dungeon, p_cls: result.cls,
      p_seconds: result.seconds, p_name: typeof claim.name === 'string' ? claim.name : 'A hero',
    }),
  });
  if (!res.ok) return reply(req, 502, { ok: false, reason: 'board_down' });
  return reply(req, 200, { ...(await res.json()), checked: true });
}

if (typeof Deno !== 'undefined') Deno.serve(handle);
