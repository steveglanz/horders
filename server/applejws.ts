/**
 * Security batch S step 5 (docs/design/security.md H6): checks that a signed transaction the phone sent really was signed
 * by Apple, so a transaction id alone (from a shared receipt or screenshot) can't move someone's First Seal to another
 * save. StoreKit 2 hands the phone each transaction as a JWS (`jwsRepresentation`): ES256, with the signing chain in the
 * header's `x5c` (leaf, Apple's WWDR intermediate, Apple Root CA - G3). Only a phone signed in to the buying Apple ID
 * gets it; receipts and screenshots don't show it.
 *
 * What is checked, as Apple's own App Store Server Library does (its SignedDataVerifier):
 * the chain's root is byte for byte Apple Root CA - G3 (pinned below); the intermediate carries Apple's WWDR marker
 * (OID 1.2.840.113635.100.6.2.1) and is a CA; the leaf carries the App Store receipt-signing marker
 * (1.2.840.113635.100.6.11.1); each certificate is signed by the next and was valid at the transaction's signedDate
 * (Apple's library uses signedDate when it doesn't check revocation online, and so do we); the JWS is signed by the leaf.
 * https://github.com/apple/app-store-server-library-node (jws_verification.ts),
 * https://developer.apple.com/documentation/appstoreserverapi/jwstransaction
 *
 * The pinned root came from https://www.apple.com/certificateauthority/AppleRootCA-G3.cer (583 bytes, SHA-256
 * 63:34:3A:BF:B8:9A:6A:03:EB:B5:7E:9B:3F:5F:A7:BE:7C:4F:5C:75:6F:30:17:B3:A8:C4:88:C3:65:3E:91:79, valid to 2039).
 * Pure WebCrypto and a small DER reader: no network, runs in Deno (Edge Functions) and Node (tests).
 */

export const APPLE_ROOT_G3 = 'MIICQzCCAcmgAwIBAgIILcX8iNLFS5UwCgYIKoZIzj0EAwMwZzEbMBkGA1UEAwwSQXBwbGUgUm9vdCBDQSAtIEczMSYwJAYDVQQLDB1BcHBsZSBDZXJ0aWZpY2F0aW9uIEF1dGhvcml0eTETMBEGA1UECgwKQXBwbGUgSW5jLjELMAkGA1UEBhMCVVMwHhcNMTQwNDMwMTgxOTA2WhcNMzkwNDMwMTgxOTA2WjBnMRswGQYDVQQDDBJBcHBsZSBSb290IENBIC0gRzMxJjAkBgNVBAsMHUFwcGxlIENlcnRpZmljYXRpb24gQXV0aG9yaXR5MRMwEQYDVQQKDApBcHBsZSBJbmMuMQswCQYDVQQGEwJVUzB2MBAGByqGSM49AgEGBSuBBAAiA2IABJjpLz1AcqTtkyJygRMc3RCV8cWjTnHcFBbZDuWmBSp3ZHtfTjjTuxxEtX/1H7YyYl3J6YRbTzBPEVoA/VhYDKX1DyxNB0cTddqXl5dvMVztK517IDvYuVTZXpmkOlEKMaNCMEAwHQYDVR0OBBYEFLuw3qFYM4iapIqZ3r6966/ayySrMA8GA1UdEwEB/wQFMAMBAf8wDgYDVR0PAQH/BAQDAgEGMAoGCCqGSM49BAMDA2gAMGUCMQCD6cHEFl4aXTQY2e3v9GwOAEZLuN+yRhHFD/3meoyhpmvOwgPUnPWTxnS4at+qIxUCMG1mihDK1A3UT82NQz60imOlM27jbdoXt2QfyFMm+YhidDkLF1vLUagM6BgD56KyKA==';

const OID_EC_KEY = '1.2.840.10045.2.1';
const CURVES: Record<string, { name: 'P-256' | 'P-384'; size: number }> = {
  '1.2.840.10045.3.1.7': { name: 'P-256', size: 32 },
  '1.3.132.0.34': { name: 'P-384', size: 48 },
};
const SIG_HASH: Record<string, 'SHA-256' | 'SHA-384'> = {
  '1.2.840.10045.4.3.2': 'SHA-256',
  '1.2.840.10045.4.3.3': 'SHA-384',
};
export const OID_WWDR = '1.2.840.113635.100.6.2.1';
export const OID_RECEIPT_SIGNER = '1.2.840.113635.100.6.11.1';
const OID_BASIC_CONSTRAINTS = '2.5.29.19';

