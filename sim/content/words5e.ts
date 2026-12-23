/**
 * Batch 16 step 5e (all-8 panel, 19 Dec 2026, W1/W2): the words pass's new player-facing lines that the client shows.
 * Kept here (no DOM) so tests can read them. Words open to Steve's veto (docs/design/first-sight.md "Batch 16 step 5e").
 */
import { TREASURE_MAX_RANK } from './items';

/** Batch 16 step 5e: the draft's one line on a Blueprint mark, the first time one shows (UI.blueprintWord). */
export const BLUEPRINT_WORD = 'Blueprint: a card whose plan you found in a delve. It can come up in every delve now.';
/** Batch 16 step 5e: the Kiln Mother's frame in her kiln stage names the mark on the bellows (client/kilnhint.ts). */
export const KILN_FRAME_LINE = 'Break the gold-marked bellows';
/** Batch 16 step 5zz part 2: the boss frame's own line while the Kiln Mother sits in the kiln (her bar greys over). */
export const KILN_LOCK_LINE = "<b>Can't be hurt</b> while she is in the kiln";
/** Batch 16 step 5zzzzp: that line with the bellows to break in it, or without while another order speaks (Hud.kilnOrder). */
export function kilnFrameLine(order: boolean): string {
  return order ? `<b>Can't be hurt:</b> ${KILN_FRAME_LINE[0].toLowerCase()}${KILN_FRAME_LINE.slice(1)}` : KILN_LOCK_LINE;
}
/** Batch 16 step 5e: under a Treasure's rank, how the rank grows (a copy ranks it up; at the top a copy pays embers). */
export function treasureRankHow(rank: number): string {
  return rank < TREASURE_MAX_RANK ? 'Find another copy to rank it up.' : 'Top rank: more copies turn into embers.';
}
