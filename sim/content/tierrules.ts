/**
 * Tier rules (CP5, docs/design/tier-rules.md): from tier 3 every tier adds one rule. Omens take tiers 3, 6, 9, 12
 * and 15 (sim/content/omens.ts omenCount); each tier in between adds one fixed rule, the same every week, and keeps
 * it on every tier above. Like an Omen, each rule asks for one reaction, is drawn before it hurts, and never heals or
 * shields a boss. Every number lives in TIER_RULE_TUNING.
 */

export type TierRuleId = 'namedHunt' | 'earlyBoil' | 'wideCircles' | 'restlessPacks' | 'hardCasts' | 'namedWard' | 'leanClears' | 'longLunges';

export interface TierRuleDef {
  id: TierRuleId;
  /** The first tier that has it (it stays on every tier above). */
  tier: number;
  name: string;
  /** What it does, shown under the tier row in the hub. */
  text: string;
  /** What the player should do about it. */
  tip: string;
}

/** In tier order. Tiers 3, 6, 9, 12 and 15 add an Omen instead. */
export const TIER_RULES: TierRuleDef[] = [
  { id: 'namedHunt', tier: 4, name: 'Named Hunt', text: 'Every delve has a named foe.', tip: 'Read its mark.' },
  { id: 'earlyBoil', tier: 5, name: 'Early Boil', text: 'Bosses start hitting harder 15 seconds sooner.', tip: 'Save your burst for the boss.' },
  { id: 'wideCircles', tier: 7, name: 'Wide Circles', text: 'Red circles cast by foes are wider.', tip: 'Step farther out.' },
  { id: 'restlessPacks', tier: 8, name: 'Restless Packs', text: 'Lunging foes lunge more often.', tip: 'Keep your roll ready.' },
  { id: 'hardCasts', tier: 10, name: 'Hard Casts', text: "A foe's cast can't be stopped in its first half second. Its bar turns blue when it can.", tip: 'Stop it a beat later.' },
  { id: 'namedWard', tier: 11, name: 'Named Ward', text: 'The named foe also shields itself below half health.', tip: 'Save a big hit for its shield.' },
  { id: 'leanClears', tier: 13, name: 'Lean Clears', text: 'Clearing a pack heals you half as much.', tip: 'Catch your breath between pulls.' },
  { id: 'longLunges', tier: 14, name: 'Long Lunges', text: 'Lunges run a third farther.', tip: 'Roll to the side, not back.' },
];

export const TIER_RULE_TUNING = {
  /** Early Boil: seconds sooner. */
  boilSooner: 15,
  /** Wide Circles: radius multiplier on a hit circle a non-boss foe casts. */
  circleScale: 1.2,
  /** Restless Packs: FOE_AI.lungeEvery multiplier. */
  lungeEvery: 0.7,
  /** Hard Casts: seconds at the start of a cast when F can't stop it. */
  hardCastLock: 0.5,
  /** Lean Clears: share of the clear's heal kept. */
  clearHeal: 0.5,
  /** Long Lunges: FOE_AI.lungeLen multiplier. */
  lungeLen: 1.33,
};

/** The rules a tier carries. */
export function tierRules(tier: number): TierRuleId[] {
  return TIER_RULES.filter((r) => tier >= r.tier).map((r) => r.id);
}

/** The rule this tier adds, if it adds one (an Omen tier or a tier below 4 adds none). */
export function tierRuleAt(tier: number): TierRuleDef | undefined {
  return TIER_RULES.find((r) => r.tier === tier);
}
