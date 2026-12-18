/**
 * Batch 10 step 4 (docs/design/free-part.md "Which plugin", "Restore, other phones, Family Sharing, offline";
 * docs/store/closed-test.md D3): breaking the Court's First Seal through the store.
 *
 * One non-consumable, product id `horders.seal` (SEAL_PRODUCT), on the App Store and Google Play, bought through
 * `@capgo/native-purchases` 8.x. The price is the store's own localized string, never typed here.
 *
 * - **No switch** (Steve's 25 Nov rule). The Seal stands (setSealStands) only once the store answers with the product,
 *   so until Steve makes it in App Store Connect / Play Console nobody sees a lock. The web build has no store and
 *   never sells (free-part.md "The web build").
 * - **Buy**: the store's sheet. Bought: the Seal breaks on this phone at once, then the server stores the unlock
 *   (`seal-verify`, step 5), and only after it says "stored" is the purchase acknowledged / finished. Google refunds a
 *   purchase not acknowledged in three days, so an unacknowledged one is retried on every check.
 * - **Pending** (Apple's Ask to Buy, Google's pending payment): "Waiting for the store." The Seal breaks the moment the
 *   store says it went through (the plugin's `transactionUpdated`, or the next check).
 * - **Check on every resume** (Google: "call queryPurchasesAsync() in your app's onResume() method"): settles pending
 *   purchases, retries acknowledgements, and asks the server about a refund when the store no longer lists the unlock.
 *   The phone alone never re-seals: a linked phone or the other store may hold the unlock. Only the server says
 *   "refunded" (step 5), and a refund seals tiers 7+ again but takes nothing.
 * - **Restore**: asks the store for the player's purchases, then checks (Apple 3.1.1).
 * - **Offline**: "Break the Seal (needs a connection)" and nothing else; the saved `sealBroken` decides play.
 *
 * `?store=fake` (a QA tool, like ?flat=1 and ?seal=1) swaps in FakeStore and FakeServer, which answer buy, cancel,
 * pending, fail, refund and restore with no account, so tests, tools and panels run every path. The rest of this file
 * is free of the DOM and of the plugin so tests drive it directly.
 */
import { SEAL_PRODUCT, setSealStands } from '../sim/content/freepart';
import { sealAccount } from '../server/sealcheck';

/** What the server checks: Apple's signed transaction (JWS) or Google's purchase token. */
export interface SealProof {
  platform: 'ios' | 'android' | 'fake';
  token: string;
}

/** One purchase as a store reports it. */
export interface StoreTx {
  /** Apple's transaction id, Google's purchase token, or the fake store's id. Passed back to finish(). */
  id: string;
  product: string;
  /** Paid for and waiting (Ask to Buy, a pending payment): not yet the player's. */
  pending: boolean;
  /** Already acknowledged (Google) / finished (Apple). Apple doesn't say, so false there (finishing twice is safe). */
  finished: boolean;
  proof: SealProof;
}

export type BuyAnswer =
  | { kind: 'bought'; tx: StoreTx }
  | { kind: 'pending' }
  | { kind: 'cancelled' }
  | { kind: 'failed'; why: string };

/** The store, as this file needs it. NativeStore wraps the plugin; FakeStore is the QA store. */
export interface SealStore {
  readonly name: 'apple' | 'google' | 'fake';
  /** The product's localized price string, or null when the store has no horders.seal (or can't answer). */
  product(): Promise<{ price: string } | null>;
  buy(): Promise<BuyAnswer>;
  /** The player's current purchases, or null when the store couldn't answer (then nothing changes). */
  purchases(): Promise<StoreTx[] | null>;
  restore(): Promise<void>;
  /** Acknowledge (Google) / finish (Apple). */
  finish(tx: StoreTx): Promise<void>;
  /** A purchase that changed outside buy() (Ask to Buy approved, a pending payment cleared). */
  onUpdate(cb: (tx: StoreTx) => void): void;
}

/**
 * The server side (step 5's `seal-verify`). `store`: check the proof and write `sealBroken` on the player's row.
 * `refunded`: whether the server's row says the unlock was refunded (true), still holds (false) or it can't say (null).
 */
