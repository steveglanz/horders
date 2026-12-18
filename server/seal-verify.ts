/**
 * Supabase Edge Function "seal-verify" (Deno): the First Seal's server check (roadmap batch 10 step 5). Source here;
 * `npx tsx tools/sealfn.ts` bundles it into supabase/functions/seal-verify/index.ts, which is what gets deployed.
 * NOT LIVE: deploying it, migration 0013 and the store keys below are Steve's go (docs/store/closed-test.md D3).
 *
 * POST, signed in (the player's own access token), JSON body:
 * - `{ "action": "store", "platform": "ios" | "android", "token": ... }`: Apple's signed transaction or Google's purchase
 *   token, as the phone's store gave it (client/seal.ts SealProof). The function asks the store itself
 *   (server/sealcheck.ts), then writes the purchase through seal_store (migration 0013), which only the secret key may
 *   call. Answers `{ ok: true, broken }` (broken: whether this hero's Seal is broken now) or `{ ok: false, reason }`.
 *   Security batch S step 5 (security.md H6): a purchase lands on (or moves to) this player's save only if the phone
 *   proved it holds it, or it was bought from this save. Proved: on iOS the phone's JWS is signed by Apple
 *   (server/applejws.ts), which only a phone on the buying Apple ID has, so a transaction id read off a receipt or a
 *   screenshot is not enough; on Android the purchase token itself, which Google gives only to the buying Play account's
 *   phones (receipt emails show the order number, not the token). Bought from this save: the store's account token
 *   (Apple appAccountToken, Google obfuscatedExternalAccountId, set by client/seal.ts from the player id) is the token
 *   of a place saving to this save (migration 0019 seal_store checks it). Otherwise `{ ok: false, reason: 'not_yours' }`.
 *   A restore on a fresh install (a new save) still works, because that phone's StoreKit hands it Apple's signed JWS.
 * - `{ "action": "status" }`: asks the stores again about this hero's live purchases (a refund marks them refunded) and
 *   answers `{ ok: true, broken, known }`. known: some place on this hero ever held one, so not broken means re-seal.
 * GET answers which store keys are set (names only), so a deploy can be checked before any purchase.
 *
 * Secrets, set by Steve in Supabase (Edge Functions > Secrets), from his store accounts:
 *   APPLE_IAP_ISSUER_ID, APPLE_IAP_KEY_ID, APPLE_IAP_PRIVATE_KEY (App Store Connect > Users and Access > Integrations >
 *   In-App Purchase key, the .p8 file's text), GOOGLE_PLAY_SERVICE_ACCOUNT (the service account's JSON key, with the
 *   account given "View financial data" in Play Console). Plus the platform's own SUPABASE_URL, SUPABASE_PUBLISHABLE_KEYS
 *   and SUPABASE_SECRET_KEYS (set by Supabase). A store with no key answers `{ ok: false, reason: 'no_key' }`.
 */
import {
  APPLE_PROD, APPLE_SANDBOX, APP_ID, GOOGLE_API, GOOGLE_TOKEN_URL, SEAL_PRODUCT,
  appleJwt, appleTxId, googleGrant, googleToken, judgeApple, judgeGoogle, jwsPayload, sha256Hex,
  type GoogleAccount, type Judged,
} from './sealcheck';
import { APPLE_ROOT_G3, verifyAppleJws } from './applejws';

declare const Deno: {
  env: { get(k: string): string | undefined };
  serve(h: (req: Request) => Response | Promise<Response>): void;
} | undefined;

export interface Deps {
  env(k: string): string | undefined;
  fetch: typeof fetch;
  nowSec(): number;
  /** The trusted Apple root (base64 DER). Tests pass their own; left out, Apple Root CA - G3. */
  appleRoot?: string;
}

const MAX_BODY = 16 * 1024;
/** At most this many live purchases asked about again on one status call. */
const MAX_RECHECK = 3;

export type Refusal = 'sign_in' | 'bad_input' | 'no_key' | 'store_down' | 'server_down'
  | 'wrong_app' | 'wrong_product' | 'pending' | 'not_found' | 'not_yours';

function firstKey(env: Deps['env'], name: string): string {
  try {
    const keys = JSON.parse(env(name) ?? '{}') as Record<string, string>;
    return keys.default ?? Object.values(keys)[0] ?? '';
  } catch {
    return '';
  }
}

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

/** What the store says, or why it couldn't say. */
type Asked = Judged | { ok: false; reason: 'no_key' | 'store_down' };

