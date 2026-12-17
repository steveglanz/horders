/**
 * Batch 11 step 6 (roadmap "Store builds, and checks that stay green"): ask for a store rating at a good moment
 * (Checkpoint 8 wants 4.5+). The store's own review sheet (StoreKit on iOS, Play In-App Review on Android) through
 * @capacitor-community/in-app-review 8.0.0 (MIT, Capacitor >= 8; checked on npm 17 Dec 2026). The web build never calls it.
 *
 * When (design call, Steve may veto): right after a win that fells a place's boss for the first time, from the third such
 * place on, on the end screen's way back to town. Never after a loss, never in a delve, at most once per app version and
 * three times in a year. The stores also decide on their own whether the sheet shows at all (Apple: up to 3 a year).
 */

/** The rule's numbers. */
export const RATE_ASK = {
  /** The first place whose boss falls for the first time that may bring the ask: the third. */
  fromPlaces: 3,
  /** Asks in any rolling year. */
  perYear: 3,
  yearMs: 365 * 24 * 3600 * 1000,
} as const;

/** One ask already made: the app version it was made on and when (ms). */
export interface RateAskMade { v: string; at: number }

/** What the end of a delve says for the ask: a win, and how many places' bosses the account had felled before and after. */
export interface RateRun { won: boolean; felledBefore: number; felledAfter: number }

/** Whether this delve's end earns the ask: a win that felled a new place's boss, the third place or later. */
export function rateRunEarns(r: RateRun): boolean {
  return r.won && r.felledAfter > r.felledBefore && r.felledAfter >= RATE_ASK.fromPlaces;
}

/**
 * The whole when-to-ask rule. `run`: the delve that just ended (null: none earned it). `inDelve`: a delve is being played.
 * `made`: the asks already made on this device.
 */
export function shouldAskRating(o: { run: RateRun | null; inDelve: boolean; made: readonly RateAskMade[]; version: string; now: number }): boolean {
  if (o.inDelve || !o.run || !rateRunEarns(o.run)) return false;
  if (o.made.some((m) => m.v === o.version)) return false;
  return o.made.filter((m) => m.at > o.now - RATE_ASK.yearMs).length < RATE_ASK.perYear;
}

/** The pieces the ask needs, so a test can stand in for the device and the store. */
export interface RateAskDeps {
  /** 'ios' / 'android' in the store apps, null on the web (no sheet there). */
  platform: () => 'ios' | 'android' | null;
  /** The app's version as the store knows it (native only). */
  version: () => Promise<string>;
  /** Opens the store's review sheet. */
  request: () => Promise<void>;
  load: () => RateAskMade[];
  store: (made: RateAskMade[]) => void;
  now: () => number;
}

/** One line of the log checks read (tools/firsthour.cjs): the ask that was due, and whether the store sheet was called. */
export interface RateAskLog { at: number; v: string; called: boolean }

const KEY = 'horders.rateAsks';

/**
 * Holds a delve's earned ask from its end until the way back to town (`homeward`). A new delve started first drops it
 * (`drop`), so the ask only ever comes right after the win, never later and never in a delve.
 */
export class RateAsk {
  private pending: RateRun | null = null;
  readonly log: RateAskLog[] = [];

  constructor(private deps: RateAskDeps) {}

  /** At a delve's end (finishRun): remember it if it earns the ask. */
  ended(run: RateRun): void {
    this.pending = rateRunEarns(run) ? run : null;
  }

  /** A delve starts: whatever was waiting is dropped. */
  drop(): void {
    this.pending = null;
  }

  /** From the end screen back to town. Resolves true when the ask was due (the sheet is called only in the store apps). */
  async homeward(inDelve = false): Promise<boolean> {
    const run = this.pending;
    this.pending = null;
    if (!run || inDelve) return false;
    const native = this.deps.platform();
    let v = 'web';
    if (native) {
      try {
        v = await this.deps.version();
      } catch {
        return false;
      }
    }
    const made = this.deps.load();
    const now = this.deps.now();
    if (!shouldAskRating({ run, inDelve, made, version: v, now })) return false;
    this.deps.store([...made, { v, at: now }]);
    this.log.push({ at: now, v, called: !!native });
    if (native) await this.deps.request().catch(() => {});
    return true;
  }
}

function loadMade(): RateAskMade[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? raw.filter((m): m is RateAskMade => !!m && typeof m.v === 'string' && typeof m.at === 'number') : [];
  } catch {
    return [];
  }
}

/** The game's RateAsk: this device's storage, @capacitor/app for the version, the review plugin loaded only in the apps. */
export function deviceRateAsk(platform: () => 'ios' | 'android' | null): RateAsk {
  return new RateAsk({
    platform,
    version: () => import('@capacitor/app').then(({ App }) => App.getInfo()).then((i) => i.version),
    request: () => import('@capacitor-community/in-app-review').then(({ InAppReview }) => InAppReview.requestReview()),
    load: loadMade,
    store: (made) => {
      try {
        localStorage.setItem(KEY, JSON.stringify(made.slice(-10)));
      } catch {
        // Private mode: no record, so the stores' own cap is the only one.
      }
    },
    now: () => Date.now(),
  });
}
