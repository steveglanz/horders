/**
 * Graphics: Auto (batch 3 step 7, "smooth on older phones"). On Auto the 3D look starts at Full; when the 3D view's
 * median frame stays over SLOW.ms for SLOW.secs, it drops to Light (no tilt-shift, bloom or rim light, no moving
 * shadows, fewer particles, 1x render scale). It never steps back up, so the look can't flicker between the two, and the
 * drop holds on this device until the game updates (DROP_KEY below).
 *
 * Kept free of Phaser and three.js so a unit test can drive it (tests/gfxauto.test.ts).
 */

/** The drop rule: a median frame over `ms` across the last `secs` seconds. `settle` seconds after a run is drawn aren't watched (the load). */
export const SLOW = { ms: 25, secs: 5, settle: 2 };
/** After the app went to the background, a frame longer than this is the time away, not a slow phone: it starts the window again. */
const GAP_MS = 1000;
/** A frame longer than this starts the window again even if nothing said the app was away (the device slept). */
const ASLEEP_MS = 5000;
/** The median is over at least this many frames, however long they took, so one or two freezes can't trip it. */
const MIN_FRAMES = 5;

/** Watches frame times (ms) and says once when the median over the last SLOW.secs has stayed over SLOW.ms. */
export class SlowWatch {
  private ds: number[] = [];
  private ts: number[] = [];
  private from = -1;
  private last = -1;
  private left = false;

  /**
   * The app or tab went to the background: the next long frame is the time away. Only this tells the two apart. Every
   * frame over a second used to count as time away, so a device drawing Full at ~1.2 s a frame never dropped to Light.
   */
  away(): void { this.left = true; }

  /** Starts over (a new run is drawn, or the tab came back). `now`: ms. */
  reset(now: number): void {
    this.ds.length = 0; this.ts.length = 0;
    this.from = now + SLOW.settle * 1000;
    this.last = -1;
    this.left = false;
  }

  /** One drawn frame at time `now` (ms). True when the watch trips. */
  frame(now: number): boolean {
    if (this.from < 0) this.reset(now);
    const prev = this.last;
    this.last = now;
    if (prev < 0) return false;
    const d = now - prev;
    if (d > ASLEEP_MS || (this.left && d > GAP_MS)) { this.reset(now); return false; }
    if (now < this.from) return false;
    this.ds.push(d); this.ts.push(now);
    const span = SLOW.secs * 1000;
    while (this.ts.length > MIN_FRAMES && now - this.ts[0] > span) { this.ts.shift(); this.ds.shift(); }
    // A full window only: from the first watched frame to now spans the whole SLOW.secs.
    if (now - this.from < span || this.ds.length < MIN_FRAMES) return false;
    const sorted = [...this.ds].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)] > SLOW.ms;
  }
}

/**
 * Batch 11 step 3: the drop is remembered on this device for this build of the game (localStorage). Before, every cold
 * start began at Full again, so a phone too slow for Full paid Full's whole 3D build (bloom, tilt-shift and shadow
 * programs, 2x pixels) on each open, and again when Android killed the app in the background and the delve came back.
 * On the CI emulator (software GPU) that reopen took ~3 minutes. A new build tries Full once more (it may be faster).
 * Picking Full or Light in Settings still wins; only Auto reads this.
 */
export const DROP_KEY = 'horders.gfxdrop.v1';
declare const __HORDERS_BUILD__: string | undefined;
const BUILD = typeof __HORDERS_BUILD__ === 'string' ? __HORDERS_BUILD__ : 'dev';

/** The storage the drop is kept in (localStorage in the game; a stand-in in tests, or none). */
type Store = Pick<Storage, 'getItem' | 'setItem'> | null;
const pageStore = (): Store => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };

/** Whether this device dropped to Light on `build` before. */
export function droppedBefore(store: Store = pageStore(), build = BUILD): boolean {
  try { return JSON.parse(store?.getItem(DROP_KEY) ?? 'null')?.build === build; } catch { return false; }
}

/** Whether Auto has dropped to Light: this page load, or an earlier one on this build. */
let dropped = droppedBefore();
export const autoDropped = (): boolean => dropped;
export function dropToLight(store: Store = pageStore(), build = BUILD): void {
  dropped = true;
  try { store?.setItem(DROP_KEY, JSON.stringify({ build, at: Date.now() })); } catch { /* storage full or blocked: this session only */ }
}

/** Whether the 3D view should draw Light now, for the Graphics setting (`auto` | `light` | `full`). */
export function lightNow(graphics: string): boolean {
  return graphics === 'light' || (graphics === 'auto' && dropped);
}