/** Apple: Get Transaction Info, production first, then sandbox on 404 (App Review and TestFlight buy in the sandbox). */
export async function askApple(d: Deps, txId: string): Promise<Asked> {
  const issuer = d.env('APPLE_IAP_ISSUER_ID');
  const keyId = d.env('APPLE_IAP_KEY_ID');
  const privateKey = d.env('APPLE_IAP_PRIVATE_KEY');
  if (!issuer || !keyId || !privateKey) return { ok: false, reason: 'no_key' };
  let jwt: string;
  try {
    jwt = await appleJwt({ issuer, keyId, privateKey, bundle: APP_ID }, d.nowSec());
  } catch {
    return { ok: false, reason: 'no_key' };
  }
  for (const base of [APPLE_PROD, APPLE_SANDBOX]) {
    let res: Response;
    try {
      res = await d.fetch(`${base}/inApps/v1/transactions/${txId}`, { headers: { Authorization: `Bearer ${jwt}` } });
    } catch {
      return { ok: false, reason: 'store_down' };
    }
    if (res.status === 404) continue;
    if (!res.ok) return { ok: false, reason: 'store_down' };
    const body = (await res.json().catch(() => null)) as { signedTransactionInfo?: string } | null;
    return judgeApple(jwsPayload(body?.signedTransactionInfo), APP_ID);
  }
  return { ok: false, reason: 'not_found' };
}