export type ServerAnswer = 'stored' | 'refused' | 'unreachable';
export interface SealServer {
  store(tx: StoreTx): Promise<ServerAnswer>;
  refunded(): Promise<boolean | null>;
}

/** No server at all: nothing is stored, so nothing is acknowledged, and no refund is known. */
export const NO_SERVER: SealServer = {
  store: async () => 'unreachable',
  refunded: async () => null,
};

/** What seal-verify answered (client/cloud.ts sealVerify), or null when it couldn't be reached. */
export type SealVerify = (body: { action: 'store'; platform: 'ios' | 'android'; token: string } | { action: 'status' }) =>
  Promise<Record<string, unknown> | null>;

/**
 * The real server (batch 10 step 5): `seal-verify` (server/seal-verify.ts) over the player's cloud sign-in. Until Steve
 * deploys it the call 404s, which reads as unreachable: the same as NO_SERVER, so nothing is acknowledged early.
 * - store: "stored" only when the server says this hero's Seal is broken now; a store it asked that said no (wrong
 *   product, not found, refunded) is "refused"; anything else (down, no keys yet, pending) is "unreachable".
 * - refunded: true when the server knows this hero held the Seal and it no longer stands (refunded, or the purchase
 *   moved to another save); null when it never held one or can't be reached (the phone then leaves its Seal alone).
 */
export function cloudSealServer(verify: SealVerify): SealServer {
  return {
    async store(tx) {
      if (tx.proof.platform === 'fake') return 'refused';
      const r = await verify({ action: 'store', platform: tx.proof.platform, token: tx.proof.token });
      if (!r) return 'unreachable';
      if (r.ok === true) return r.broken === true ? 'stored' : 'refused';
      // not_yours (security batch S step 5): the purchase belongs to another save and this phone couldn't prove it holds it.
      return r.reason === 'wrong_app' || r.reason === 'wrong_product' || r.reason === 'not_found' || r.reason === 'bad_input'
        || r.reason === 'not_yours' ? 'refused' : 'unreachable';
    },
    async refunded() {
      const r = await verify({ action: 'status' });
      if (!r || r.ok !== true || r.known !== true) return null;
      return r.broken !== true;
    },
  };
}

/** What the shop needs from the game: the save's `sealBroken` and a way to change it. */
export interface SealHooks {
  broken(): boolean;
  /** Set hero.sealBroken true, save, redraw. */
  breakSeal(): void;
  /** Set hero.sealBroken false, save, redraw (a refund the server confirmed). Takes nothing else. */
  reseal(): void;
  online(): boolean;
  /** The event log's `purchase` event (client/telemetry.ts seal()). No price, no store ids. */
  log?(kind: 'broken' | 'restored' | 'pending' | 'refunded'): void;
}

export type ShopState = 'none' | 'ready' | 'buying' | 'pending' | 'restoring';

/** The words (Steve may veto). The price is always the store's string. */
export const SEAL_WORDS = {
  notOnSale: 'Not on sale yet',
  buy: (price: string) => `Break the Seal · ${price}`,
  offline: 'Break the Seal (needs a connection)',
  opening: 'Opening the store...',
  broken: 'The Seal is broken',
  pending: 'Waiting for the store. Keep playing: the Seal breaks the moment it goes through.',
  failed: "The store didn't answer. Nothing was charged. Try again in a moment.",
  restoring: 'Asking the store...',
  restored: 'Restored: the Seal is broken.',
  nothing: 'No purchase of the First Seal on this store account.',
  restoreOffline: 'Restore needs a connection.',
  refused: "The store's receipt didn't check out, so the Seal stands. Nothing was taken.",
} as const;

/** What the Seal sheet and Settings show for the buy button (step 3 draws it). */
export interface SealButton {
  label: string;
  enabled: boolean;
  /** A line under the buttons (pending, a failed try, a restore result), or ''. */
  note: string;
}

export class SealShop {
  state: ShopState = 'none';
  price: string | null = null;
  note = '';
  private busy = false;

