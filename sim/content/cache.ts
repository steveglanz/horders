/**
 * 1.0 CP6 the Weekly Cache (docs/design/weekly-cache.md): one weekly store filled by wins only. It replaces the
 * weekly quests (and their party quest and title). The 1st, 3rd and 6th win of a week each open one pick; a pick
 * offers up to 3 rewards (embers, the next Blueprint, a Rare-or-better item) and you take one. Pure: the client
 * passes the week (weekOf in omens.ts), the sim never reads the clock.
 */
import { Rng } from '../rng';
import { DUNGEONS, DungeonId, SOLO_DUNGEON_IDS } from './dungeon';
import { MAX_TIER } from './scaling';

export const CACHE = {
  /** Wins in a week that each open one pick. The 7th win and on open nothing more that week. */
  opens: [1, 3, 6],
  /** The Notice Board lights after this many finished delves (unlock-curve.md); wins before that don't fill it. */
  boardRuns: 3,
  /** Picks waiting at most: an unpicked one survives the week turning, but no more than this many pile up. */
  maxPending: 3,
  /** The embers reward: base plus per tier of the hero's best, the same as one old weekly quest. */
  emberBase: 40,
  emberPerTier: 8,
};

/** The Hearthkeeper's line the first time the Cache opens (world.md voice: 15 words or fewer). */
export const CACHE_FIRST_LINE = 'Wick keeps a store for those who come back winning. Take your share.';

/** The account's Cache (shared by every class, like the old weekly quests). */
export interface CacheState {
  /** The week `wins` counts. */
  week: number;
  /** Wins this week, capped at the last opening. */
  wins: number;
  /** Opened picks not yet taken. */
  pending: number;
  /** Picks taken in all, ever: seeds the next pick's rewards. */
  taken: number;
}

export type CacheRewardKind = 'embers' | 'blueprint' | 'item';

/** The state for `week`: a turned week starts at 0 wins and keeps its waiting picks. */
export function cacheState(cur: CacheState | undefined, week: number): CacheState {
  if (!cur) return { week, wins: 0, pending: 0, taken: 0 };
  return cur.week === week ? cur : { ...cur, week, wins: 0 };
}

/** Picks a week's `wins` have opened. */
export function cacheOpened(wins: number): number {
  return CACHE.opens.filter((w) => wins >= w).length;
}

/** The wins that open the next pick this week, or undefined when the week's picks are all open. */
export function cacheNextAt(wins: number): number | undefined {
  return CACHE.opens.find((w) => wins < w);
}

/** The embers reward for a hero whose best open tier is `maxTier`. */
export function cacheEmbers(maxTier: number): number {
  return CACHE.emberBase + CACHE.emberPerTier * Math.max(1, Math.min(MAX_TIER, maxTier));
}

/** The place a Cache item comes from: the deepest solo place open at `maxTier`. */
export function cachePlace(maxTier: number): DungeonId {
  let best: DungeonId = 'kiln';
  for (const id of SOLO_DUNGEON_IDS) if (DUNGEONS[id].unlockTier <= maxTier && DUNGEONS[id].unlockTier >= DUNGEONS[best].unlockTier) best = id;
  return best;
}

/** The rng for pick number `taken` (0-based): the same pick shows the same item until it is taken. */
export function cacheRng(taken: number): Rng {
  return new Rng((((taken | 0) + 1) * 2654435761) ^ 0x63616368);
}

/** The end-screen line for a win that opened a pick: the week's wins so far and where the pick waits. */
export function cacheLine(wins: number): string {
  const next = cacheNextAt(wins);
  return `Weekly Cache opened (${wins} ${wins === 1 ? 'win' : 'wins'} this week): pick your reward at home${next ? `. Next at ${next} wins` : ''}`;
}
