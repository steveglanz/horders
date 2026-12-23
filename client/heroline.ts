/**
 * Batch 16 step 5zzzh (5zzzb panel, 23 Dec 2026, small phone at the Banked Queen: "Cinder Mark!", "Long Night!", "Being
 * Frozen!" and two heals on the hero at once): one set of words on your hero. No Phaser, so tests can read it.
 */
import type { World } from '../sim/world';

/** Seconds a worse hit's name keeps its place from a lighter hit's. After that the newest speaks. */
export const NAME_HOLD = 0.8;

export interface NamedHit { amount: number; at: number }

/** True when a new hit's name takes the place of the one still up: it is at least as bad, it fells you, or the old one has been read. */
export function takesName(up: NamedHit | undefined, hit: NamedHit, fells: boolean): boolean {
  return !up || fells || hit.amount >= up.amount || hit.at - up.at >= NAME_HOLD;
}

/** Of the foes one death heals (Shared Pain), the one that says so: the nearest to you. */
export function nearestTo<T extends { x: number; y: number }>(list: readonly T[], x: number, y: number): T | undefined {
  let best: T | undefined, far = Infinity;
  for (const q of list) { const d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < far) { far = d; best = q; } }
  return best;
}

/** At this much coal or more there is nothing to widen. */
const COAL_FULL = 0.95;

/**
 * The solo Long Night line. Its hit is nightMax x (1 - your coal's warmth), wherever you stand. The small phone never found
 * "your coal": it is the light round you, and what widens it is what is there now, the embers of a Drifting run or her
 * Snuffers. Words open to Steve's veto.
 */
export function longNightLine(w: Pick<World, 'driftEmbers' | 'enemies' | 'player'>): string {
  if ((w.player.coal ?? 0) < COAL_FULL) {
    if (w.driftEmbers.length) return 'Your coal, the light round you, holds it off. Walk over embers to widen it';
    if (w.enemies.some((e) => e.alive && e.kind === 'snuffer')) return 'Your coal, the light round you, holds it off. Kill Snuffers to widen it';
  }
  return 'Your coal, the light round you, holds it off. The wider, the less it takes';
}
