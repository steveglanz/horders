# The Smeltery reads as the Smeltery (batch 9 step 1, 16 Dec 2026)

Rerun6 left the Smeltery on Checkpoint 5's line: its single cast-iron boot read as "a big dark furnace" (the Kiln) or a press. Now (client/hd2d/landmarks.ts):

- **`colossusLegs()`** (`SOLID.smeltery`, map rooms, and `SOLID.smelteryBoss`, boss room): the Colossus's two cast-iron legs and the plated girdle of his lower body, broken off at the waist, standing astride the river. Boots toe-forward, rust bands at ankle and knee, greaves, knee cops, thighs splayed a little. The boss copy runs the river back to the tapped furnace in the back wall and away east along the ring.
- **`smeltery()`** floor piece: a river of molten iron in a black crusted bed, in from the back, between the boots, bending away right; a spur feeding four cast-iron ingot moulds (two full and glowing, two cooled dark). Molten iron uses amber step 2.4 + glow `#d86008`: brighter steps wash to salmon pink under the lamps.
- **Crucible map rooms** now stand the boss room's brimming pot (`crucibleBossSolid(false)`: short channel, glow x0.1, molten top on a lower step, because the map rooms' lights blow a bright top out in bloom). The old crusted `crucibleSolid` is gone.

Draws, 4 heroes at 320x568: Smeltery boss 71 (was 71), map 65 (64); Crucible boss 69 (69), map 65 (65).

`before-after.jpg`: main vs this branch, Smeltery trash, Smeltery boss, Crucible trash (390x844, docs/art/place-names shots). Re-make: `npm run build && OUT=/tmp/pn/raw bash docs/art/place-names/run.sh`.

Panel: project files `horders/playtesters/reports/2026-12-16-places-rerun7/SUMMARY.md`.
