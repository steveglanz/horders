# The Crucible boss room's great pot (batch 8 fix 1a, 16 Dec 2026)

Place-naming rerun5 put the Crucible boss room at 2 of 6 (4 testers said the Kiln: "big cooking pots with spoons on red brick"). The "pots with spoons" were the 7j `SOLID.crucible` pots on three ring pieces: their crust's long glowing cracks read as spoons.

Now (client/hd2d/landmarks.ts `crucibleBossSolid`, renderer.ts `CRUCIBLE_POT`):
- one great pot (size 4.6, z -4.0) at the back of the ring, wider and deeper, brim-full of bright molten slag (amber ramp top steps, a few round dark clots, no lines);
- the slag spills over the lip at the front right, runs down the belly and out along a channel that bends east along the back, clear of the fight;
- the three small ring pots and the two small crucibles outside the floor are gone; the giant ladle at the back wall and 7n's slag-stained boss floor stay;
- the edge "slag pot" sound now comes from the great pot (client/audio/cues.ts EDGE_SPOTS).

Map rooms keep their 7j pot (they passed). Draws, 4 heroes: 72 at 390x844, 69 at 320x568 (unchanged).

`before-after.jpg`: rerun5 picture vs now (390x844, same shot). Re-make: `npm run build && OUT=/tmp/pn/raw bash docs/art/place-names/run.sh` (crucible-boss.png).

Re-run (boss rooms only, 6 testers, shuffle 1217): Crucible boss 6 of 6, Kiln boss 5 of 6, every boss room 4 of 6 or better. Report: project files `horders/playtesters/reports/2026-12-16-places-rerun6/`.
