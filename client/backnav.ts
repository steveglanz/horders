/**
 * The phone back gesture closes what is open over the town (docs/design/town.md, follow-up to roadmap "Next batch"
 * step 7): a building's pane, the bags, a sheet, settings. One history entry stands for "something is open"; the
 * system back (Safari's edge swipe, Android Chrome's back, a desktop browser's Back) pops it and we close the top
 * layer. If more is still open (the bags over the Trade Hall), a new entry goes on, so each back closes one layer.
 * Closing by a button takes our entry back off, so Back never lands on a stale state.
 *
 * A home-screen web app and the iOS store app have no browser back gesture, so there a swipe in from the left edge
 * does the same. The Android store app's back button (@capacitor/app, client/appback.ts) closes the top layer here too.
 *
 * Kept free of the DOM so tests can drive it; the hub passes in what is open and how to close it.
 */
export interface BackHost {
  /** Something is open over the town (and the hub is on screen). */
  away(): boolean;
  /** Close the top layer only. */
  closeTop(): void;
}

export interface HistoryLike {
  pushState(data: unknown, unused: string): void;
  back(): void;
}

export class BackNav {
  /** Our entry is on the history stack. */
  private pushed = false;
  /** Pops we caused ourselves (closing by a button), to let pass. */
  private ignore = 0;

  constructor(private host: BackHost, private hist: HistoryLike) {}

  /** Our entry is on (something is open over the town). */
  get open(): boolean { return this.pushed; }

  /** Call after anything opens or closes. */
  sync(): void {
    const away = this.host.away();
    if (away && !this.pushed) {
      this.hist.pushState({ wick: 1 }, '');
      this.pushed = true;
    } else if (!away && this.pushed) {
      this.pushed = false;
      this.ignore++;
      this.hist.back();
    }
  }

  /** The window's popstate. */
  pop(): void {
    if (this.ignore > 0) { this.ignore--; return; }
    if (!this.pushed) return;
    this.pushed = false;
    if (this.host.away()) this.host.closeTop();
    this.sync();
  }

  /** The in-app edge swipe: the same as the system back, when our entry is there. */
  back(): boolean {
    if (!this.pushed) return false;
    this.hist.back();
    return true;
  }
}

/** Start x and the travel a swipe in from the left edge needs. */
export const EDGE_PX = 24;
export const SWIPE_PX = 64;

/** A swipe that starts at the left edge and travels right more than it moves up or down. */
export function isEdgeSwipe(x0: number, y0: number, x1: number, y1: number): boolean {
  const dx = x1 - x0, dy = Math.abs(y1 - y0);
  return x0 <= EDGE_PX && dx >= SWIPE_PX && dy < dx * 0.6;
}

/** No browser back gesture here: a home-screen web app, or inside the iOS store app. */
export function needsOwnSwipe(): boolean {
  const g = globalThis as { navigator?: { standalone?: boolean }; Capacitor?: { getPlatform?: () => string }; matchMedia?: (q: string) => MediaQueryList };
  if (g.Capacitor?.getPlatform?.() === 'ios') return true;
  if (g.navigator?.standalone === true) return true;
  return typeof g.matchMedia === 'function' && g.matchMedia('(display-mode: standalone)').matches;
}
