# The loss screen (batch 17 step 4, 22 Dec 2026)

`client/lossflow.ts`, over the end screen, for every lost delve but the opening's own card, a Boss Rush and the Deeper Door.

- `before-after.jpg`: 393x690, the same loss on main's end screen and on this one.
- `sizes.jpg`: a full loss (a Key, a level, a better piece) at 390x844, 320x568 and 320x568 Large text, then lava and the Tide.

Check: `npm run build && node tools/lossflowcheck.cjs <outDir>` (six phone sizes, Large text, reduced motion, every button).

Design calls, open to Steve's veto:

- One screen with nothing to tap through first: a loss should lead back into a delve quickly.
- The one tip gets a small "Next time" over it.
- The embers and pieces a loss keeps always show, even when four other lines came first.
- With "Try tier N" in the row, "More about this delve" reads "See more", so all three fit at 320 px.
- On a short phone the least important lines give way, then the XP bar. All of it stays behind More.
