/**
 * Batch 10 step 5 (docs/design/free-part.md "Restore, other phones, Family Sharing, offline", item 4 of its build list):
 * the pure half of the `seal-verify` server check. No network and no Deno here, so tests drive every answer.
 *
 * The phone sends what its store gave it (client/seal.ts SealProof): Apple's signed transaction (a JWS) or Google's
 * purchase token. Nothing the phone sends is trusted. seal-verify asks the store itself, with the game's own keys:
 *
 * - **Apple**: App Store Server API "Get Transaction Info", GET https://api.storekit.apple.com/inApps/v1/transactions/{id}
 *   (sandbox: api.storekit-sandbox.apple.com; Apple's advice is production first, sandbox on error 4040010), with a JWT
 *   signed ES256 by the In-App Purchase key (header alg/kid/typ; payload iss, iat, exp at most 60 min, aud
 *   "appstoreconnect-v1", bid). The answer's `signedTransactionInfo` came from Apple over TLS, so its payload is read
 *   (not its certificate chain). The phone's JWS is only read for the transaction id to ask about.
 *   https://developer.apple.com/documentation/appstoreserverapi/generating-json-web-tokens-for-api-requests
 * - **Google**: Play Developer API purchases.products.get, GET https://androidpublisher.googleapis.com/androidpublisher/
 *   v3/applications/{package}/purchases/products/{product}/tokens/{token}, with an OAuth token for a service account
 *   (scope androidpublisher). purchaseState 0 = Purchased, 1 = Canceled, 2 = Pending.
 *   https://developers.google.com/android-publisher/api-ref/rest/v3/purchases.products
 *   A refunded one-time product reads purchaseState 1 there (reported by developers, not in Google's page); the
 *   Voided Purchases API and real-time notifications are the fuller signal, left for later (closed-test.md D3).
 */

export const APP_ID = 'com.steveglanz.horders';
export const SEAL_PRODUCT = 'horders.seal';

export const APPLE_PROD = 'https://api.storekit.apple.com';
export const APPLE_SANDBOX = 'https://api.storekit-sandbox.apple.com';
export const GOOGLE_API = 'https://androidpublisher.googleapis.com/androidpublisher/v3';
export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const GOOGLE_SCOPE = 'https://www.googleapis.com/auth/androidpublisher';

/** What the store says about one purchase of the Seal. `id` is the purchase's own id (one row per purchase). */
export type Judged =
  | { ok: true; id: string; refunded: boolean; account: string | null }
  | { ok: false; reason: 'wrong_app' | 'wrong_product' | 'pending' | 'not_found' | 'bad_input' };

/**
 * Security batch S step 5 (security.md H6): the account token the game puts on a purchase of the Seal, made from the
 * buying place's player id (Supabase's auth user id). Apple keeps it as the transaction's `appAccountToken` (which must
 * be a UUID), Google as `obfuscatedExternalAccountId` (which must not be personal data in clear: this is a hash). It is
 * the first 16 bytes of SHA-256("horders-seal:" + id) written as a version-8 UUID, lower case. Migration
 * 0018_seal_bound.sql's seal_account() makes the same string in SQL; tools/sealsqlcheck.sh checks they agree.
 */
