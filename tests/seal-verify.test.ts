// Batch 10 step 5: the First Seal's server check (server/seal-verify.ts, server/sealcheck.ts) with stubbed Apple,
// Google and Supabase answers: a valid purchase, the wrong product or app, a refunded one, a pending one, a replayed
// (moved) one, a store that is down, no keys, and the JWTs it signs (checked with the public keys).
import { describe, expect, it } from 'vitest';
import { handle, type Deps } from '../server/seal-verify';
import {
  APPLE_PROD, APPLE_SANDBOX, GOOGLE_TOKEN_URL, appleJwt, appleTxId, b64urlText, fromB64url, googleGrant, judgeApple,
  judgeGoogle, jwsPayload, sealAccount,
} from '../server/sealcheck';
import fx from './fixtures/applejws.json';

const subtle = globalThis.crypto.subtle;

async function pem(key: CryptoKey): Promise<string> {
  const der = new Uint8Array(await subtle.exportKey('pkcs8', key));
  let s = '';
  for (const b of der) s += String.fromCharCode(b);
  return `-----BEGIN PRIVATE KEY-----\n${btoa(s).replace(/(.{64})/g, '$1\n')}\n-----END PRIVATE KEY-----\n`;
}
const ec = (await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
const rsa = (await subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
const EC_PEM = await pem(ec.privateKey);
const RSA_PEM = await pem(rsa.privateKey);

/** A JWS-shaped string with this payload, unsigned: Apple's own answer (it comes over TLS), or a forged phone JWS. */
const jws = (p: object) => `${b64urlText('{"alg":"ES256"}')}.${b64urlText(JSON.stringify(p))}.c2ln`;
/** Security batch S step 5: the account tokens of the two test players (as client/seal.ts puts them on a purchase). */
const TOKEN_A = await sealAccount('user-a');
const TOKEN_B = await sealAccount('user-b');
const appleTx = (o: Record<string, unknown> = {}) => ({
  bundleId: 'com.steveglanz.horders', productId: 'horders.seal', transactionId: '2000000999', originalTransactionId: '2000000123',
  environment: 'Production', appAccountToken: TOKEN_A, ...o,
});

/** A phone JWS signed by the test chain (tests/fixtures/applejws.json), as StoreKit hands one to the buying Apple ID. */
const leafKey = await subtle.importKey('pkcs8', Uint8Array.from(atob(fx.leafKey), (c) => c.charCodeAt(0)), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
async function signedJws(p: object): Promise<string> {
  const input = `${b64urlText(JSON.stringify({ alg: 'ES256', x5c: [fx.leaf, fx.mid, fx.root] }))}.${b64urlText(JSON.stringify(p))}`;
  const sig = new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, leafKey, new TextEncoder().encode(input)));
  let b = '';
  for (const x of sig) b += String.fromCharCode(x);
  return `${input}.${btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}
// The test chain was made 18 Dec 2026 and is valid for about 19 years.
const SIGNED_AT = Date.UTC(2027, 5, 1);
const GOOD_TOKEN = 'abcdefghijklmnop.AO-J1Oz_token';

interface World {
  apple: Record<string, unknown> | 'down' | 404;
  appleSandbox?: Record<string, unknown> | 404;
  google: Record<string, unknown> | 'down' | 404;
  rows: Map<string, { user: string; refunded: boolean; store: string; proof: string }>;
  holds: Set<string>;
  calls: string[];
  keys: boolean;
}

function deps(w: World): Deps {
  const env: Record<string, string> = {
    SUPABASE_URL: 'https://db.test',
    SUPABASE_PUBLISHABLE_KEYS: '{"default":"pub"}',
    SUPABASE_SECRET_KEYS: '{"default":"sec"}',
  };
  if (w.keys) {
    Object.assign(env, {
      APPLE_IAP_ISSUER_ID: 'issuer-1', APPLE_IAP_KEY_ID: 'KEY123', APPLE_IAP_PRIVATE_KEY: EC_PEM,
      GOOGLE_PLAY_SERVICE_ACCOUNT: JSON.stringify({ client_email: 'seal@test.iam.gserviceaccount.com', private_key: RSA_PEM }),
    });
  }
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
  const fake = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = String(input);
    w.calls.push(url);
    const headers = new Headers(init?.headers);
    if (url === 'https://db.test/auth/v1/user') {
      const a = headers.get('Authorization');
      return a === 'Bearer player-a' ? json({ id: 'user-a' }) : a === 'Bearer player-b' ? json({ id: 'user-b' }) : json({}, 401);
    }
    if (url.startsWith('https://db.test/rest/v1/rpc/')) {
      if (headers.get('apikey') !== 'sec') return json({}, 401);
      const a = JSON.parse(String(init?.body)) as Record<string, unknown>;
      const brokenFor = (u: string) => [...w.rows.values()].some((r) => r.user === u && !r.refunded);
      if (url.endsWith('/seal_store')) {
        const prev = w.rows.get(a.p_purchase as string);
        const moved = !!prev && prev.user !== a.p_user;
        // Migration 0018: landing on a save needs proof or that save's own account token.
        const own = typeof a.p_account === 'string' && a.p_account === await sealAccount(a.p_user as string);
        if ((!prev || moved) && a.p_proven !== true && !own) return json({ ok: false, reason: 'not_yours' });
        w.holds.add(`${a.p_user}|${a.p_purchase}`);
        w.rows.set(a.p_purchase as string, { user: a.p_user as string, refunded: a.p_refunded as boolean, store: a.p_store as string, proof: a.p_proof as string });
        return json({ ok: true, moved, broken: brokenFor(a.p_user as string) });
      }
      if (url.endsWith('/seal_status')) {
        const u = a.p_user as string;
        const live = [...w.rows.entries()].filter(([, r]) => r.user === u && !r.refunded)
          .map(([id, r]) => ({ purchase_id: id, store: r.store, proof: r.proof, user_id: r.user }));
        const known = [...w.holds].some((h) => h.startsWith(`${u}|`));
        return json({ ok: true, broken: brokenFor(u), known, live });
      }
    }
    if (url.startsWith(`${APPLE_PROD}/inApps/v1/transactions/`) || url.startsWith(`${APPLE_SANDBOX}/inApps/v1/transactions/`)) {
      const a = headers.get('Authorization') ?? '';
      expect(jwsPayload(a.replace(/^Bearer /, ''))?.aud).toBe('appstoreconnect-v1');
      const ans = url.startsWith(APPLE_SANDBOX) ? (w.appleSandbox ?? 404) : w.apple;
      if (ans === 'down') return json({}, 500);
      if (ans === 404) return json({ errorCode: 4040010 }, 404);
      return json({ signedTransactionInfo: jws(ans) });
    }
    if (url === GOOGLE_TOKEN_URL) return json({ access_token: 'ya29.test', expires_in: 3600 });
    if (url.includes('/purchases/products/horders.seal/tokens/')) {
      expect(headers.get('Authorization')).toBe('Bearer ya29.test');
      if (w.google === 'down') return json({}, 503);
      if (w.google === 404) return json({}, 404);
      return json(w.google);
    }
    throw new Error(`unexpected fetch ${url}`);
  };
  return { env: (k) => env[k], fetch: fake as typeof fetch, nowSec: () => 1_800_000_000, appleRoot: fx.root };
}

function world(o: Partial<World> = {}): World {
  return { apple: appleTx(), google: { purchaseState: 0, orderId: 'GPA.1111-2222-3333-44444', productId: 'horders.seal' }, rows: new Map(), holds: new Set(), calls: [], keys: true, ...o };
}

async function post(w: World, body: unknown, player = 'player-a') {
  const res = await handle(new Request('https://fn.test/seal-verify', {
    method: 'POST', headers: { Authorization: `Bearer ${player}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }), deps(w));
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}
const buyIos = (w: World, player?: string) => post(w, { action: 'store', platform: 'ios', token: jws(appleTx()) }, player);
const buyAndroid = (w: World, player?: string) => post(w, { action: 'store', platform: 'android', token: GOOD_TOKEN }, player);

