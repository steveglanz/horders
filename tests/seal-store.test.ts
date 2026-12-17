import { afterEach, describe, expect, it } from 'vitest';
import {
  buyErrorKind, cloudSealServer, FakeStore, fakeServer, FAKE_PRICE, freshFake, fromPlugin, NO_SERVER, pickStore, SEAL_WORDS, SealShop,
  type SealServer, type SealStore, type SealVerify, type StoreTx,
} from '../client/seal';
import { sealed, sealStands, setSealStands, SEAL_PRODUCT } from '../sim/content/freepart';

/** A hero's sealBroken plus the shop's hooks, as client/main.ts wires them. */
function rig(opts: { online?: boolean; broken?: boolean; store?: SealStore | null; server?: SealServer } = {}) {
  const logged: string[] = [];
  const hero = { sealBroken: opts.broken ?? false };
  let online = opts.online ?? true;
  const fake = opts.store === undefined ? new FakeStore() : null;
  const store = opts.store === undefined ? fake! : opts.store;
  const server = opts.server ?? (fake ? fakeServer(fake) : NO_SERVER);
  const shop = new SealShop(store, server, {
    broken: () => !!hero.sealBroken,
    breakSeal: () => { hero.sealBroken = true; },
    reseal: () => { hero.sealBroken = false; },
    online: () => online,
    log: (k) => logged.push(k),
  });
  return { logged, hero, shop, fake: fake!, goOffline: () => { online = false; }, goOnline: () => { online = true; } };
}

afterEach(() => setSealStands(false));

