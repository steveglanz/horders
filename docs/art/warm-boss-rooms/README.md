# The warm raid boss rooms look apart (batch 6 fixes 7m-7o, 16 Dec 2026)

From the place-naming third re-run (project files `horders/playtesters/reports/2026-12-16-places-rerun3/`): the Crucible, Smeltery and Flue boss rooms shared a brown floor, warm light shafts and orange "S" marks, so they were named as the Kiln or as each other.

`before-after.jpg`: top = the re-run's shots, bottom = this change. Columns: Crucible boss, Smeltery boss, Flue boss, Flue map room (390x844, seed 3, 4 heroes, made with `docs/art/place-names/shots.cjs`).

- **7m.** The orange curls were the boss room's soft additive "ember cracks" (renderer.ts `cracks`), added in the Flue, Ashvents, Crucible and Smeltery. Only the Ashvents keep them. New `PlaceLook.bossFloor` (kilnroom.ts): the Crucible's boss floor is dark rust brick with black slag puddles (`slagBrickCanvas`), the Smeltery's is cast-iron plates (`platePattern(castiron, rust)`). The Flue floor stays soot.
- **7n.** The Smeltery boss room has one standing foot at the back of the ring (`SMELT_FOOT`, size 5.6, was three at 3.0). The sand mould under it has three molten runners to its edge (map rooms too).
- **7o.** The Flue is lit cold: `ROOMS.flue` light is grey daylight, motes are grey ash (map rooms and boss room). The flue mouth's firebrick is grey ash (was clay orange) and its shaft is cool white with pale dust (`GLOW.dayShaft`, `Shaft.cool`).

Draws at 320x568 with 4 heroes: Crucible boss 69, Smeltery boss 71, Flue boss 78, Flue map room 66 (budget 96).

Next: re-run the panel with 6 testers (`docs/art/place-names/run.sh`, new shuffle). Pass line: 4 of 6.
