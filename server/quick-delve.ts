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
import { checkQuickDelve, type QuickClaim } from '../sim/quickcheck';

declare const __SIM_HASH__: string;
declare const Deno: {
  env: { get(k: string): string | undefined };
  serve(h: (req: Request) => Response | Promise<Response>): void;
};

const MAX_BODY = 4 * 1024 * 1024;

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

  const base = Deno.env.get('SUPABASE_URL') ?? '';
  const auth = req.headers.get('Authorization') ?? '';
  if (!/^Bearer \S+$/.test(auth)) return reply(req, 401, { ok: false, reason: 'sign_in' });
  const who = await fetch(`${base}/auth/v1/user`, { headers: { Authorization: auth, apikey: firstKey('SUPABASE_PUBLISHABLE_KEYS') } });
  if (!who.ok) return reply(req, 401, { ok: false, reason: 'sign_in' });
  const user = (await who.json()) as { id?: string };
  if (!user.id) return reply(req, 401, { ok: false, reason: 'sign_in' });

  const text = await req.text();
  if (text.length > MAX_BODY) return reply(req, 413, { ok: false, reason: 'bad_input' });
  let claim: QuickClaim;
  try {
    claim = JSON.parse(text) as QuickClaim;
  } catch {
    return reply(req, 400, { ok: false, reason: 'bad_input' });
  }

  let result;
  try {
    result = checkQuickDelve(claim, dayOf(Date.now()), __SIM_HASH__);
  } catch {
    // A replay that throws is not a run this sim can play.
    result = { ok: false as const, reason: 'bad_input' as const };
  }
  if (!result.ok) {
    console.log(JSON.stringify({ user: user.id, refused: result.reason }));
    return reply(req, 200, result);
  }

  const secret = firstKey('SUPABASE_SECRET_KEYS');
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