  constructor(
    readonly store: SealStore | null,
    private readonly server: SealServer,
    private readonly hooks: SealHooks,
  ) {}

  /**
   * Ask the store for the product. Only a store that returns horders.seal puts the Seal up (setSealStands); a missing
   * product, no store (the web build) or a store error leaves everything open, as before.
   */
  async start(): Promise<void> {
    if (!this.store) return;
    let p: { price: string } | null = null;
    try {
      p = await this.store.product();
    } catch {
      p = null;
    }
    if (!p) return;
    this.price = p.price;
    this.state = 'ready';
    setSealStands(true);
    this.store.onUpdate((tx) => { void this.take(tx, 'update'); });
    await this.check();
  }

  button(): SealButton {
    if (this.hooks.broken()) return { label: SEAL_WORDS.broken, enabled: false, note: this.note };
    if (this.state === 'none' || !this.price) return { label: SEAL_WORDS.notOnSale, enabled: false, note: '' };
    if (!this.hooks.online()) return { label: SEAL_WORDS.offline, enabled: false, note: this.note };
    if (this.state === 'buying') return { label: SEAL_WORDS.opening, enabled: false, note: '' };
    if (this.state === 'restoring') return { label: SEAL_WORDS.buy(this.price), enabled: false, note: SEAL_WORDS.restoring };
    if (this.state === 'pending') return { label: SEAL_WORDS.buy(this.price), enabled: false, note: SEAL_WORDS.pending };
    return { label: SEAL_WORDS.buy(this.price), enabled: true, note: this.note };
  }

  /** Break the Seal: the store's sheet. Offline, with no product, already broken or mid-ask, it does nothing. */
  async buy(): Promise<void> {
    if (!this.store || this.state !== 'ready' || this.busy || this.hooks.broken() || !this.hooks.online()) return;
    this.busy = true;
    this.state = 'buying';
    this.note = '';
    let a: BuyAnswer;
    try {
      a = await this.store.buy();
    } catch (e) {
      a = { kind: 'failed', why: String(e) };
    }
    this.busy = false;
    this.state = 'ready';
    if (a.kind === 'bought') await this.take(a.tx, 'buy');
    else if (a.kind === 'pending') { this.state = 'pending'; this.hooks.log?.('pending'); }
    else if (a.kind === 'failed') this.note = SEAL_WORDS.failed;
  }

  /** Restore purchases (the Seal sheet and Settings). */
  async restore(): Promise<void> {
    if (!this.store || this.state === 'none' || this.busy) return;
    if (!this.hooks.online()) { this.note = SEAL_WORDS.restoreOffline; return; }
    const was = this.state;
    this.busy = true;
    this.state = 'restoring';
    try {
      await this.store.restore();
    } catch {
      // The check below asks again; a store that can't answer leaves the Seal as it was.
    }
    this.busy = false;
    this.state = was === 'pending' ? 'pending' : 'ready';
    await this.check();
    if (this.hooks.broken()) this.note = SEAL_WORDS.restored;
    else if (this.state !== 'pending' && this.note !== SEAL_WORDS.refused) this.note = SEAL_WORDS.nothing;
  }

  /**
   * The check on start, every resume and after Restore: settle what the store lists, retry acknowledgements, and when
   * the store lists no unlock on a broken Seal, ask the server whether it was refunded.
   */
  async check(): Promise<void> {
    if (!this.store || this.state === 'none') return;
    let list: StoreTx[] | null;
    try {
      list = await this.store.purchases();
    } catch {
      list = null;
    }
    if (!list) return;
    const mine = list.filter((t) => t.product === SEAL_PRODUCT);
    for (const t of mine) await this.take(t, 'check');
    const owned = mine.some((t) => !t.pending);
    if (!owned && this.state === 'pending' && !mine.some((t) => t.pending)) this.state = 'ready';
    if (!owned && this.hooks.broken()) {
      let r: boolean | null = null;
      try {
        r = await this.server.refunded();
      } catch {
        r = null;
      }
      if (r === true) { this.hooks.reseal(); this.hooks.log?.('refunded'); }
    }
  }

