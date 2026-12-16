/**
 * P3 Delver's Keys (Mythic+ style). Each solo dungeon has a key level per hero.
 * A key run is played at the hero's best beaten tier, with tougher foes per key
 * level and one more Omen every two levels (up to all five). Win inside the par time and
 * the key goes up; lose and it goes down. Pure data and functions; spec:
 * docs/design/keys.md.
 */
import { OMEN_IDS, OmenId, omenCount, omenOrder } from './omens';
import { MAX_TIER } from './scaling';

export const KEYS = {
  /** Keys open once the hero has unlocked this tier (two Omens by then). */
  unlockTier: 6,
  /** Batch 4 fix step 6c (15 Dec 2026): and this hero level (about 100 minutes in), so Keys are a first of hour 2. */
  openLevel: 10,
  /** Each key level: enemy health and damage up this much (on top of the tier). */
  hpPerLevel: 0.06,
  dmgPerLevel: 0.03,
  /** Par time for the whole delve, in seconds. Inside `fast` × par the key goes up two. */
  par: 480,
  fast: 0.8,
  /** One more Omen every this many key levels, up to all five. */
  levelsPerOmen: 2,
  /** Embers for a key win: per key level. */
  emberPerLevel: 8,
  /**
   * Batch 6 fix step 6a: 99 (was 30), the leaderboard's own check (migration 0004). At 30 a capped hero topped the
   * ladder in about 20 key runs and was dry again; keys.md says the ladder never ends, and with Key loot at half an
   * item level a level the climb slows by itself (see ilvlPerLevel).
   */
  maxLevel: 99,
  /**
   * Batch 6 fix step 6a (15 Dec 2026): something to earn past the level and Forge caps. A key run's loot rolls this
   * many item levels higher per key level (rounded down), and a new best Key win raises the Forge cap the same way
   * (`keyForgeLead` in sim/forge.ts). So past level 20 and tier 15 the Key ladder is the one way up, paid in play
   * (no-chores rule). 0.5, not 1: at 1 the climb fed itself (tools/pastcaps.ts: a perfect bot +70 and gear 36 -> 100 in
   * 45 runs); at 0.5 it reaches about +40-50 and gear about 54, and slows there with 2 runs at most between upgrades.
   */
  ilvlPerLevel: 0.5,
  /**
   * Batch 6 fix step 6e (16 Dec 2026): Forge cap levels per Key level of the best Keys won in the OTHER places, added
   * together (`keyForgeLead`). With only the single best Key lifting the cap, the 10-hour re-run went 3 delves in a row
   * with no visible upgrade twice and held 1,130 embers in hour 10: Key and built-up-fire wins away from the top Key
   * paid 300-450 embers the capped Forge could not take. At 0.1 every 10 Key levels held elsewhere add a Forge level;
   * one place's player is unchanged. 0.25 put the cap 15 item levels over the best Key's drops (runs away from loot).
   */
  otherForgePerLevel: 0.1,
};

/** Extra item levels on a key run's loot. */
export function keyIlvl(level: number): number {
  return Math.floor(Math.max(0, Math.floor(level)) * KEYS.ilvlPerLevel);
}

/** The tier a key run is played at: the hero's best beaten tier. */
export function keyTier(maxTier: number): number {
  return Math.max(1, Math.min(MAX_TIER, maxTier - 1));
}

/** The key run's Omens: the week's tier Omens plus one more every `levelsPerOmen` key levels, up to all of them (8 from CP5). */
export function keyOmens(tier: number, week: number, level: number): OmenId[] {
  const extra = Math.floor(Math.max(0, level) / KEYS.levelsPerOmen);
  return omenOrder(week).slice(0, Math.min(OMEN_IDS.length, omenCount(tier) + extra));
}

/** Enemy health and damage multipliers for a key level. */
export function keyScale(level: number): { hp: number; dmg: number } {
  const k = Math.max(0, level);
  return { hp: 1 + KEYS.hpPerLevel * k, dmg: 1 + KEYS.dmgPerLevel * k };
}

/** How the key moves after a run: +2 fast, +1 inside par, 0 for a slow win, −1 for a loss. */
export function keyStep(victory: boolean, time: number): number {
  if (!victory) return -1;
  if (time <= KEYS.par * KEYS.fast) return 2;
  if (time <= KEYS.par) return 1;
  return 0;
}

export function keyEmbers(level: number, victory: boolean): number {
  return victory ? KEYS.emberPerLevel * Math.max(1, level) : 0;
}
