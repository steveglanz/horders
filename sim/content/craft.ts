/**
 * Batch L step L6 (docs/design/loot-chase.md 2g; Steve 20 Dec 17:41Z: "talents for loot and for your delve, not only
 * for your character"). Delver's Craft is a short town track bought with embers, five ranks in order. Each rank makes
 * the delve's chest better; none touches a fight, so the 60-90 s boss bands and the gate never move.
 *
 * The ranks are an account field (`HeroProfile.craft`, like the shared ember purse): every class shares them.
 * Names searched as exact phrases against WoW (warcraft.wiki.gg) on 20 Dec 2026: no hits for Chest Luck, Door Peek,
 * Gap Finder, Hoard Promise or Twin Find ("Steady Aim", the doc's first idea for rank 3, is a WoW Hunter talent).
 */
import type { HeroProfile } from '../hero';

export type CraftId = 'luck' | 'peek' | 'aim' | 'promise' | 'twin';

export interface CraftRank {
  id: CraftId;
  name: string;
  /** One plain line, shown on the Forge's Delver's Craft list. */
  text: string;
  /** Embers to buy this rank (ranks are bought in order). */
  cost: number;
}

/**
 * Prices: income past the caps is large (the 20-hour run held 109,310 embers before Refire) but early embers all go to
 * the Forge, so rank 1 is a few delves' embers and each rank after doubles. Measured with tools/economy.ts POLICY=craft.
 */
export const CRAFT_RANKS: readonly CraftRank[] = [
  { id: 'luck', name: 'Chest Luck', text: 'One chest in 10 that would be Wooden is Iron instead.', cost: 400 },
  { id: 'peek', name: 'Door Peek', text: 'At the boss, see which chest you are playing for.', cost: 800 },
  { id: 'aim', name: 'Gap Finder', text: 'A chest\u2019s first piece goes to a slot it beats 75% of the time, not 60%.', cost: 1600 },
  { id: 'promise', name: 'Hoard Promise', text: 'A Hoard chest at least once every 40 won delves.', cost: 3200 },
  { id: 'twin', name: 'Twin Find', text: 'One Iron chest in 4 holds 2 pieces.', cost: 6400 },
];

export const CRAFT = {
  /** Chest Luck: this share of all chests moves from Wooden to Iron (while Wooden has that much). */
  luck: 0.1,
  /** Gap Finder: CHEST.aim with the rank. */
  aim: 0.75,
  /** Hoard Promise: the chest is a Hoard when this many won delves in a row (this one counted) opened none. */
  promise: 40,
  /** Twin Find: an Iron chest's chance of a second piece (from tier CHEST.twoPiecesTo + 1; below it holds 2 already). */
  twin: 0.25,
};

/** Ranks bought (0-5). */
export function craftRank(h: Pick<HeroProfile, 'craft'>): number {
  return Math.max(0, Math.min(CRAFT_RANKS.length, Math.floor(h.craft ?? 0)));
}

/** True when `h` holds the rank `id`. */
export function hasCraft(h: Pick<HeroProfile, 'craft'>, id: CraftId): boolean {
  return CRAFT_RANKS.findIndex((r) => r.id === id) < craftRank(h);
}

/** The next rank to buy, or undefined once all five are held. */
export function nextCraft(h: Pick<HeroProfile, 'craft'>): CraftRank | undefined {
  return CRAFT_RANKS[craftRank(h)];
}

/** Buys the next rank. Returns it, or undefined when none is left or embers are short. */
export function buyCraft(h: HeroProfile): CraftRank | undefined {
  const r = nextCraft(h);
  if (!r || h.embers < r.cost) return undefined;
  h.embers -= r.cost;
  h.craft = craftRank(h) + 1;
  return r;
}