/** Google: an access token for the service account, then purchases.products.get. */
export async function askGoogle(d: Deps, token: string): Promise<Asked> {
  let account: GoogleAccount;
  try {
    account = JSON.parse(d.env('GOOGLE_PLAY_SERVICE_ACCOUNT') ?? '') as GoogleAccount;
    if (!account.client_email || !account.private_key) throw new Error('no key');
  } catch {
    return { ok: false, reason: 'no_key' };
  }
  let access: string;
  try {
    const grant = await googleGrant(account, d.nowSec());
    const res = await d.fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${grant}`,
    });
    if (!res.ok) return { ok: false, reason: 'store_down' };
    access = ((await res.json()) as { access_token?: string }).access_token ?? '';
    if (!access) return { ok: false, reason: 'store_down' };
  } catch {
    return { ok: false, reason: 'store_down' };
  }
  let res: Response;
  try {
    res = await d.fetch(`${GOOGLE_API}/applications/${APP_ID}/purchases/products/${SEAL_PRODUCT}/tokens/${token}`,
      { headers: { Authorization: `Bearer ${access}` } });
  } catch {
    return { ok: false, reason: 'store_down' };
  }
  // 400/404/410: Google doesn't know this token for our app and product.
  if (res.status === 400 || res.status === 404 || res.status === 410) return { ok: false, reason: 'not_found' };
  if (!res.ok) return { ok: false, reason: 'store_down' };
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  return judgeGoogle(body, await sha256Hex(token));
}

async function rpc(d: Deps, name: string, args: object): Promise<Record<string, unknown> | null> {
  try {
    const res = await d.fetch(`${d.env('SUPABASE_URL') ?? ''}/rest/v1/rpc/${name}`, {
      method: 'POST',
      // Secret keys go on the apikey header only: they aren't JWTs.
      headers: { 'Content-Type': 'application/json', apikey: firstKey(d.env, 'SUPABASE_SECRET_KEYS') },
      body: JSON.stringify(args),
    });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** The player asking, from their access token. */
async function who(d: Deps, auth: string): Promise<string | null> {
  if (!/^Bearer \S+$/.test(auth)) return null;
  try {
    const res = await d.fetch(`${d.env('SUPABASE_URL') ?? ''}/auth/v1/user`, {
      headers: { Authorization: auth, apikey: firstKey(d.env, 'SUPABASE_PUBLISHABLE_KEYS') },
    });
    if (!res.ok) return null;
    const u = (await res.json()) as { id?: string };
    return typeof u.id === 'string' && u.id ? u.id : null;
  } catch {
    return null;
  }
}

export async function handle(req: Request, d: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return reply(req, 200, { ok: true });
  if (req.method === 'GET') {
    let google = false;
    try { google = !!(JSON.parse(d.env('GOOGLE_PLAY_SERVICE_ACCOUNT') ?? '') as GoogleAccount).private_key; } catch { /* not set */ }
    return reply(req, 200, {
      ok: true,
      apple: !!(d.env('APPLE_IAP_ISSUER_ID') && d.env('APPLE_IAP_KEY_ID') && d.env('APPLE_IAP_PRIVATE_KEY')),
      google,
    });
  }
  if (req.method !== 'POST') return reply(req, 405, { ok: false, reason: 'bad_input' });

  const user = await who(d, req.headers.get('Authorization') ?? '');
  if (!user) return reply(req, 401, { ok: false, reason: 'sign_in' });
  const text = await req.text();
  if (text.length > MAX_BODY) return reply(req, 413, { ok: false, reason: 'bad_input' });
  let body: { action?: unknown; platform?: unknown; token?: unknown };
  try {
    body = JSON.parse(text) as typeof body;
  } catch {
    return reply(req, 400, { ok: false, reason: 'bad_input' });
  }

  if (body.action === 'store') {
    let asked: Asked;
    let store: 'apple' | 'google';
    let proof: string;
    let proven = false;
    if (body.platform === 'ios') {
      const id = appleTxId(body.token);
      if (!id) return reply(req, 200, { ok: false, reason: 'bad_input' });
      store = 'apple';
      proof = id;
      asked = await askApple(d, id);
      if (asked.ok) {
        const signed = await verifyAppleJws(body.token, d.appleRoot ?? APPLE_ROOT_G3, d.nowSec() * 1000);
        proven = !!signed && signed.transactionId === id && signed.bundleId === APP_ID && signed.productId === SEAL_PRODUCT;
      }
    } else if (body.platform === 'android') {
      const t = googleToken(body.token);
      if (!t) return reply(req, 200, { ok: false, reason: 'bad_input' });
      store = 'google';
      proof = t;
      asked = await askGoogle(d, t);
      proven = true;
    } else {
      return reply(req, 200, { ok: false, reason: 'bad_input' });
    }
    if (!asked.ok) {
      console.log(JSON.stringify({ user, store, refused: asked.reason }));
      // A store or key problem is not the player's fault: 503, so the phone retries later and acknowledges nothing.
      const down = asked.reason === 'no_key' || asked.reason === 'store_down';
      return reply(req, down ? 503 : 200, { ok: false, reason: asked.reason });
    }
    const r = await rpc(d, 'seal_store', {
      p_user: user, p_purchase: asked.id, p_store: store, p_proof: proof, p_refunded: asked.refunded, p_account: asked.account, p_proven: proven,
    });
    if (r && r.ok === false && r.reason === 'not_yours') {
      console.log(JSON.stringify({ user, store, refused: 'not_yours' }));
      return reply(req, 200, { ok: false, reason: 'not_yours' });
    }
    if (!r || r.ok !== true) return reply(req, 503, { ok: false, reason: 'server_down' });
    return reply(req, 200, { ok: true, broken: r.broken === true, refunded: asked.refunded });
  }

  if (body.action === 'status') {
    const s = await rpc(d, 'seal_status', { p_user: user });
    if (!s || s.ok !== true) return reply(req, 503, { ok: false, reason: 'server_down' });
    const live = (Array.isArray(s.live) ? s.live : []) as { purchase_id: string; store: string; proof: string; user_id: string }[];
    let changed = false;
    for (const p of live.slice(0, MAX_RECHECK)) {
      const asked = p.store === 'apple' ? await askApple(d, p.proof) : await askGoogle(d, p.proof);
      // Only a store that answers "refunded" changes anything; a store that can't answer leaves the Seal as it is.
      if (asked.ok && asked.refunded && asked.id === p.purchase_id) {
        // The row's own holder, marked refunded: nothing moves, so it counts as proven.
        await rpc(d, 'seal_store', {
          p_user: p.user_id, p_purchase: p.purchase_id, p_store: p.store, p_proof: p.proof, p_refunded: true, p_account: null, p_proven: true,
        });
        changed = true;
      }
    }
    const now = changed ? await rpc(d, 'seal_status', { p_user: user }) : s;
    if (!now || now.ok !== true) return reply(req, 503, { ok: false, reason: 'server_down' });
    return reply(req, 200, { ok: true, broken: now.broken === true, known: now.known === true });
  }

  return reply(req, 200, { ok: false, reason: 'bad_input' });
}

if (typeof Deno !== 'undefined') {
  const deno = Deno;
  deno.serve((req) => handle(req, { env: (k) => deno.env.get(k), fetch: (...a) => fetch(...a), nowSec: () => Math.floor(Date.now() / 1000) }));
}
