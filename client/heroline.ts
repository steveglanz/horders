/**
 * Batch 16 step 5zzzh (5zzzb panel, 23 Dec 2026, small phone at the Banked Queen: "Cinder Mark!", "Long Night!", "Being
 * Frozen!" and two heals on the hero at once): one set of words on your hero. No Phaser, so tests can read it.
 */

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
