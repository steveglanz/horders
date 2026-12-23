# The last three end screens (batch 17 step 6c, 23 Dec 2026)

The opening's lost fight, a Boss Rush and the Deeper Door's room, in the loss screen's hand. `client/lossflow.ts` draws them (`showEndCard`), `client/endcards.ts` has their words.

- `before-after.jpg`: 390x844, main on top, this under it.
- `sizes.jpg`: 320x568, some with Large text, with a six-boss Rush.

Check: `npm run build && KIND=rush node tools/endcardscheck.cjs <outDir>` (also `opening`, `deeper`; one to two minutes each, run them side by side). It replaces `endshots.cjs`.

Design calls, open to Steve's veto:

- A finished Rush and a won Deeper Door are in the win screen's gold: your hero on their feet by the broken boss, or by the piece the room gave.
- The Deeper Door leads with that piece by name and whether it beats yours. Its full card is behind "See its stats".
- "Deeper, and back" loses its comma in the drawn letters.
- Embers and what you now hold share one row ("+6 embers, 2 a boss", "You have 57").
- The Sparks picked in a Rush moved behind "See your Sparks".
- When space runs out, the row of dodge rolls and stopped casts goes first, or the Rush's old best time.

## The opening's won card (step 6d, 23 Dec 2026)

The last end screen in the old look, now drawn by the same layer (`homeView` in `client/endcards.ts`). `won-before-after.jpg`: 390x844, main on the left. `won-sizes.jpg`: 320x568, 320x568 Large, 375x553, 390x844 Large, 568x320. Check: `KIND=home node tools/endcardscheck.cjs <outDir>`.

Design calls, open to Steve's veto:

- The words are the old card's. "Back in Wick, the Forge lights." moved down to the button that goes there.
- What the new Spark does (the old card's "More") and the item's level, slot and stats (its hold) are left off. The Spark's card says it when it is first offered; the Forge and the Bags show the item.
- When space runs out, the row of dodge rolls and stopped casts goes first, as on the lost card.
