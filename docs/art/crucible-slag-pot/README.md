# The Crucible's map pot: black iron and grey slag (batch 9 fix 1e, 17 Dec 2026)

Rerun8 (project files playtesters/reports/2026-12-17-places-rerun8/) scored the Crucible trash room 1 of 6: five testers called its brimming pot "a giant glowing orange pot on orange brick", the Kiln. Under the map rooms' warm hero lamp the boss pot's molten top and pale rim lit up orange.

Change (client/hd2d/landmarks.ts `crucibleMapSolid`, `SOLID.crucible`): map rooms now stand a squatter black iron pot (iron ramp low steps, three feet, heavy lip), its top crusted over with grey slag (`SLAG_GREY`, clinker lumps, one small banked molten heart), grey slag run over the front lip and down the belly, and a wide grey slag fan on the floor in front of it (about 2.4 of the pot's side across, as wide as the Smeltery's river) with a thin molten seam. No fume over it (`ventH` 0). The boss room's great pot (`crucibleBossSolid`, fix 1a, 6/6) is unchanged. Same one instanced draw: Crucible trash 66 draws with 4 heroes at 390x844, before and after.

`before-after.jpg`: before (main 8a61d5c), after (room 1), after (room 3). Re-make: `npm run build`, then `DUNGEON=crucible BOSS=grandmotherSlag TIER=10 PARTY=1 MAP=1 FOCUS=1 NOHUD=1 VW=390 VH=844 DSF=1 NAME=crucible-trash node docs/art/place-names/shots.cjs dist <out> x` (MAP=3 for the other room).

Panel (6 Sonnet testers, 8 pictures, shuffle 1220; report project files playtesters/reports/2026-12-17-crucible-1e/): Crucible trash 11 of 12 (two rooms; was 1/6), Crucible boss 5/6, Kiln trash 12/12 (two rooms), Kiln boss 6/6, Smeltery trash 5/6. The Ashvents trash picture (a distractor, untouched, the same file that scored 5/6 in rerun8) got 0/6 here (Glarewell x3, Drowned Foundry x3: "pale green stone"): watch it in the next full re-run.
