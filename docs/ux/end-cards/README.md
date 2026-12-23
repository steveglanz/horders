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
- The opening's won card ("Home to the Forge") keeps the old look; it was not part of this step.
