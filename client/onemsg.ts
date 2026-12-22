/**
 * One message at a time in a fight (batch 16 step 5zzj; Steve, 22 Dec 2026: "keep the ui tight and the focus on the
 * screen"). The page has five places that can tell you something in a fight: the coach line, the big mid-screen pop, the
 * banner, the boss-order chip under your health and the opening's frozen "Paused:" line. 7 of 8 panel testers called the
 * fight crowded; one shot had three orders up at once. Now only the most pressing one shows; the rest wait or are dropped
 * (Hud.oneMessage). Marks on the floor ("Stand here 3.1") and names over foes are part of the fight, not messages.
 */
export interface Voices {
  /** The opening's freeze: the game waits on this button. */
  hold: boolean;
  /** A big mid-screen order ("Get to the green!"), not the "Quenched!" cheer. */
  pop: boolean;
  /** A warning banner: a move that is about to land (Hud.warn). */
  warn: boolean;
  /** A coach line for this very moment: Roll, Quench, Combustion. */
  urgent: boolean;
  /** A chip under your health that tells you what to do ("Split Flame 4s: step off your red mark"). */
  order: boolean;
  /** Any other banner: the room's name, a phase, a taunt. */
  banner: boolean;
  /** Any other coach line ("Tap to cast"). */
  coach: boolean;
}
export type Voice = keyof Voices;
/** Most pressing first. */
export const VOICE_ORDER: readonly Voice[] = ['hold', 'pop', 'warn', 'urgent', 'order', 'banner', 'coach'];

/** The one that speaks, or undefined when all are quiet. */
export function speaker(v: Voices): Voice | undefined {
  return VOICE_ORDER.find((k) => v[k]);
}

/** A room's or phase's banner pushed aside waits this long (ms) for its turn, then is dropped: later it would be stale. */
export const BANNER_WAIT = 6000;
