/**
 * Difficulty that adapts to who is fighting: how many heroes are in the party,
 * and how a hero has been doing on a tier. Pure data and functions, so the
 * server can apply the same numbers to co-op rooms and world bosses later.
 * Background and sources: docs/design/group-play.md.
 */
import { sealTop } from './freepart';

/**
 * Steve, 26 Nov 2026: the tier ladder tops out at tier 15. Everything new (dungeons, raids, Omens, the loot
 * ladder and the Mythic first clear) has arrived by then; past it foes only grew bigger numbers. Delver's Keys
 * stay the endless ladder. A hero's stored maxTier is the highest tier unlocked, and MAX_TIER + 1 means tier
 * 15 is beaten (so keys, bounties and first-clear loot still know that).
 */
export const MAX_TIER = 15;

/** The highest tier a hero can pick, from their stored maxTier. */
export function topTier(maxTier: number): number {
  return Math.max(1, Math.min(MAX_TIER, maxTier));
}

/** Batch 10 step 2: the highest tier this hero may start, topTier held at the First Seal's last free tier (sealTop). */
export function playTop(h: { maxTier: number; sealBroken?: boolean }): number {
  return sealTop(h, topTier(h.maxTier));
}

/**
 * Batch 16 step 5s (20 Dec 2026): the lowest tier the hub offers in a place, its door (unlockTier). Below its door a place
 * has none of its door sizing, so its boss fell in 8-12 s and its rooms never hurt (Coldmarrow t3, Glarewell t2). Never
 * above the hero's top tier (a place shows only once its door is open, so that is a guard, not a rule).
 */
export function placeFloorTier(h: { maxTier: number; sealBroken?: boolean }, unlockTier: number): number {
  return Math.max(1, Math.min(unlockTier, playTop(h)));
}

/**
 * The tier the hub opens on. CP2 Kiln panel (27 Nov): opening on the top unlocked tier, which is always the one not yet
 * won, sent returning players into their hardest fight and they died in 10-40 s. So the hub opens on the tier last
 * delved (a win on the top tier moves that up to the new top), and a save from before that opens on the highest tier
 * won. A fresh hero opens on tier 1.
 */
export function startTier(h: { maxTier: number; lastTier?: number; sealBroken?: boolean }): number {
  const top = playTop(h);
  if (h.lastTier !== undefined) return Math.max(1, Math.min(top, h.lastTier));
  return Math.max(1, Math.min(top, h.maxTier - 1));
}

/** Party sizes the game is tuned for (co-op is planned for 2 to 4). */
export const MAX_PARTY = 4;

/**
 * Enemy health multiplier for a party of `n`. Each extra hero adds about a
 * full hero's damage, but groups lose some of it to movement and overlap, so
 * health grows a little slower than linearly: 1, 1.775, 2.5, 3.175.
 */
export function partyHealth(n: number): number {
  const k = clampParty(n) - 1;
  return 1 + 0.8 * k - 0.025 * k * k;
}

/**
 * Enemy damage per hit doesn't scale with party size: a hit should hurt the
 * same whoever takes it. Groups face more mechanics instead (see partyMechanics).
 */
export function partyDamage(_n: number): number {
  return 1;
}

/**
 * Extra copies of targeted mechanics (rings, soak circles) per party: one per
 * hero, so every player has something to handle and nobody idles.
 */
export function partyMechanics(n: number): number {
  return clampParty(n);
}

export function clampParty(n: number | undefined): number {
  return Math.max(1, Math.min(MAX_PARTY, Math.floor(n ?? 1)));
}

/**
 * Grit: a small, visible boost after repeated defeats on the same tier, so
 * a wall is hard but never hopeless. Each loss in a row adds a stack, a win
 * clears them. Capped low so it nudges rather than carries.
 */
export const GRIT = {
  perStack: 0.05,
  maxStacks: 3,
  /** A loss counts toward Grit only after this many seconds, or once a fight is cleared. */
  minTime: 30,
};

export function gritMult(stacks: number | undefined): number {
  return 1 + GRIT.perStack * Math.max(0, Math.min(GRIT.maxStacks, Math.floor(stacks ?? 0)));
}
