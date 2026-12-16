# Warm places look distinct (batch 6 fix steps 7d-7h, 15-16 Dec 2026)

The place-naming re-run (project files `horders/playtesters/reports/2026-12-15-places-rerun/SUMMARY.md`) found the five
warm places (Kiln, Ashvents, Crucible, Smeltery, Flue) still read as one place, and the Foundry boss room read dry.

- **7d own floor per warm place** (`kilnroom.ts`): Kiln floors in the clay ramp only (`KILN_FLOOR`, map and boss room;
  the ash ramp made them grey), Ashvents `PLACE_RAMP.sulphur`, Crucible `PLACE_RAMP.slag` (black-red), Smeltery
  `steel` only (bluer than the Pressworks' iron), Flue `PLACE_RAMP.soot` floors and sooted firebrick walls.
- **7e Smeltery** (`landmarks.ts smeltery()`): a cast-iron leg and foot (banded thigh and shin, knee plate, three toes,
  broken hollow top) in a round sand mould, molten iron in the pour runner. No flat plate, no hand.
- **7f Flue** (`landmarks.ts flue()` + `halls3d.ts`): a round firebrick flue mouth in an iron band, soot heaped inside
  under a pool of daylight; the map stands a light shaft (Kiln shaft sprite, gain 1.1) with drifting specks on each one.
- **7g Ashvents** (`ashvents()`): two open fire grates in sulphur ash, flame jets (Kiln flame glow sprites) and yellow
  fume over them; the fumarole prop is an iron fire box, not a stone cone. **Crucible** (`crucible()`): one big riveted
  iron cauldron of molten fire with crust rafts (cross trench gone); the clinker prop is tipped slabs, not a round heap.
  Domes and pots are now the Kiln's alone in these places.
- **7h Foundry boss room** (`renderer.ts standingWaterCanvas()`): a shallow sheet of standing water over the flags, its
  ripples drifting with the Wrackline's, drawn first of the see-through things; the room's mist is paler, thicker steam.

Shots: `before-after-trash.jpg`, `before-after-boss.jpg` (390x844, 3D, HUD hidden, seed 3; the place-names framing).
Draws, 4 heroes at 320x568 (`draws.sh`), before -> after: Kiln 76/76 -> 76/76 (map/boss), Ashvents 72/64 -> 74/64,
Crucible 62/68 -> 63/68, Smeltery 63/70 -> 63/70, Flue 63/76 -> 66/76, Foundry 74/76 -> 75/77. Max 77 of 96.

Re-make: `npm run build && bash docs/art/warm-places/run.sh dist /tmp/warm/after` (and a build of the base for before).
Judge with the place-names panel (docs/art/place-names/run.sh, new shuffle, "places may repeat").