describe('judging the store answers', () => {
  it('Apple: the Seal, ours, not revoked', () => {
    expect(judgeApple(appleTx())).toEqual({ ok: true, id: 'apple:2000000123', refunded: false, account: TOKEN_A });
    expect(judgeApple(appleTx({ appAccountToken: undefined }))).toEqual({ ok: true, id: 'apple:2000000123', refunded: false, account: null });
    expect(judgeApple(appleTx({ productId: 'other.thing' }))).toEqual({ ok: false, reason: 'wrong_product' });
    expect(judgeApple(appleTx({ bundleId: 'com.someone.else' }))).toEqual({ ok: false, reason: 'wrong_app' });
    expect(judgeApple(appleTx({ revocationDate: 1_790_000_000_000 }))).toEqual({ ok: true, id: 'apple:2000000123', refunded: true, account: TOKEN_A });
    expect(judgeApple(null)).toEqual({ ok: false, reason: 'bad_input' });
  });
  it('Google: 0 purchased, 1 canceled (refund), 2 pending', () => {
    expect(judgeGoogle({ purchaseState: 0, orderId: 'GPA.1' }, 'h')).toEqual({ ok: true, id: 'google:GPA.1', refunded: false, account: null });
    expect(judgeGoogle({ purchaseState: 1, orderId: 'GPA.1', obfuscatedExternalAccountId: TOKEN_B.toUpperCase() }, 'h'))
      .toEqual({ ok: true, id: 'google:GPA.1', refunded: true, account: TOKEN_B });
    expect(judgeGoogle({ purchaseState: 2, orderId: 'GPA.1' }, 'h')).toEqual({ ok: false, reason: 'pending' });
    expect(judgeGoogle({ purchaseState: 0, orderId: 'GPA.1', productId: 'coins' }, 'h')).toEqual({ ok: false, reason: 'wrong_product' });
    expect(judgeGoogle({ purchaseState: 0 }, 'abc')).toEqual({ ok: true, id: 'google:token:abc', refunded: false, account: null });
  });
  it("reads only a transaction id from the phone's JWS", () => {
    expect(appleTxId(jws(appleTx()))).toBe('2000000999');
    expect(appleTxId(jws({ transactionId: '../../x' }))).toBeNull();
    expect(appleTxId('not a jws')).toBeNull();
  });
});

