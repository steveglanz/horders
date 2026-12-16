/**
 * Quick Delve (1.0 CP6, docs/design/quick-delve.md; the daily bounty, R7, until then): a short delve that is the
 * same for every player on a given day: the same dungeon, map (sim/halls.ts genQuick), fights, spawns and one twist
 * (an Omen). Pure: the client passes the day, the sim never reads the clock. Only the tier is the hero's own, so it
 * stays a fair challenge for everyone. Code and save fields keep the old "bounty" name (World.bounty,
 * HeroProfile.bountyDay, the bounty_bests board in supabase/migrations/0006), so old saves and the live board carry on.
 * It shows on the Notice Board (sim/noticeboard.ts), which lights after the third finished delve.
 */
import { Rng } from '../rng';
import { DUNGEONS, BOUNTY_DUNGEON_IDS, DungeonId, EncounterId } from './dungeon';
import { OMEN_IDS, OmenId } from './omens';
import { MAX_TIER } from './scaling';

export const BOUNTY = {
  /** Embers paid for the first Quick Delve win of the day: base plus per tier. */
  emberBase: 30,
  emberPerTier: 6,
  /**
   * Levels (and drafts) the hero starts with, for openers a Quick Delve skips. Batch 8 fix 6a (16 Dec 2026): 2 -> 0, it
   * now plays both openers as trash rooms and earns those levels itself.
   */
  headStart: 0,
};

export interface Bounty {
  day: number;
  seed: number;
  dungeon: DungeonId;
  route: EncounterId[];
  twist: OmenId;
  tier: number;
}

/** Day number (days since 1 Jan 1970, UTC), so the bounty turns over at the same moment everywhere. */
export function dayOf(ms: number): number {
  return Math.floor(ms / (24 * 3600 * 1000));
}

/** Tier a hero takes the bounty at: one below their best, so it's a confident run, not a wall. */
export function bountyTier(maxTier: number): number {
  return Math.max(1, Math.min(MAX_TIER, maxTier - 1));
}

/**
 * The day's bounty. Dungeon, route, twist and seed come only from the day.
 * If the day's dungeon is still locked for this hero, they get the Kiln
 * version of the same day (same twist and seed).
 */
export function bountyFor(day: number, maxTier: number): Bounty {
  const rng = new Rng(((day | 0) * 2246822519) ^ 0x2c1b3c6d);
  const seed = rng.int(0x80000000);
  const twist = OMEN_IDS[rng.int(OMEN_IDS.length)];
  // Group dungeons never host the bounty: everyone must be able to run it alone.
  const dayDungeon = BOUNTY_DUNGEON_IDS[rng.int(BOUNTY_DUNGEON_IDS.length)];
  const pickN = rng.int(1 << 16);
  const pickH = rng.int(1 << 16);
  const dungeon = maxTier >= DUNGEONS[dayDungeon].unlockTier ? dayDungeon : 'kiln';
  const d = DUNGEONS[dungeon];
  const named = d.named[pickN % d.named.length];
  const hard = d.hard.filter((h) => h !== named);
  // Batch 8 fix 6a (16 Dec 2026): two trash rooms of the place's openers come first, as on a full delve, so the run lasts
  // 3-5 min. Drawn last, so the day's seed, Omen, place and fights are the ones they were before.
  const openers = d.openers.filter((e) => e !== named);
  const o1 = openers[rng.int(openers.length)];
  const rest = openers.filter((e) => e !== o1);
  const o2 = rest[rng.int(rest.length)];
  return { day, seed, dungeon, route: [o1, o2, named, hard[pickH % hard.length], d.boss], twist, tier: bountyTier(maxTier) };
}

export function bountyEmbers(tier: number): number {
  return BOUNTY.emberBase + BOUNTY.emberPerTier * tier;
}