export async function sealAccount(userId: string): Promise<string> {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', utf8(`horders-seal:${userId.toLowerCase()}`))).slice(0, 16);
  b[6] = (b[6] & 0x0f) | 0x80;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** A store's account token, as the server compares it (lower case UUID-ish), or null when there is none. */
export function accountOf(v: unknown): string | null {
  return typeof v === 'string' && /^[0-9A-Fa-f-]{32,64}$/.test(v) ? v.toLowerCase() : null;
}

// ---------------------------------------------------------------------------------------------------------------
// Base64url and JWS

export function b64url(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const utf8 = (s: string) => new TextEncoder().encode(s);
export const b64urlText = (s: string) => b64url(utf8(s));

export function fromB64url(s: string): Uint8Array<ArrayBuffer> {
  const t = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(t + '='.repeat((4 - (t.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** A compact JWS's payload as JSON, unchecked. Null when it isn't one. */
export function jwsPayload(jws: unknown): Record<string, unknown> | null {
  if (typeof jws !== 'string' || jws.length > 64 * 1024) return null;
  const parts = jws.split('.');
  if (parts.length !== 3) return null;
  try {
    const v = JSON.parse(new TextDecoder().decode(fromB64url(parts[1]))) as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** The transaction id to ask Apple about, from the phone's JWS (untrusted: only used to ask). */
export function appleTxId(jws: unknown): string | null {
  const p = jwsPayload(jws);
  const id = p?.transactionId;
  return typeof id === 'string' && /^\d{1,32}$/.test(id) ? id : null;
}

/** Apple's answer (the decoded `signedTransactionInfo` from Get Transaction Info) for the Seal. */
export function judgeApple(p: Record<string, unknown> | null, bundle = APP_ID): Judged {
  if (!p) return { ok: false, reason: 'bad_input' };
  if (p.bundleId !== bundle) return { ok: false, reason: 'wrong_app' };
  if (p.productId !== SEAL_PRODUCT) return { ok: false, reason: 'wrong_product' };
  // One row per purchase: a restore on another device or a family member's copy carries the same originalTransactionId
  // only for the same buyer (family members get their own), so that is the purchase's id.
  const id = p.originalTransactionId ?? p.transactionId;
  if (typeof id !== 'string' || !id) return { ok: false, reason: 'bad_input' };
  const refunded = p.revocationDate !== undefined && p.revocationDate !== null;
  return { ok: true, id: `apple:${id}`, refunded, account: accountOf(p.appAccountToken) };
}

/** Google's ProductPurchase for the Seal (asked for by product id, so the product is ours by the URL). */
export function judgeGoogle(p: Record<string, unknown> | null, tokenId: string): Judged {
  if (!p) return { ok: false, reason: 'bad_input' };
  if (p.productId !== undefined && p.productId !== SEAL_PRODUCT) return { ok: false, reason: 'wrong_product' };
  // orderId, or for a purchase with none (license testers' test orders may lack one) the token's hash.
  const order = typeof p.orderId === 'string' && p.orderId ? p.orderId : tokenId ? `token:${tokenId}` : null;
  const state = typeof p.purchaseState === 'number' ? p.purchaseState : Number(p.purchaseState ?? NaN);
  if (state === 2) return { ok: false, reason: 'pending' };
  if (!order) return { ok: false, reason: 'bad_input' };
  const account = accountOf(p.obfuscatedExternalAccountId);
  if (state === 1) return { ok: true, id: `google:${order}`, refunded: true, account };
  if (state === 0) return { ok: true, id: `google:${order}`, refunded: false, account };
  return { ok: false, reason: 'bad_input' };
}

/** SHA-256 hex of a string (a Play token's id when Google gives no orderId). */
export async function sha256Hex(s: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', utf8(s)));
  return [...d].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** A Play purchase token as it may go in a URL path (Google's are letters, digits, '.', '-', '_'). */
export function googleToken(t: unknown): string | null {
  return typeof t === 'string' && /^[A-Za-z0-9._-]{10,1024}$/.test(t) ? t : null;
}

// ---------------------------------------------------------------------------------------------------------------
// Signing (WebCrypto: Deno and Node both have it)

export function pemBody(pem: string): Uint8Array<ArrayBuffer> {
  const body = pem.replace(/-----(BEGIN|END)[^-]+-----/g, '').replace(/\\n/g, '').replace(/\s+/g, '');
  const bin = atob(body);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function sign(alg: 'ES256' | 'RS256', pem: string, header: object, payload: object): Promise<string> {
  const input = `${b64urlText(JSON.stringify(header))}.${b64urlText(JSON.stringify(payload))}`;
  const params = alg === 'ES256' ? { name: 'ECDSA', namedCurve: 'P-256' } : { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const key = await crypto.subtle.importKey('pkcs8', pemBody(pem), params, false, ['sign']);
  // WebCrypto's ECDSA signature is r||s (IEEE P1363), which is what JWS ES256 wants.
  const sig = await crypto.subtle.sign(alg === 'ES256' ? { name: 'ECDSA', hash: 'SHA-256' } : { name: 'RSASSA-PKCS1-v1_5' }, key, utf8(input));
  return `${input}.${b64url(new Uint8Array(sig))}`;
}

export interface AppleKey { issuer: string; keyId: string; privateKey: string; bundle?: string }

/** The App Store Server API token: ES256, 5 minutes. */
export function appleJwt(k: AppleKey, nowSec: number): Promise<string> {
  return sign('ES256', k.privateKey, { alg: 'ES256', kid: k.keyId, typ: 'JWT' },
    { iss: k.issuer, iat: nowSec, exp: nowSec + 300, aud: 'appstoreconnect-v1', bid: k.bundle ?? APP_ID });
}

export interface GoogleAccount { client_email: string; private_key: string }

/** The service account's grant (RFC 7523 JWT bearer), swapped at GOOGLE_TOKEN_URL for an access token. */
export function googleGrant(a: GoogleAccount, nowSec: number): Promise<string> {
  return sign('RS256', a.private_key, { alg: 'RS256', typ: 'JWT' },
    { iss: a.client_email, scope: GOOGLE_SCOPE, aud: GOOGLE_TOKEN_URL, iat: nowSec, exp: nowSec + 600 });
}
