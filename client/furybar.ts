import type { Enemy, World } from '../sim/world';
import { BELLOWS_FURY, BOSS_FURY, EBB_FURY, FORK_FURY, HEIR_FURY, IRON_FURY, QUEEN_FURY, STAMP_FURY, YSMERETV2 } from '../sim/world';

/**
 * Panel 12 Dec (roadmap follow-up 1b): Crack read, but no tester could say what the boss's Fury was or when the next
 * step came, and two asked for notches on the bar. This works out, for the boss frame, where her next Crack and Fury
 * steps sit on her bar and the name of the next one. It mirrors World.furyOn / furyHit (sim/world.ts) without touching
 * the sim: the steps are BOSS_FURY.at of her WHOLE health, and each boss's Fury names are in its own table.
 */

/** The Kiln Mother's table says plain "Fury" for steps 1 and 2; the frame names what they bring. */
const KILN_NAMES = (open: boolean) => ['Hounds', open ? 'Kiln Ripple' : 'Into the kiln', BOSS_FURY.names[2], BOSS_FURY.names[3]];

const NAMES: Partial<Record<string, readonly string[]>> = {
  maelra: BELLOWS_FURY.names,
  lensmother: HEIR_FURY.names,
  nhevra: QUEEN_FURY.names,
  hessa: EBB_FURY.names,
  ondrel: IRON_FURY.names,
  oskel: STAMP_FURY.names,
  ysmeret: FORK_FURY.names,
};

export interface FuryPlan {
  /** The steps still to come, as fractions of the bar as drawn (0..1), highest first. */
  notches: number[];
  /** The next step's name and where it lands on the bar, or none once all four are passed. */
  next?: { name: string; at: number };
}

/** Where a Fury boss's steps still to come sit on her bar, or null for a foe with no Fury steps. */
export function furyPlan(w: World, e: Enemy): FuryPlan | null {
  if (e.def.rank !== 'boss' || w.stress) return null;
  const open = w.kmOpen > 0;
  const names = e.kind === 'kilnMother' ? (open || w.kmStage > 0 ? KILN_NAMES(open) : undefined) : NAMES[e.kind];
  if (!names) return null;
  // Cousin Fork's stage 2: her two flames share a pool that is YSMERETV2.split of her whole health (forkFuryCheck).
  const whole = e.kind === 'ysmeret' && w.ysStage === 2 ? YSMERETV2.split : 1;
  const notches: number[] = [];
  for (let s = w.furyStep; s < BOSS_FURY.at.length; s++) notches.push(Math.min(1, BOSS_FURY.at[s] / whole));
  const s = w.furyStep;
  return { notches, next: s < BOSS_FURY.at.length ? { name: names[s], at: notches[0] } : undefined };
}