describe('the JWTs it signs', () => {
  it('Apple: ES256 with kid, iss, aud appstoreconnect-v1, bid, at most an hour', async () => {
    const t = await appleJwt({ issuer: 'iss-1', keyId: 'KID9', privateKey: EC_PEM }, 1000);
    const [h, p, s] = t.split('.');
    expect(JSON.parse(new TextDecoder().decode(fromB64url(h)))).toEqual({ alg: 'ES256', kid: 'KID9', typ: 'JWT' });
    const body = jwsPayload(t)!;
    expect(body).toMatchObject({ iss: 'iss-1', iat: 1000, aud: 'appstoreconnect-v1', bid: 'com.steveglanz.horders' });
    expect((body.exp as number) - 1000).toBeLessThanOrEqual(3600);
    const ok = await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, ec.publicKey, fromB64url(s), new TextEncoder().encode(`${h}.${p}`));
    expect(ok).toBe(true);
  });
  it('Google: RS256 grant for the androidpublisher scope', async () => {
    const t = await googleGrant({ client_email: 'a@b.iam.gserviceaccount.com', private_key: RSA_PEM }, 1000);
    const [h, p, s] = t.split('.');
    expect(jwsPayload(t)).toMatchObject({ iss: 'a@b.iam.gserviceaccount.com', scope: 'https://www.googleapis.com/auth/androidpublisher', aud: GOOGLE_TOKEN_URL });
    const ok = await subtle.verify({ name: 'RSASSA-PKCS1-v1_5' }, rsa.publicKey, fromB64url(s), new TextEncoder().encode(`${h}.${p}`));
    expect(ok).toBe(true);
  });
  it('takes a private key whose newlines came through a secret as \\n', async () => {
    const t = await appleJwt({ issuer: 'i', keyId: 'k', privateKey: EC_PEM.replace(/\n/g, '\\n') }, 1);
    expect(t.split('.')).toHaveLength(3);
  });
});

