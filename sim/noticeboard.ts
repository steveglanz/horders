/**
 * 1.0 CP6, the Notice Board (docs/design/quick-delve.md): Wick's second building, holding Quick Delve (the daily
 * seeded run, sim/content/bounty.ts) and the Weekly Cache (sim/content/cache.ts). It replaces the old daily-bounty
 * chip and the Cache's stand-in chip on the hub.
 *
 * Unlock curve (docs/design/unlock-curve.md): it lights after the third finished delve, won or lost (CACHE.boardRuns),
 * so a new player meets it in hour 1. Until then neither Quick Delve nor the Cache shows anywhere on the hub.
 * Pure: reads the save, never writes it.
 */
import { CACHE } from './content/cache';
import { savedRuns, type HeroProfile } from './hero';

/** Finished delves (won or lost, every class) before the Notice Board lights. The Cache counts wins from here. */
export const NOTICE_BOARD_RUNS = CACHE.boardRuns;

/** The Hearthkeeper's line the first time the Notice Board opens (world.md voice: 15 words or fewer). */
export const NOTICE_BOARD_FIRST_LINE = 'One run is posted for all of Wick today. The fastest names go up here.';

/** Whether the Notice Board is lit for this save. */
export function boardOpen(h: HeroProfile): boolean {
  return savedRuns(h) >= NOTICE_BOARD_RUNS;
}
