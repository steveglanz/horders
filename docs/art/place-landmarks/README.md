# Landmarks in the later places' rooms (batch 6 fix step 7a, 15 Dec 2026)

The "name the place from one picture" panel (batch 6 step 7, playtesters/reports/2026-12-15-places/SUMMARY.md) mixed up
the Ashvents, the Crucible and the Smeltery: their map rooms were the same brick with one prop at the back wall. Each
room of these three places now has one landmark flat on the floor in its middle (client/hd2d/landmarks.ts), pixel art in
the place's own ramps, lit by the room:

- **Ashvents:** a pale ash crust dusted with sulphur round two vent mouths with sulphur crystal lips; the vents smoke
  (the map's steam batch). No glow, so the room's red vents stay the only danger.
- **Crucible:** Grandmother Slag's pour basin: copper rim, cooled slag, four slag trenches out of it, dim molten cracks
  (emissive pixels; a dashed seam read as a road, so they are jagged cracks).
- **Smeltery:** a sunk sand casting mould in an iron flask with a giant cast-iron hand in it (the Colossus was fired here).

A Ring room's middle is its island, so the landmark lies on the plinth's top; elsewhere it is sized to the floor round
the room's middle (`roomGap`). One instanced mesh for the whole map.

**Draws** (4 heroes, map room 1, t8/t10/t12; run.sh):

| Place | 390x844 before / after | 320x568 before / after |
|---|---|---|
| Ashvents | 74 / 75 | 71 / 72 |
| Crucible | 62 / 63 | 61 / 62 |
| Smeltery | 63 / 64 | 62 / 63 |

+1 draw, max 75, under the 96 bar.

Shots: `before-after.jpg` (Ashvents, Crucible, Smeltery: before, after each), `smeltery-rooms.jpg` (other room shapes:
round, hall, door alcove). Re-make with `npm run build && docs/art/place-landmarks/run.sh dist /tmp/lm after`.

**Not done here (next):** the Flue (soot fall + light shaft), the Strongroom (coal piles + coffers) and the Hammerdeep
(anvils, chains): add a painter to `LANDMARK` in landmarks.ts. Then 7b (boss rooms) and 7c (Kiln cracks), then re-run
the panel with a new shuffle and "places may repeat".
