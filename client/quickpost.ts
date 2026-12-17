// What the end screen says when a won Quick Delve's time doesn't reach today's board (main.ts submitBounty).
// Batch 9 step 4: a run refused as `wrong_build` (this app's sim differs from the server check's, server/quick-delve.ts)
// is kept on the hero (bountyBest, the Quick Delve card) and its claim is dropped: old-sim runs never go on the board,
// so the board stays fair. The player is told to update instead of seeing an error. Docs: docs/design/quick-delve.md.

/** The " · ..." note after the Quick Delve time line, or '' when nothing should show (offline, rate limit, posted). */
export function quickPostNote(reason: string | undefined): string {
  if (!reason || reason === 'too_soon') return '';
  if (reason === 'wrong_build') return " · Update the game to post today's time";
  return " · not posted: the board couldn't check this run";
}
