# The Flue goes up in smoke (batch 6 fix 7p, 16 Dec 2026)

**Why.** Place-naming re-run 4 (playtesters/reports/2026-12-16-places-rerun4): the Flue and the Glarewell were both 3 of 6.
Fix 7o's cool white daylight shaft was the Glarewell's own "white glare" cue, so three testers swapped the two places.

**What changed.**
- `landmarks.ts` `flueStack()` (`FLUE_STACK`): over each flue mouth, a dim grey-brown smoke column (soft puffs, normal
  blending, so it darkens, never lights) rising off the soot heap into the stack: a round shaft of sooted firebrick
  hanging above the mouth, leaning back from the camera so it shows at the top of the room. Map rooms and boss room.
  It replaces the white shaft and its bright dust. Stack length 8: at 14 the stack of the room south of you reached
  into your camera's view and covered the fight.
- The flue mouth's soot heap lost its pale pool of daylight (dull ash grey now).
- Boss room: the five soft light cones every boss room has (key-light coloured, so cold white in the Flue) are off in
  the Flue. They stood as pale columns round the fight.
- No bright white light is left in the Flue.

**Draws (4 heroes).** 390x844: map 67 -> 67, boss 81 -> 78. 320x568: map 65, boss 75 (bar 96).

**Shots.** `before-after.jpg`: map before, map after, boss before, boss after (390x844, seed 3). Re-make with
`TAG=after bash docs/art/flue-smoke/run.sh`.

**Next.** Re-run the 6-tester naming panel (docs/art/place-names/run.sh, new shuffle). Done when the Flue and the
Glarewell are each 4 of 6 on both shots and at most 1 tester swaps them.
