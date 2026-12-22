// Security batch S step 5 (docs/design/security.md H6): server/applejws.ts, the check that a StoreKit JWS was signed by
// Apple. Uses the test chain in tests/fixtures/applejws.json (made with openssl, shaped like Apple's) and, for the real
// thing, Apple's own WWDR G6 intermediate checked against the pinned Apple Root CA - G3.
import { describe, expect, it } from 'vitest';
import { APPLE_ROOT_G3, OID_RECEIPT_SIGNER, OID_WWDR, derSigToRaw, readCert, signedBy, verifyAppleJws } from '../server/applejws';
import { b64urlText } from '../server/sealcheck';
import fx from './fixtures/applejws.json';

const subtle = globalThis.crypto.subtle;
const bytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const leafKey = await subtle.importKey('pkcs8', bytes(fx.leafKey), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
const AT = Date.UTC(2027, 5, 1);
const TX = { transactionId: '2000000999', bundleId: 'com.steveglanz.horders', productId: 'horders.seal', signedDate: AT };

async function sign(payload: object, x5c: string[] = [fx.leaf, fx.mid, fx.root], alg = 'ES256'): Promise<string> {
  const input = `${b64urlText(JSON.stringify({ alg, x5c }))}.${b64urlText(JSON.stringify(payload))}`;
  const sig = new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, leafKey, new TextEncoder().encode(input)));
  let b = '';
  for (const x of sig) b += String.fromCharCode(x);
  return `${input}.${btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

describe('verifyAppleJws', () => {
  it('a JWS signed through the trusted chain gives its payload', async () => {
    expect(await verifyAppleJws(await sign(TX), fx.root)).toEqual(TX);
  });
  it('the chain must end in the pinned root: the test chain is not Apple', async () => {
    expect(await verifyAppleJws(await sign(TX))).toBeNull();
    expect(await verifyAppleJws(await sign(TX), APPLE_ROOT_G3)).toBeNull();
  });
  it('an intermediate signed by another key, under the right root bytes, is refused', async () => {
    expect(await verifyAppleJws(await sign(TX, [fx.leaf, fx.evilMid, fx.root]), fx.root)).toBeNull();
  });
  it("a leaf without Apple's receipt-signing marker is refused", async () => {
    expect(await verifyAppleJws(await sign(TX, [fx.leafNoMark, fx.mid, fx.root]), fx.root)).toBeNull();
  });
  it('a chain in the wrong order or of the wrong length is refused', async () => {
    expect(await verifyAppleJws(await sign(TX, [fx.mid, fx.leaf, fx.root]), fx.root)).toBeNull();
    expect(await verifyAppleJws(await sign(TX, [fx.leaf, fx.root]), fx.root)).toBeNull();
  });
  it('a certificate not valid at signedDate is refused', async () => {
    expect(await verifyAppleJws(await sign({ ...TX, signedDate: Date.UTC(2060, 0, 1) }), fx.root)).toBeNull();
    expect(await verifyAppleJws(await sign({ ...TX, signedDate: Date.UTC(2020, 0, 1) }), fx.root)).toBeNull();
  });
  it('an edited payload, a wrong alg or junk is refused', async () => {
    const [h, , s] = (await sign(TX)).split('.');
    expect(await verifyAppleJws(`${h}.${b64urlText(JSON.stringify({ ...TX, transactionId: '1' }))}.${s}`, fx.root)).toBeNull();
    expect(await verifyAppleJws(await sign(TX, undefined, 'none'), fx.root)).toBeNull();
    for (const junk of [null, 42, '', 'a.b', 'a.b.c', 'x'.repeat(70_000)]) expect(await verifyAppleJws(junk, fx.root)).toBeNull();
  });
});

describe("Apple's real certificates", () => {
  it('the pinned root reads as Apple Root CA - G3 (P-384, a CA)', () => {
    const g3 = readCert(bytes(APPLE_ROOT_G3));
    expect(g3.raw.length).toBe(583);
    expect(g3.curve.name).toBe('P-384');
    expect(new TextDecoder().decode(g3.subject)).toContain('Apple Root CA - G3');
    expect(g3.notAfter).toBe(Date.UTC(2039, 3, 30, 18, 19, 6));
  });
  it("Apple's WWDR G6 intermediate carries the WWDR marker and is signed by the pinned root", async () => {
    const g3 = readCert(bytes(APPLE_ROOT_G3));
    const g6 = readCert(bytes(fx.appleWwdrG6));
    expect(g6.exts.has(OID_WWDR)).toBe(true);
    expect(g6.exts.has(OID_RECEIPT_SIGNER)).toBe(false);
    expect(await signedBy(g6, g3)).toBe(true);
    // And not by the test root.
    expect(await signedBy(g6, readCert(bytes(fx.root)))).toBe(false);
  });
});

describe('derSigToRaw', () => {
  it('pads short integers and drops a leading zero', () => {
    // SEQUENCE { INTEGER 0x00ff (with the sign byte), INTEGER 0x01 }
    const der = new Uint8Array([0x30, 0x07, 0x02, 0x02, 0x00, 0xff, 0x02, 0x01, 0x01]);
    const raw = derSigToRaw(der, 4);
    expect([...raw]).toEqual([0, 0, 0, 0xff, 0, 0, 0, 1]);
  });
});
