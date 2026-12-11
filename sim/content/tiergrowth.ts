import { dpow } from '../dmath';
/**
 * How foe health and damage grow with tier (CP5, 29 Nov 2026; docs/design/tier-rules.md, "Number growth halved").
 *
 * The plan of record: "from tier 3 each tier adds a rule, and number growth per tier is halved" (roadmap, vision
 * section 9). A tier step used to add foe health x1.22 and damage x1.12 everywhere. Now a step adds the full amount
 * only up to a place's entry tier, and half of it (x1.11 health, x1.06 damage) on every tier above that, where the
 * tier's rule (an Omen or a fixed rule, sim/content/tierrules.ts) carries the rest of the difficulty.
 *
 * A place's entry tier is the later of its unlock tier and tier 3 (the first rule tier). So each place plays exactly
 * as before at the tier it opens on, which is where it was tuned (PLACE_HP, the boss tables, the matrix gear files,
 * KILN_BOSS_HP for tiers 1-3). This is the same as halving growth everywhere and folding the difference into each
 * place's own scale, written once instead of in every place's tuning.
 */
export const TIER_GROWTH = {
  /** Per tier up to a place's entry tier. */
  hp: 1.22,
  dmg: 1.12,
  /** Per tier above it: half the step. */
  halfHp: 1.11,
  halfDmg: 1.06,
  /** The first rule tier: steps up to here always grow in full. */
  firstRuleTier: 3,
};

/** The tier a place's halved growth starts from. */
export function entryTier(unlockTier: number): number {
  return Math.max(TIER_GROWTH.firstRuleTier, unlockTier);
}

/** Foe health and damage multipliers for `tier` in a place that unlocks at `unlockTier` (1 at tier 1). */
export function tierGrowth(tier: number, unlockTier: number): { hp: number; dmg: number } {
  const e = entryTier(unlockTier);
  const full = Math.max(0, Math.min(tier, e) - 1);
  const half = Math.max(0, tier - e);
  return {
    hp: dpow(TIER_GROWTH.hp, full) * dpow(TIER_GROWTH.halfHp, half),
    dmg: dpow(TIER_GROWTH.dmg, full) * dpow(TIER_GROWTH.halfDmg, half),
  };
}