describe('the store purchase (batch 10 step 4)', () => {
  it('no store (the web build): the Seal never stands and the button is "Not on sale yet"', async () => {
    const r = rig({ store: null });
    await r.shop.start();
    expect(sealStands()).toBe(false);
    expect(sealed(r.hero, { tier: 7 })).toBe(false);
    expect(r.shop.button()).toEqual({ label: SEAL_WORDS.notOnSale, enabled: false, note: '' });
  });

  it('a store with no horders.seal product puts nothing up', async () => {
    const r = rig();
    r.fake.s.noProduct = true;
    await r.shop.start();
    expect(sealStands()).toBe(false);
    expect(r.shop.button().label).toBe(SEAL_WORDS.notOnSale);
  });

  it("a store that returns the product puts the Seal up and shows the store's price", async () => {
    const r = rig();
    await r.shop.start();
    expect(sealStands()).toBe(true);
    expect(sealed(r.hero, { tier: 7 })).toBe(true);
    expect(r.shop.button()).toEqual({ label: `Break the Seal · ${FAKE_PRICE}`, enabled: true, note: '' });
  });

  it('buy: breaks the Seal, the server stores it, then (only then) the purchase is acknowledged', async () => {
    const r = rig();
    await r.shop.start();
    await r.shop.buy();
    expect(r.hero.sealBroken).toBe(true);
    expect(sealed(r.hero, { tier: 7 })).toBe(false);
    expect(r.fake.s.stores).toBe(1);
    expect(r.fake.s.finished).toBe(true);
    expect(r.shop.button()).toMatchObject({ label: SEAL_WORDS.broken, enabled: false });
  });

  it('cancel: nothing changes, the button is back', async () => {
    const r = rig();
    await r.shop.start();
    r.fake.setNext('cancel');
    await r.shop.buy();
    expect(r.hero.sealBroken).toBe(false);
    expect(r.shop.state).toBe('ready');
    expect(r.shop.button()).toEqual({ label: `Break the Seal · ${FAKE_PRICE}`, enabled: true, note: '' });
  });

  it('a store error: nothing changes, one line says so', async () => {
    const r = rig();
    await r.shop.start();
    r.fake.setNext('fail');
    await r.shop.buy();
    expect(r.hero.sealBroken).toBe(false);
    expect(r.shop.button()).toMatchObject({ enabled: true, note: SEAL_WORDS.failed });
  });

  it('pending (Ask to Buy): "Waiting for the store", then the Seal breaks the moment it goes through', async () => {
    const r = rig();
    await r.shop.start();
    r.fake.setNext('pending');
    await r.shop.buy();
    expect(r.hero.sealBroken).toBe(false);
    expect(r.shop.button()).toMatchObject({ enabled: false, note: SEAL_WORDS.pending });
    r.fake.settle();
    await new Promise((ok) => setTimeout(ok, 0));
    expect(r.hero.sealBroken).toBe(true);
    expect(r.fake.s.finished).toBe(true);
  });

  it('pending survives a reload, settles on the next resume check', async () => {
    const mem = new Map<string, string>();
    const keep = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    const a = FakeStore.load(keep);
    a.setNext('pending');
    await a.buy();
    const b = FakeStore.load(keep);
    expect(b.s.owned).toBe('pending');
    const r = rig({ store: b, server: fakeServer(b) });
    await r.shop.start();
    expect(r.shop.state).toBe('pending');
    b.s.owned = 'yes'; // the store cleared it while the app was closed
    await r.shop.check();
    expect(r.hero.sealBroken).toBe(true);
    expect(r.shop.state).toBe('ready');
  });

  it('a declined pending purchase goes back to the button', async () => {
    const r = rig();
    await r.shop.start();
    r.fake.setNext('pending');
    await r.shop.buy();
    r.fake.decline();
    await r.shop.check();
    expect(r.hero.sealBroken).toBe(false);
    expect(r.shop.button().enabled).toBe(true);
  });

  it('server unreachable: the Seal breaks here, the purchase stays unacknowledged and is retried on resume', async () => {
    const r = rig();
    await r.shop.start();
    r.fake.setServer('down');
    await r.shop.buy();
    expect(r.hero.sealBroken).toBe(true);
    expect(r.fake.s.finished).toBe(false);
    await r.shop.check(); // still down
    expect(r.fake.s.finished).toBe(false);
    r.fake.setServer('ok');
    await r.shop.check(); // resume with the server back
    expect(r.fake.s.finished).toBe(true);
    expect(r.fake.s.finishes).toBe(1);
    await r.shop.check(); // nothing finished twice
    expect(r.fake.s.finishes).toBe(1);
  });

  it('server refuses the receipt: the Seal stands again, nothing acknowledged, nothing taken', async () => {
    const r = rig();
    await r.shop.start();
    r.fake.setServer('refuse');
    await r.shop.buy();
    expect(r.hero.sealBroken).toBe(false);
    expect(r.fake.s.finished).toBe(false);
    expect(r.shop.button().note).toBe(SEAL_WORDS.refused);
  });

  it('refund: the next check seals tiers 7+ again only when the server says refunded', async () => {
    const r = rig();
    await r.shop.start();
    await r.shop.buy();
    r.fake.refund();
    r.fake.setServer('down');
    await r.shop.check(); // the store lists nothing, the server can't say: the Seal stays broken
    expect(r.hero.sealBroken).toBe(true);
    r.fake.setServer('ok');
    await r.shop.check();
    expect(r.hero.sealBroken).toBe(false);
    expect(sealed(r.hero, { tier: 7 })).toBe(true);
    expect(sealed(r.hero, { tier: 6 })).toBe(false);
  });

  it('a Seal broken on another phone (no purchase on this store) is never re-sealed by the phone alone', async () => {
    const r = rig({ broken: true });
    await r.shop.start();
    await r.shop.check();
    expect(r.hero.sealBroken).toBe(true);
  });

  it('with no server yet (before step 5 is live) nothing is acknowledged and no refund re-seals', async () => {
    const fake = new FakeStore();
    const r = rig({ store: fake, server: NO_SERVER });
    await r.shop.start();
    await r.shop.buy();
    expect(r.hero.sealBroken).toBe(true);
    expect(fake.s.finished).toBe(false);
    fake.refund();
    await r.shop.check();
    expect(r.hero.sealBroken).toBe(true);
  });

  it('restore: finds the purchase on a fresh install, or says there is none', async () => {
    const r = rig();
    r.fake.s.owned = 'yes';
    r.fake.s.finished = true;
    await r.shop.start(); // the start check already finds it
    expect(r.hero.sealBroken).toBe(true);
    const n = rig();
    await n.shop.start();
    await n.shop.restore();
    expect(n.hero.sealBroken).toBe(false);
    expect(n.shop.note).toBe(SEAL_WORDS.nothing);
    n.fake.s.owned = 'yes';
    await n.shop.restore();
    expect(n.hero.sealBroken).toBe(true);
    expect(n.shop.note).toBe(SEAL_WORDS.restored);
  });

  it('offline: "needs a connection" and buying or restoring does nothing', async () => {
    const r = rig();
    await r.shop.start();
    r.goOffline();
    expect(r.shop.button()).toMatchObject({ label: SEAL_WORDS.offline, enabled: false });
    await r.shop.buy();
    expect(r.hero.sealBroken).toBe(false);
    expect(r.fake.s.owned).toBe('no');
    await r.shop.restore();
    expect(r.shop.note).toBe(SEAL_WORDS.restoreOffline);
    r.goOnline();
    expect(r.shop.button().enabled).toBe(true);
  });

  it('ignores purchases of anything that is not horders.seal', async () => {
    const other: StoreTx = { id: 'x', product: 'something.else', pending: false, finished: false, proof: { platform: 'fake', token: 'x' } };
    const fake = new FakeStore();
    fake.purchases = async () => [other];
    const r = rig({ store: fake, server: fakeServer(fake) });
    await r.shop.start();
    expect(r.hero.sealBroken).toBe(false);
  });

  it('?store=fake picks the fake store (and ?fakebuy= its next answer); the web build gets none', () => {
    const p = pickStore('?store=fake&fakebuy=pending', null);
    expect(p.store?.name).toBe('fake');
    expect(p.fake?.s.next).toBe('pending');
    expect(pickStore('', null).store).toBeNull();
    expect(freshFake().owned).toBe('no');
  });
});

