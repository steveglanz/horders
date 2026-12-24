import { EMBER_JOB, HEARTH_JOB } from '../sim/world';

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

/**
 * Batch 16 step 5zzx (5zzw small phone: 50 s in the wrong place, no clock anywhere). For as long as Hold the hearth runs
 * one chip takes the other chips' place: the seconds left, which stop while the fire is out, and then what brings it back
 * (`how`: unless something more pressing is speaking, oneMessage). The fire comes back only once no foe stands at it.
 * Words open to Steve's veto.
 */
export function hearthLine(job: { heat: number; held: number; atBowl: number }, how: boolean): string {
  const left = Math.max(1, Math.ceil(HEARTH_JOB.hold - job.held));
  if (job.heat > 0) return `Hold the hearth: ${left} s`;
  return how ? `Fire out! ${job.atBowl > 0 ? 'Clear the foe at it' : 'Stand by it'}: ${left} s` : `Fire out: ${left} s`;
}

/**
 * Batch 16 step 5zzzi (5zzzb small phone: no count of the embers left, and "expected to be told how to fight back"): for
 * as long as Carry the ember runs one chip takes the other chips' place. It counts the embers still out (`left`). Holding
 * one it says what still works; empty-handed with more of the room's foes `up` than the hunters alone, what to do first.
 * `how`: unless something more pressing is speaking (oneMessage). Words open to Steve's veto.
 * Step 5zzzzo: in a fight an ember comes only to a hero who stays on it, so standing on one (`taking`) it says that.
 */
export function emberLine(left: number, holding: boolean, up: number, how: boolean, taking = false): string {
  if (holding) return `Embers: ${left} left. Skills and Roll only${how ? ', follow the gold line' : ''}`;
  if (taking && how) return `Embers: ${left} left. Stay on it to take it`;
  return `Embers: ${left} left${how && up > EMBER_PACK_UP ? '. Fight first, then carry' : ''}`;
}
/** Up to this many foes are what a lull looks like: one new hunter comes every EMBER_JOB.huntEvery s. */
export const EMBER_PACK_UP = EMBER_JOB.huntCap - 2;

/** Batch 16 step 5zzzp: how long a big word waits for its turn in the top HUD before it is stale, and how long one must have shown to count as read (ms). */
export const DING_WAIT = 3000;
export const DING_READ = 600;
