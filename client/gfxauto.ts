/**
 * Graphics: Auto (batch 3 step 7, "smooth on older phones"). On Auto the 3D look starts at Full; when the 3D view's
 * median frame stays over SLOW.ms for SLOW.secs, it drops to Light (no tilt-shift, bloom or rim light, no moving
 * shadows, fewer particles, 1x render scale) for the rest of the session. Once per session: it never steps back up, so
 * the look can't flicker between the two.
 *
 * Kept free of Phaser and three.js so a unit test can drive it (tests/gfxauto.test.ts).
 */

/** The drop rule: a median frame over `ms` across the last `secs` seconds. `settle` seconds after a run is drawn aren't watched (the load). */
export const SLOW = { ms: 25, secs: 5, settle: 2 };
/** Frames longer than this are a paused or hidden tab, not a slow phone: they start the window again. */
const GAP_MS = 1000;

/** Watches frame times (ms) and says once when the median over the last SLOW.secs has stayed over SLOW.ms. */
export class SlowWatch {
  private ds: number[] = [];
  private ts: number[] = [];
  private from = -1;
  private last = -1;

  /** Starts over (a new run is drawn, or the tab came back). `now`: ms. */
  reset(now: number): void {
    this.ds.length = 0; this.ts.length = 0;
    this.from = now + SLOW.settle * 1000;
    this.last = -1;
  }

  /** One drawn frame at time `now` (ms). True when the watch trips. */
  frame(now: number): boolean {
    if (this.from < 0) this.reset(now);
    const prev = this.last;
    this.last = now;
    if (now < this.from || prev < 0) return false;
    const d = now - prev;
    if (d > GAP_MS) { this.reset(now); return false; }
    this.ds.push(d); this.ts.push(now);
    const span = SLOW.secs * 1000;
    while (this.ts.length && now - this.ts[0] > span) { this.ts.shift(); this.ds.shift(); }
    // A full window only: from the first watched frame to now spans the whole SLOW.secs.
    if (now - this.from < span) return false;
    const sorted = [...this.ds].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)] > SLOW.ms;
  }
}

/** Whether Auto has dropped to Light this session (page load). */
let dropped = false;
export const autoDropped = (): boolean => dropped;
export function dropToLight(): void { dropped = true; }

/** Whether the 3D view should draw Light now, for the Graphics setting (`auto` | `light` | `full`). */
export function lightNow(graphics: string): boolean {
  return graphics === 'light' || (graphics === 'auto' && dropped);
}