describe('seal-verify', () => {
  it('a valid Apple purchase is stored and breaks the Seal', async () => {
    const w = world();
    const r = await buyIos(w);
    expect(r).toEqual({ status: 200, body: { ok: true, broken: true, refunded: false } });
    expect(w.rows.get('apple:2000000123')).toEqual({ user: 'user-a', refunded: false, store: 'apple', proof: '2000000999' });
  });
  it('Apple sandbox (App Review, TestFlight): production 404, then the sandbox', async () => {
    const w = world({ apple: 404, appleSandbox: appleTx({ environment: 'Sandbox' }) });
    expect((await buyIos(w)).body).toEqual({ ok: true, broken: true, refunded: false });
    expect(w.calls.filter((c) => c.includes('/inApps/'))).toHaveLength(2);
  });
  it('a transaction neither Apple environment knows is refused', async () => {
    const w = world({ apple: 404 });
    expect((await buyIos(w)).body).toEqual({ ok: false, reason: 'not_found' });
    expect(w.rows.size).toBe(0);
  });
  it('the wrong product or the wrong app is refused and nothing is stored', async () => {
    for (const apple of [appleTx({ productId: 'horders.coins' }), appleTx({ bundleId: 'com.other.app' })]) {
      const w = world({ apple });
      expect((await buyIos(w)).body.ok).toBe(false);
      expect(w.rows.size).toBe(0);
    }
  });
  it('a refunded receipt is stored as refunded and does not break the Seal', async () => {
    const w = world({ apple: appleTx({ revocationDate: 1_790_000_000_000 }) });
    expect((await buyIos(w)).body).toEqual({ ok: true, broken: false, refunded: true });
  });
  it('a valid Google purchase is stored; pending is refused (the phone waits)', async () => {
    const w = world();
    expect((await buyAndroid(w)).body).toEqual({ ok: true, broken: true, refunded: false });
    expect([...w.rows.keys()]).toEqual(['google:GPA.1111-2222-3333-44444']);
    const p = world({ google: { purchaseState: 2, orderId: 'GPA.9' } });
    expect((await buyAndroid(p)).body).toEqual({ ok: false, reason: 'pending' });
  });
  it('a token Google does not know is refused', async () => {
    expect((await buyAndroid(world({ google: 404 }))).body).toEqual({ ok: false, reason: 'not_found' });
  });
  it('a replayed token: shown from another save it moves there, one save at a time', async () => {
    const w = world();
    await buyAndroid(w, 'player-a');
    expect((await buyAndroid(w, 'player-b')).body).toEqual({ ok: true, broken: true, refunded: false });
    expect(w.rows.get('google:GPA.1111-2222-3333-44444')!.user).toBe('user-b');
    // The save it left reads known and not broken: the phone re-seals on its next check.
    const s = await post(w, { action: 'status' }, 'player-a');
    expect(s.body).toEqual({ ok: true, broken: false, known: true });
  });
  it('store down or keys missing: 503, nothing stored, so the phone acknowledges nothing and retries', async () => {
    const down = world({ google: 'down' });
    expect(await buyAndroid(down)).toEqual({ status: 503, body: { ok: false, reason: 'store_down' } });
    const nokey = world({ keys: false });
    expect(await buyIos(nokey)).toEqual({ status: 503, body: { ok: false, reason: 'no_key' } });
    expect(down.rows.size + nokey.rows.size).toBe(0);
  });
  it('status asks the store again: a refund re-seals, a store that is down changes nothing', async () => {
    const w = world();
    await buyIos(w);
    expect((await post(w, { action: 'status' })).body).toEqual({ ok: true, broken: true, known: true });
    w.apple = 'down';
    expect((await post(w, { action: 'status' })).body).toEqual({ ok: true, broken: true, known: true });
    w.apple = appleTx({ revocationDate: 1_790_000_000_000 });
    expect((await post(w, { action: 'status' })).body).toEqual({ ok: true, broken: false, known: true });
    expect(w.rows.get('apple:2000000123')!.refunded).toBe(true);
  });
  it('a player who never bought: not known (the phone leaves its Seal alone)', async () => {
    expect((await post(world(), { action: 'status' })).body).toEqual({ ok: true, broken: false, known: false });
  });
  it('needs a signed-in player and a known action', async () => {
    expect((await post(world(), { action: 'status' }, 'nobody')).status).toBe(401);
    expect((await post(world(), { action: 'give me the seal' })).body).toEqual({ ok: false, reason: 'bad_input' });
    expect((await post(world(), { action: 'store', platform: 'ios', token: 'xx' })).body).toEqual({ ok: false, reason: 'bad_input' });
    expect((await post(world(), { action: 'store', platform: 'android', token: 'bad/../token' })).body).toEqual({ ok: false, reason: 'bad_input' });
  });
  it('GET says which store keys are set, never the keys', async () => {
    const res = await handle(new Request('https://fn.test/seal-verify'), deps(world()));
    expect(await res.json()).toEqual({ ok: true, apple: true, google: true });
    const none = await handle(new Request('https://fn.test/seal-verify'), deps(world({ keys: false })));
    expect(await none.json()).toEqual({ ok: true, apple: false, google: false });
  });
});

