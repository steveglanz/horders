# Mixed-up places made recognisable (batch 9 fixes 1b-1d, 17 Dec 2026)

Rerun7 (playtesters/reports/2026-12-16-places-rerun7 in project files) failed four places, on main too: the Ashvents read as the Kiln (flat fire grates on warm stone), the Flue as the Foundry or the Ashvents (its round flue mouth in the floor read as a pit or a steaming basin), the Smeltery trash room as the Pressworks (straight legs under a flat girdle = a press frame), and the Kiln swung with them.

- **1c Ashvents** (`landmarks.ts` `ventStacks`, `ASH_STACKS`, `SOLID.ashvents`): over each grate stands a vent stack, a tall cone of dark clinker with a bright sulphur-yellow lip, yellow streaks and fire in its mouth; the flame jets leap from the mouths. Map rooms stand the pair at the back like the other solid landmarks; the boss room keeps the far three pieces and drops the near one (its flat grates).
- **1d Flue** (`flueChimney`, `SOLID.flue`, `flueStack`): the chimney is the subject. A square sooted-firebrick foot with iron bands and a black clean-out stands at the back of the room, the round stack runs from its sloped cap up out of the picture, soot flakes fall in front of it onto a soot fan (the floor piece; no ring, no pit, no rising smoke). The boss room stands one at the back (`FLUE_CHIMNEY` in renderer.ts).
- **1b Smeltery** (`colossusLegs`, `smeltery()`): wide stance, long thighs leaning in to a rounded pelvis with the torso's broken stump (no flat plated girdle); the molten river splits and crosses the whole front of the piece.

Shots: `before-after.jpg` (top: rerun7 pictures; bottom: this build). Re-make: `npm run build && OUT=/tmp/pn/raw bash docs/art/place-names/run.sh`.

Draws at 390x844 with 4 heroes: Ashvents map 77 -> 80, boss 67 -> 69; Flue map 66 -> 69, boss 78 -> 80; Smeltery unchanged (65/72). All under the 96 bar.

Panel (rerun8, 6 testers, new shuffle 1219, report in project files playtesters/reports/2026-12-17-places-rerun8/): Ashvents 5/6 + 5/6, Flue 5/6 + 6/6, Smeltery 5/6 + 6/6, Kiln 6/6 + 6/6. Crucible trash fell to 1/6 (Kiln x5): untouched here, open as fix 1e.
