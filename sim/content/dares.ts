/**
 * Top ten step 13 (docs/design/top-ten.md idea 10, "Dares"): any of the 8 Omens, turned on by the player for one run,
 * each for more loot. Keys stay the ladder; Dares are a menu. Picked on the delve screen once the hero has won Kiln
 * tier 3 (maxTier 4). An Omen the run already carries (this week's tier Omens, the world boss's) can't be dared again.
 * Solo delves only: not the opening, the ease-in, a Quick Delve (same run for everyone), a key run or a party.
 */
import { OMEN_IDS, OmenId } from './omens';
import { sealed, type SealHolder } from './freepart';

export const DARE_TUNING = {
  /**
   * The hero's maxTier from which the Dares menu opens. Batch 4 fix step 6c (15 Dec 2026): tier 15 open (about
   * 130 minutes in, a first of hour 3), was 4 (Kiln tier 3 won, minute 17, among a dozen other hour-one firsts).
   */
  openTier: 15,
  /** Extra loot luck per Dare, added to the Omen luck (OMEN_TUNING.luckPerOmen is per tier Omen). */
  luckEach: 0.1,
};

/** Whether this hero can pick Dares yet (batch 10 step 2: and Dares aren't behind the First Seal for them). */
export function daresOpen(maxTier: number, hero: SealHolder = {}): boolean {
  return maxTier >= DARE_TUNING.openTier && !sealed(hero, 'dares');
}

/** The Dares that apply: known Omen ids, once each, in OMEN_IDS order, leaving out Omens the run already carries. */
export function daresFor(picked: readonly string[] | undefined, carried: readonly OmenId[] = []): OmenId[] {
  if (!picked?.length) return [];
  const set = new Set(picked);
  return OMEN_IDS.filter((id) => set.has(id) && !carried.includes(id));
}

/** "+20% loot" for n Dares. */
export function dareLootLine(n: number): string {
  return `+${Math.round(n * DARE_TUNING.luckEach * 100)}% loot`;
}
