/**
 * Batch 16 step 5zzzzzt (25 Dec 2026; veteran, 5zzzzzq panel: "Felled by an empty gold circle. I did not know what that was"):
 * every gold circle's own name, by its telegraph's owner. The fight's chip, the blow that fells you and the loss screen all
 * say the same one. Names open to Steve's veto.
 */
const NAMES: Record<number, string> = {
  [-2]: 'Vents',
  [-3]: 'Downstroke',
  [-4]: 'Banked Coal',
  [-5]: 'Tithe',
  [-6]: 'Snuffed Out', // QUEEN_FURY.ringOwner
};
const DEFAULT = 'Kiln Brand';

/** The circle's name. A TOGETHER ring (owner -7) is named by the move that drew it (`cause`). */
export function soakName(owner: number, cause?: string): string {
  return NAMES[owner] ?? (cause || DEFAULT);
}

/** Whether a blow's cause is one of the circles that hurt when empty. */
const GOLD = new Set([DEFAULT, NAMES[-2], NAMES[-3]]);
export const isGoldCircle = (cause: string): boolean => GOLD.has(cause);