describe('the plugin adapter', () => {
  it('reads cancel and pending from the plugin errors on both stores', () => {
    expect(buyErrorKind({ code: 'USER_CANCELED', message: 'x' })).toBe('cancelled');
    expect(buyErrorKind(new Error('User cancelled'))).toBe('cancelled');
    expect(buyErrorKind({ code: 'PURCHASE_PENDING', message: 'Purchase is pending' })).toBe('pending');
    expect(buyErrorKind(new Error('Transaction pending'))).toBe('pending');
    expect(buyErrorKind({ code: 'NETWORK_ERROR', message: 'no' })).toBe('failed');
  });

  it("maps Google's purchase state and token, and Apple's signed transaction", () => {
    const g = fromPlugin({ transactionId: 'tok', productIdentifier: SEAL_PRODUCT, purchaseState: '0', purchaseToken: 'tok', isAcknowledged: false } as never, 'android');
    expect(g).toMatchObject({ pending: true, finished: false, proof: { platform: 'android', token: 'tok' } });
    expect(fromPlugin({ transactionId: 'tok', productIdentifier: SEAL_PRODUCT, purchaseState: '1', isAcknowledged: true } as never, 'android')).toMatchObject({ pending: false, finished: true });
    const a = fromPlugin({ transactionId: '2000', productIdentifier: SEAL_PRODUCT, jwsRepresentation: 'jws' } as never, 'ios');
    expect(a).toMatchObject({ id: '2000', pending: false, finished: false, proof: { platform: 'ios', token: 'jws' } });
  });
});

describe('the server check and the purchase event (batch 10 step 5)', () => {
  const tx = (platform: 'ios' | 'android' | 'fake' = 'ios'): StoreTx =>
    ({ id: 't1', product: SEAL_PRODUCT, pending: false, finished: false, proof: { platform, token: 'tok' } });
  const server = (answer: Record<string, unknown> | null) => {
    const sent: unknown[] = [];
    const verify: SealVerify = async (b) => { sent.push(b); return answer; };
    return { s: cloudSealServer(verify), sent };
  };

  it("stored only when seal-verify says this hero's Seal is broken", async () => {
    const a = server({ ok: true, broken: true });
    expect(await a.s.store(tx('android'))).toBe('stored');
    expect(a.sent).toEqual([{ action: 'store', platform: 'android', token: 'tok' }]);
    expect(await server({ ok: true, broken: false, refunded: true }).s.store(tx())).toBe('refused');
  });
  it('a store that said no is refused; down, no keys, pending or not deployed is unreachable (nothing acknowledged)', async () => {
    for (const reason of ['wrong_app', 'wrong_product', 'not_found', 'bad_input']) expect(await server({ ok: false, reason }).s.store(tx())).toBe('refused');
    for (const reason of ['store_down', 'no_key', 'pending', 'server_down']) expect(await server({ ok: false, reason }).s.store(tx())).toBe('unreachable');
    expect(await server(null).s.store(tx())).toBe('unreachable');
    expect(await server({ ok: true, broken: true }).s.store(tx('fake'))).toBe('refused');
  });
  it('refunded: only when the server knows this hero held the Seal', async () => {
    expect(await server({ ok: true, broken: false, known: true }).s.refunded()).toBe(true);
    expect(await server({ ok: true, broken: true, known: true }).s.refunded()).toBe(false);
    expect(await server({ ok: true, broken: false, known: false }).s.refunded()).toBeNull();
    expect(await server(null).s.refunded()).toBeNull();
  });
  it('a store app picks the given server; ?store=fake keeps the fake one', () => {
    const s = server(null).s;
    expect(pickStore('', null, s).server).toBe(s);
    expect(pickStore('?store=fake', null, s).server).not.toBe(s);
  });

  it('logs broken on a buy, nothing more on a later check', async () => {
    const r = rig();
    await r.shop.start();
    await r.shop.buy();
    await r.shop.check();
    expect(r.logged).toEqual(['broken']);
  });
  it('logs pending, then broken when the waiting purchase goes through', async () => {
    const r = rig();
    r.fake.setNext('pending');
    await r.shop.start();
    await r.shop.buy();
    expect(r.logged).toEqual(['pending']);
    r.fake.settle();
    await r.shop.check();
    expect(r.hero.sealBroken).toBe(true);
    expect(r.logged).toEqual(['pending', 'broken']);
  });
  it('logs restored when a check finds an earlier purchase, refunded when the server re-seals', async () => {
    const r = rig();
    r.fake.s.owned = 'yes';
    await r.shop.start();
    expect(r.logged).toEqual(['restored']);
    r.fake.refund();
    await r.shop.check();
    expect(r.hero.sealBroken).toBe(false);
    expect(r.logged).toEqual(['restored', 'refunded']);
  });
  it('cancel and fail log nothing', async () => {
    for (const n of ['cancel', 'fail'] as const) {
      const r = rig();
      r.fake.setNext(n);
      await r.shop.start();
      await r.shop.buy();
      expect(r.logged).toEqual([]);
    }
  });
});
