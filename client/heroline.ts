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

/** World units from your hero within which a floating word counts as one of yours to read. */
export const NEAR_HERO = 110;

export interface NearWord { /** A hit's name, not a call-out. */ name?: boolean; age: number }

/**
 * Batch 16 step 5zzzp: of the words floating near your hero (a hit's name, "Parry!", "Brittle +15%"), the one that stays: the
 * newest, but a hit's name keeps its place for NAME_HOLD.
 */
export function oneWord<T extends NearWord>(words: readonly T[]): T | undefined {
  const by = (list: readonly T[]) => list.reduce<T | undefined>((a, b) => (a && a.age <= b.age ? a : b), undefined);
  return by(words.filter((q) => q.name && q.age < NAME_HOLD)) ?? by(words);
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