describe('security batch S step 5: a Seal purchase is bound to the player (security.md H6)', () => {
  const stolen = { action: 'store', platform: 'ios', token: jws({ transactionId: '2000000999' }) };
  it("a stolen transaction id (A's purchase, an unsigned JWS from B) is refused and the Seal stays with A", async () => {
    const w = world();
    expect((await buyIos(w, 'player-a')).body).toEqual({ ok: true, broken: true, refunded: false });
    expect(await post(w, stolen, 'player-b')).toEqual({ status: 200, body: { ok: false, reason: 'not_yours' } });
    expect(w.rows.get('apple:2000000123')!.user).toBe('user-a');
    expect((await post(w, { action: 'status' }, 'player-a')).body).toEqual({ ok: true, broken: true, known: true });
    expect((await post(w, { action: 'status' }, 'player-b')).body).toEqual({ ok: true, broken: false, known: false });
  });
  it('a stolen id of a purchase that carries no token (bought signed out, or Family Sharing) is refused too', async () => {
    const w = world({ apple: appleTx({ appAccountToken: undefined }) });
    expect((await post(w, stolen, 'player-b')).body).toEqual({ ok: false, reason: 'not_yours' });
    expect(w.rows.size).toBe(0);
  });
  it("a forged chain (the test root's bytes, an intermediate signed by another key) proves nothing", async () => {
    const w = world();
    await buyIos(w, 'player-a');
    const header = b64urlText(JSON.stringify({ alg: 'ES256', x5c: [fx.leaf, fx.evilMid, fx.root] }));
    const good = await signedJws(appleTx({ signedDate: SIGNED_AT }));
    const forged = `${header}.${good.split('.').slice(1).join('.')}`;
    expect((await post(w, { action: 'store', platform: 'ios', token: forged }, 'player-b')).body).toEqual({ ok: false, reason: 'not_yours' });
  });
  it("restore on a fresh install: a new save with Apple's signed JWS takes the purchase", async () => {
    const w = world();
    await buyIos(w, 'player-a');
    const token = await signedJws(appleTx({ signedDate: SIGNED_AT }));
    expect((await post(w, { action: 'store', platform: 'ios', token }, 'player-b')).body).toEqual({ ok: true, broken: true, refunded: false });
    expect(w.rows.get('apple:2000000123')!.user).toBe('user-b');
  });
  it('a JWS edited after Apple signed it (another transaction id) proves nothing', async () => {
    const w = world();
    await buyIos(w, 'player-a');
    const other = await signedJws(appleTx({ signedDate: SIGNED_AT, transactionId: '2000000555' }));
    const [h, , sig] = other.split('.');
    const swapped = `${h}.${b64urlText(JSON.stringify(appleTx({ signedDate: SIGNED_AT })))}.${sig}`;
    expect((await post(w, { action: 'store', platform: 'ios', token: swapped }, 'player-b')).body).toEqual({ ok: false, reason: 'not_yours' });
  });
  it('bought from this save (its own token), an unsigned JWS still stores: the token is the fallback', async () => {
    const w = world({ apple: appleTx({ appAccountToken: TOKEN_B }) });
    expect((await post(w, stolen, 'player-b')).body).toEqual({ ok: true, broken: true, refunded: false });
  });
  it('Google: the purchase token is the proof (receipts show the order number, not the token), so restore works', async () => {
    const w = world({ google: { purchaseState: 0, orderId: 'GPA.1111-2222-3333-44444', obfuscatedExternalAccountId: TOKEN_A } });
    await buyAndroid(w, 'player-a');
    expect((await buyAndroid(w, 'player-b')).body).toEqual({ ok: true, broken: true, refunded: false });
  });
  it('fake-store paths are unchanged: the cloud server refuses a fake proof, and not_yours reads as refused', async () => {
    const { cloudSealServer } = await import('../client/seal');
    const tx = (platform: 'fake' | 'ios') => ({ id: '1', product: 'horders.seal', pending: false, finished: false, proof: { platform, token: 't' } }) as never;
    const s = cloudSealServer(async () => ({ ok: false, reason: 'not_yours' }));
    expect(await s.store(tx('ios'))).toBe('refused');
    expect(await s.store(tx('fake'))).toBe('refused');
  });
  it("the phone's account token is sealAccount(player id), and none when signed out", async () => {
    const { accountToken } = await import('../client/seal');
    expect(await accountToken(async () => 'user-a')).toBe(TOKEN_A);
    expect(TOKEN_A).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(await accountToken(async () => null)).toBeUndefined();
    expect(await accountToken(async () => { throw new Error('offline'); })).toBeUndefined();
  });
});