// ---------------------------------------------------------------------------------------------------------------
// DER, only as much as an X.509 certificate needs

interface Der { tag: number; start: number; body: number; end: number }

function der(b: Uint8Array, at: number): Der {
  if (at + 2 > b.length) throw new Error('der: short');
  const tag = b[at];
  let p = at + 1;
  let len = b[p++];
  if (len & 0x80) {
    const n = len & 0x7f;
    if (n < 1 || n > 3) throw new Error('der: length');
    len = 0;
    for (let i = 0; i < n; i++) len = len * 256 + b[p++];
  }
  const end = p + len;
  if (end > b.length) throw new Error('der: overrun');
  return { tag, start: at, body: p, end };
}

function kids(b: Uint8Array, n: Der): Der[] {
  const out: Der[] = [];
  let p = n.body;
  while (p < n.end) {
    const k = der(b, p);
    out.push(k);
    p = k.end;
  }
  if (p !== n.end) throw new Error('der: children');
  return out;
}

function oid(b: Uint8Array, n: Der): string {
  if (n.tag !== 0x06) throw new Error('der: not an oid');
  const parts: number[] = [];
  let v = 0;
  for (let i = n.body; i < n.end; i++) {
    v = v * 128 + (b[i] & 0x7f);
    if (!(b[i] & 0x80)) {
      if (parts.length === 0) parts.push(v < 80 ? Math.floor(v / 40) : 2, v < 80 ? v % 40 : v - 80);
      else parts.push(v);
      v = 0;
    }
  }
  return parts.join('.');
}

function time(b: Uint8Array, n: Der): number {
  const s = new TextDecoder().decode(b.subarray(n.body, n.end));
  const m = n.tag === 0x17 ? /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(s) : n.tag === 0x18 ? /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(s) : null;
  if (!m) throw new Error('der: time');
  let y = Number(m[1]);
  if (n.tag === 0x17) y += y < 50 ? 2000 : 1900;
  return Date.UTC(y, Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6]));
}

const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);

/** One certificate, read far enough to check a chain. */
export interface Cert {
  raw: Uint8Array;
  tbs: Uint8Array<ArrayBuffer>;
  sigHash: 'SHA-256' | 'SHA-384';
  sig: Uint8Array;
  issuer: Uint8Array;
  subject: Uint8Array;
  notBefore: number;
  notAfter: number;
  spki: Uint8Array<ArrayBuffer>;
  curve: { name: 'P-256' | 'P-384'; size: number };
  exts: Map<string, Uint8Array>;
}

export function readCert(raw: Uint8Array): Cert {
  const top = der(raw, 0);
  if (top.tag !== 0x30 || top.end !== raw.length) throw new Error('cert: shape');
  const [tbsN, algN, sigN] = kids(raw, top);
  if (!tbsN || !algN || !sigN || sigN.tag !== 0x03 || raw[sigN.body] !== 0) throw new Error('cert: shape');
  const sigHash = SIG_HASH[oid(raw, kids(raw, algN)[0])];
  if (!sigHash) throw new Error('cert: signature algorithm');
  let f = kids(raw, tbsN);
  if (f[0]?.tag === 0xa0) f = f.slice(1);
  const [, , issuerN, validityN, subjectN, spkiN, ...rest] = f;
  if (!spkiN) throw new Error('cert: shape');
  const [nb, na] = kids(raw, validityN);
  const [keyAlg] = kids(raw, spkiN);
  const [keyType, curveOid] = kids(raw, keyAlg);
  if (oid(raw, keyType) !== OID_EC_KEY) throw new Error('cert: not an EC key');
  const curve = CURVES[oid(raw, curveOid)];
  if (!curve) throw new Error('cert: curve');
  const exts = new Map<string, Uint8Array>();
  const extsN = rest.find((n) => n.tag === 0xa3);
  if (extsN) {
    for (const e of kids(raw, kids(raw, extsN)[0])) {
      const parts = kids(raw, e);
      const value = parts[parts.length - 1];
      exts.set(oid(raw, parts[0]), raw.slice(value.body, value.end));
    }
  }
  return {
    raw,
    tbs: raw.slice(tbsN.start, tbsN.end),
    sigHash,
    sig: raw.slice(sigN.body + 1, sigN.end),
    issuer: raw.slice(issuerN.start, issuerN.end),
    subject: raw.slice(subjectN.start, subjectN.end),
    notBefore: time(raw, nb),
    notAfter: time(raw, na),
    spki: raw.slice(spkiN.start, spkiN.end),
    curve,
    exts,
  };
}

