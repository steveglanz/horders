/**
 * Android's back button in the store app (roadmap batch 9 step 8, Checkpoint 7's "native-feeling shell with no dead
 * links"). Without a handler, Capacitor's activity closes the app on back, from anywhere, mid-delve too. With
 * @capacitor/app listening, back does one thing at a time:
 *  1. something open over the town (a building's pane, the bags, a sheet, Settings): close the top layer, the same
 *     way the browser back and the iPhone edge swipe do (client/backnav.ts);
 *  2. a sheet or Settings open anywhere else: close it;
 *  3. in a delve: pause it. Back never quits a delve: on the pause menu or a Spark pick it does nothing (the menu's
 *     Resume and Quit and the picks are the ways on); on the end screen it goes to the town, like Main menu;
 *  4. on the town or the wake screen: ask before leaving the game (a sheet with Stay and Leave).
 *
 * The decision is kept free of the DOM so tests can drive it; client/main.ts passes in what is on screen.
 */
export interface BackScreen {
  /** The hub's back entry is on (something is open over the town): backnav closes the top layer. */
  layer: boolean;
  /** The shared sheet or Settings is open. */
  sheet: boolean;
  /** A delve is on screen (its scene is running, ended or not). */
  run: boolean;
  /** The end screen is up. */
  end: boolean;
  /** A Spark pick (draft) is up. */
  draft: boolean;
  /** The delve is paused (its pause menu is up). */
  paused: boolean;
  /** The town (the hub) or the wake screen is what's on screen. */
  home: boolean;
}

/** What one press of back does. */
export type BackDo = 'layer' | 'sheet' | 'town' | 'pause' | 'stay' | 'ask';

export function backAction(s: BackScreen): BackDo {
  if (s.layer) return 'layer';
  if (s.sheet) return 'sheet';
  if (s.run) {
    if (s.end) return 'town';
    if (s.draft || s.paused) return 'stay';
    return 'pause';
  }
  if (s.home) return 'ask';
  return 'stay';
}

/** The words of the leave sheet (Steve may veto). */
export const LEAVE_TITLE = 'Leave the game?';
export const LEAVE_STAY = 'Stay';
export const LEAVE_GO = 'Leave';

/** True inside the Android store app (not the web build, not iOS, not tests). */
export function isAndroidApp(): boolean {
  const g = globalThis as { Capacitor?: { getPlatform?: () => string } };
  try {
    return g.Capacitor?.getPlatform?.() === 'android';
  } catch {
    return false;
  }
}

/**
 * Listens for the Android back button. The plugin is loaded only in the Android app, so the web build never pulls it in
 * up front. `onBack` runs on each press; `exit` closes the app (the leave sheet's Leave).
 */
export function listenAndroidBack(onBack: () => void): (() => void) | null {
  if (!isAndroidApp()) return null;
  const app = import('@capacitor/app');
  app.then(({ App }) => App.addListener('backButton', () => onBack())).catch(() => {
    // Without the plugin, back does what Capacitor's activity does by default (closes the app).
  });
  return () => { void app.then(({ App }) => App.exitApp()).catch(() => {}); };
}