  /** One purchase of the Seal, from buy(), a store update or a check. Safe to run twice on the same purchase. */
  private async take(tx: StoreTx, via: 'buy' | 'update' | 'check'): Promise<void> {
    if (tx.product !== SEAL_PRODUCT) return;
    if (tx.pending) {
      if (!this.hooks.broken()) {
        if (this.state !== 'pending' && via !== 'check') this.hooks.log?.('pending');
        this.state = 'pending';
      }
      return;
    }
    // A purchase that was waiting here, or one the store just sold, is a new one; a check that finds one is a restore.
    const fresh = via !== 'check' || this.state === 'pending';
    if (this.state === 'pending') this.state = 'ready';
    const wasBroken = this.hooks.broken();
    if (!wasBroken) {
      this.hooks.breakSeal();
      this.hooks.log?.(fresh ? 'broken' : 'restored');
    }
    if (tx.finished) return;
    let s: ServerAnswer;
    try {
      s = await this.server.store(tx);
    } catch {
      s = 'unreachable';
    }
    if (s === 'stored') {
      try {
        await this.store!.finish(tx);
      } catch {
        // Retried on the next check (every resume).
      }
    } else if (s === 'refused' && !wasBroken) {
      // The server says the receipt is not a real purchase of the Seal: put it back, don't acknowledge (Google then
      // refunds it by itself). A Seal broken before this purchase (a linked phone, the other store) stays broken.
      this.hooks.reseal();
      this.note = SEAL_WORDS.refused;
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// The fake store (?store=fake): a QA tool. Kept in localStorage so a pending purchase survives a reload.

export type FakeNext = 'buy' | 'cancel' | 'pending' | 'fail';
export interface FakeState {
  /** What the store holds for this "account". */
  owned: 'no' | 'pending' | 'yes';
  finished: boolean;
  /** What the next Break the Seal answers. */
  next: FakeNext;
  /** The store has no horders.seal (before Steve makes the product). */
  noProduct: boolean;
  /** The fake server: refunded unlock, refuse every receipt, or unreachable. */
  refunded: boolean;
  server: 'ok' | 'refuse' | 'down';
  /** Counts for checks. */
  finishes: number;
  stores: number;
}

export const FAKE_PRICE = '$0.00 (test store)';
const FAKE_KEY = 'horders.fakestore';

export function freshFake(): FakeState {
  return { owned: 'no', finished: false, next: 'buy', noProduct: false, refunded: false, server: 'ok', finishes: 0, stores: 0 };
}

interface Keep { getItem(k: string): string | null; setItem(k: string, v: string): void }

export class FakeStore implements SealStore {
  readonly name = 'fake' as const;
  private cbs: ((tx: StoreTx) => void)[] = [];

  constructor(public s: FakeState = freshFake(), private readonly keep: Keep | null = null) {}

  static load(keep: Keep | null): FakeStore {
    let s = freshFake();
    try {
      const raw = keep?.getItem(FAKE_KEY);
      if (raw) s = { ...s, ...(JSON.parse(raw) as Partial<FakeState>) };
    } catch {
      // A broken QA record starts fresh.
    }
    return new FakeStore(s, keep);
  }

  private save(): void {
    try { this.keep?.setItem(FAKE_KEY, JSON.stringify(this.s)); } catch { /* QA only */ }
  }

  private tx(): StoreTx {
    return { id: 'fake-1', product: SEAL_PRODUCT, pending: this.s.owned === 'pending', finished: this.s.finished, proof: { platform: 'fake', token: 'fake-1' } };
  }

  async product(): Promise<{ price: string } | null> {
    return this.s.noProduct ? null : { price: FAKE_PRICE };
  }

  async buy(): Promise<BuyAnswer> {
    const n = this.s.next;
    if (n === 'cancel') return { kind: 'cancelled' };
    if (n === 'fail') return { kind: 'failed', why: 'fake store: fail' };
    this.s.refunded = false;
    this.s.owned = n === 'pending' ? 'pending' : 'yes';
    this.s.finished = false;
    this.save();
    return n === 'pending' ? { kind: 'pending' } : { kind: 'bought', tx: this.tx() };
  }

  async purchases(): Promise<StoreTx[] | null> {
    return this.s.owned === 'no' ? [] : [this.tx()];
  }

  async restore(): Promise<void> {}

  async finish(): Promise<void> {
    this.s.finished = true;
    this.s.finishes++;
    this.save();
  }

  onUpdate(cb: (tx: StoreTx) => void): void {
    this.cbs.push(cb);
  }

  // QA controls (window.__ember.fakeStore in the client).
  /** What the next Break the Seal answers. */
  setNext(n: FakeNext): void { this.s.next = n; this.save(); }
  /** A pending purchase goes through (Ask to Buy approved): tells the game as the plugin's transactionUpdated would. */
  settle(): void {
    if (this.s.owned !== 'pending') return;
    this.s.owned = 'yes';
    this.save();
    for (const cb of this.cbs) cb(this.tx());
  }
  /** A pending purchase is declined: it simply goes away. */
  decline(): void { if (this.s.owned === 'pending') { this.s.owned = 'no'; this.save(); } }
  /** The store refunds the unlock: it leaves the purchase list and the server marks it refunded. */
  refund(): void { this.s.owned = 'no'; this.s.finished = false; this.s.refunded = true; this.save(); }
  /** The fake server answers stored, refuses receipts, or can't be reached. */
  setServer(m: FakeState['server']): void { this.s.server = m; this.save(); }
  /** Back to a fresh account. */
  reset(): void { this.s = freshFake(); this.save(); }
}

/** The fake server beside the fake store (stands in for step 5's seal-verify). */
export function fakeServer(f: FakeStore): SealServer {
  return {
    async store(tx) {
      if (f.s.server === 'down') return 'unreachable';
      if (f.s.server === 'refuse' || tx.proof.platform !== 'fake') return 'refused';
      f.s.stores++;
      return 'stored';
    },
    async refunded() {
      return f.s.server === 'down' ? null : f.s.refunded;
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// The real store, through @capgo/native-purchases. Loaded only in the store apps, so the web build never pulls it in.

type Plugin = typeof import('@capgo/native-purchases');
type PluginTx = import('@capgo/native-purchases').Transaction;

/** 'ios' / 'android' in the store apps, null on the web. */
export function nativePlatform(): 'ios' | 'android' | null {
  const g = globalThis as { Capacitor?: { getPlatform?: () => string; isNativePlatform?: () => boolean } };
  try {
    if (g.Capacitor?.isNativePlatform?.() !== true) return null;
    const p = g.Capacitor?.getPlatform?.();
    return p === 'ios' || p === 'android' ? p : null;
  } catch {
    return null;
  }
}

/** How the plugin reports a refused purchase call, read from its error (Android codes, iOS messages). */
export function buyErrorKind(e: unknown): 'cancelled' | 'pending' | 'failed' {
  const o = (e ?? {}) as { code?: unknown; message?: unknown };
  const text = `${String(o.code ?? '')} ${String(o.message ?? e ?? '')}`.toLowerCase();
  if (text.includes('user_canceled') || text.includes('user cancelled') || text.includes('user canceled')) return 'cancelled';
  if (text.includes('purchase_pending') || text.includes('pending')) return 'pending';
  return 'failed';
}

/** One plugin Transaction as a StoreTx. */
export function fromPlugin(t: PluginTx, platform: 'ios' | 'android'): StoreTx {
  return {
    id: t.transactionId,
    product: t.productIdentifier,
    // Android: "0" is PENDING, "1" PURCHASED. iOS lists only transactions StoreKit has completed.
    pending: platform === 'android' ? t.purchaseState !== '1' : false,
    finished: platform === 'android' ? t.isAcknowledged === true : false,
    proof: { platform, token: platform === 'android' ? (t.purchaseToken ?? t.transactionId) : (t.jwsRepresentation ?? t.receipt ?? '') },
  };
}

/** The account token for a purchase (server/sealcheck.ts sealAccount), or undefined when there is no player id. */
export async function accountToken(account: () => Promise<string | null>): Promise<string | undefined> {
  try {
    const id = await account();
    return id ? await sealAccount(id) : undefined;
  } catch {
    return undefined;
  }
}

export class NativeStore implements SealStore {
  readonly name: 'apple' | 'google';
  private plugin: Promise<Plugin> | null = null;

  /**
   * account: the player id (the cloud sign-in's user id), or null when not signed in. Security batch S step 5: a
   * purchase carries sealAccount(id) as Apple's appAccountToken / Google's obfuscatedExternalAccountId, so seal-verify
   * knows which save bought it. Signed out, the purchase goes without one (the phone's own proof still counts).
   */
  constructor(private readonly platform: 'ios' | 'android', private readonly account: () => Promise<string | null> = async () => null) {
    this.name = platform === 'ios' ? 'apple' : 'google';
  }

  private load(): Promise<Plugin> {
    this.plugin ??= import('@capgo/native-purchases').then(async (m) => {
      // Acknowledge only after the server stored the unlock (also set in capacitor.config.ts for iOS's listener).
      await m.NativePurchases.configure({ autoFinishTransactions: false }).catch(() => {});
      return m;
    });
    return this.plugin;
  }

  async product(): Promise<{ price: string } | null> {
    const m = await this.load();
    const { isBillingSupported } = await m.NativePurchases.isBillingSupported();
    if (!isBillingSupported) return null;
    const { products } = await m.NativePurchases.getProducts({ productIdentifiers: [SEAL_PRODUCT], productType: m.PURCHASE_TYPE.INAPP });
    const p = products.find((x) => x.identifier === SEAL_PRODUCT);
    return p?.priceString ? { price: p.priceString } : null;
  }

  async buy(): Promise<BuyAnswer> {
    const m = await this.load();
    const appAccountToken = await accountToken(this.account);
    try {
      const t = await m.NativePurchases.purchaseProduct({
        productIdentifier: SEAL_PRODUCT, productType: m.PURCHASE_TYPE.INAPP, quantity: 1, autoAcknowledgePurchases: false,
        ...(appAccountToken ? { appAccountToken } : {}),
      });
      const tx = fromPlugin(t, this.platform);
      return tx.pending ? { kind: 'pending' } : { kind: 'bought', tx };
    } catch (e) {
      const k = buyErrorKind(e);
      return k === 'failed' ? { kind: 'failed', why: String((e as { message?: unknown })?.message ?? e) } : { kind: k };
    }
  }

  async purchases(): Promise<StoreTx[] | null> {
    const m = await this.load();
    // onlyCurrentEntitlements: Apple's current entitlements for the signed-in Apple ID (a refunded unlock drops out).
    const { purchases } = await m.NativePurchases.getPurchases({ productType: m.PURCHASE_TYPE.INAPP, onlyCurrentEntitlements: true });
    return purchases.map((t) => fromPlugin(t, this.platform));
  }

  async restore(): Promise<void> {
    const m = await this.load();
    await m.NativePurchases.restorePurchases();
  }

  async finish(tx: StoreTx): Promise<void> {
    const m = await this.load();
    await m.NativePurchases.finishTransaction({ transactionId: tx.id });
  }

  onUpdate(cb: (tx: StoreTx) => void): void {
    void this.load().then((m) => m.NativePurchases.addListener('transactionUpdated', (t) => cb(fromPlugin(t, this.platform)))).catch(() => {});
  }
}

/**
 * The store for this build: the fake one with `?store=fake`, the plugin in the store apps, none on the web.
 */
export function pickStore(search: string, keep: Keep | null, server: SealServer = NO_SERVER,
  account: () => Promise<string | null> = async () => null): { store: SealStore | null; server: SealServer; fake: FakeStore | null } {
  if (new URLSearchParams(search).get('store') === 'fake') {
    const fake = FakeStore.load(keep);
    const next = new URLSearchParams(search).get('fakebuy');
    if (next === 'buy' || next === 'cancel' || next === 'pending' || next === 'fail') fake.setNext(next);
    return { store: fake, server: fakeServer(fake), fake };
  }
  const p = nativePlatform();
  return { store: p ? new NativeStore(p, account) : null, server, fake: null };
}