/** A DER ECDSA-Sig-Value (SEQUENCE of r, s) as WebCrypto's r||s, each `size` bytes. */
export function derSigToRaw(sig: Uint8Array, size: number): Uint8Array<ArrayBuffer> {
  const seq = der(sig, 0);
  const [r, s] = kids(sig, seq);
  const out = new Uint8Array(size * 2);
  for (const [i, n] of [r, s].entries()) {
    let v = sig.subarray(n.body, n.end);
    while (v.length > size && v[0] === 0) v = v.subarray(1);
    if (v.length > size) throw new Error('sig: too long');
    out.set(v, i * size + (size - v.length));
  }
  return out;
}

function isCa(c: Cert): boolean {
  const v = c.exts.get(OID_BASIC_CONSTRAINTS);
  if (!v) return false;
  const seq = der(v, 0);
  const first = kids(v, seq)[0];
  return !!first && first.tag === 0x01 && v[first.body] !== 0;
}

const key = (c: Cert) => crypto.subtle.importKey('spki', c.spki, { name: 'ECDSA', namedCurve: c.curve.name }, false, ['verify']);

/** Whether `child` is signed by `parent`'s key and names it as its issuer. */
export async function signedBy(child: Cert, parent: Cert): Promise<boolean> {
  if (!same(child.issuer, parent.subject)) return false;
  try {
    return await crypto.subtle.verify({ name: 'ECDSA', hash: child.sigHash }, await key(parent), derSigToRaw(child.sig, parent.curve.size), child.tbs);
  } catch {
    return false;
  }
}

function fromB64(s: string): Uint8Array<ArrayBuffer> {
  const t = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(t + '='.repeat((4 - (t.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * The payload of a JWS that Apple signed, or null if anything about it isn't Apple's (or isn't a JWS at all).
 * `root`: the trusted root's DER, base64 (tests pass their own; the game uses APPLE_ROOT_G3).
 */
export async function verifyAppleJws(jws: unknown, root: string = APPLE_ROOT_G3, nowMs = Date.now()): Promise<Record<string, unknown> | null> {
  try {
    if (typeof jws !== 'string' || jws.length > 64 * 1024) return null;
    const parts = jws.split('.');
    if (parts.length !== 3) return null;
    const header = JSON.parse(new TextDecoder().decode(fromB64(parts[0]))) as { alg?: unknown; x5c?: unknown };
    if (header.alg !== 'ES256' || !Array.isArray(header.x5c) || header.x5c.length !== 3) return null;
    const payload = JSON.parse(new TextDecoder().decode(fromB64(parts[1]))) as unknown;
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
    const p = payload as Record<string, unknown>;
    const raws = header.x5c.map((c) => (typeof c === 'string' ? fromB64(c) : new Uint8Array()));
    if (!same(raws[2], fromB64(root))) return null;
    const [leaf, mid, top] = raws.map(readCert);
    if (!mid.exts.has(OID_WWDR) || !isCa(mid) || !isCa(top)) return null;
    if (!leaf.exts.has(OID_RECEIPT_SIGNER)) return null;
    const at = typeof p.signedDate === 'number' && Number.isFinite(p.signedDate) ? p.signedDate : nowMs;
    if ([leaf, mid, top].some((c) => at < c.notBefore || at > c.notAfter)) return null;
    if (leaf.curve.name !== 'P-256') return null;
    if (!(await signedBy(mid, top)) || !(await signedBy(leaf, mid))) return null;
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, await key(leaf), fromB64(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
    return ok ? p : null;
  } catch {
    return null;
  }
}
