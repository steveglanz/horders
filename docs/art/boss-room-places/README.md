# Group and raid boss rooms show their place (batch 6 fix step 7b, 15 Dec 2026)

The AI panel (playtesters/reports/2026-12-15-places) could not tell the group and raid boss rooms apart: every one had
the same brass inlay (two rings + eight spokes) and the same lava pit + glowing orange rim, and each room's own prop sat
at the north wall, off screen in a phone's fight view.

Now (`PLACE_PIT` in client/hd2d/renderer.ts, `buildRoom`), for the Hammerdeep, Ashvents, Pressworks, Crucible,
Strongroom (`hoard`), Smeltery and Flue:

- **Landmark in the fight view:** the place's map-room landmark (client/hd2d/landmarks.ts, from fix 7a) lies on the floor
  four times, north/south/east/west at radius 4.1, 3 units across, one instanced mesh. The Pressworks gets its own
  boss-room-only painter (`BOSS_LANDMARK.pressworks`: bolted press bed, rusted die, clay blank with the Court's seal).
- **Own pit and rim:** Hammerdeep cold forge well (blue-white sparks) + iron rim; Ashvents keeps the lava with a pale ash
  crust rim; Pressworks oil sump with brass sheen + olive iron rim; Crucible keeps the bright pour with a verdigris
  copper rim; Strongroom banked coal bed (red embers) + coal rim; Smeltery white-hot iron + blued steel rim; Flue soot
  fall + soot rim.
- **Own ring:** the spokes and inner ring go; the outer ring stays in the place's metal (none in the Ashvents, as before).
  The Strongroom ring is dark iron, never gold (gold is the soak colour).

Draws (4 heroes, boss in the middle, `hd2d.stats().calls`):

| place | 390x844 before -> after | 320x568 before -> after |
|---|---|---|
| Hammerdeep | 68 -> 67 | 67 -> 66 |
| Ashvents | 64 -> 65 | 63 -> 64 |
| Pressworks | 71 -> 70 | 70 -> 69 |
| Crucible | 72 -> 71 | 69 -> 68 |
| Strongroom | 66 -> 65 | 65 -> 64 |
| Smeltery | 72 -> 71 | 71 -> 70 |
| Flue | 80 -> 79 | 77 -> 76 |

`before-after.jpg`: top row before, bottom after, order Hammerdeep, Ashvents, Pressworks, Crucible, Strongroom, Smeltery,
Flue. Re-make with `npm run build && bash docs/art/boss-room-places/run.sh dist <out> <tag>` (uses
docs/art/place-names/shots.cjs). The "before" build was main b74753a + PR #1252.

Not changed: the solo places' boss rooms (Kiln, Foundry, Glarewell, Coldmarrow, Wrackline) and the 2D fallback.
Done-when (roadmap 7b) still needs the panel re-run: each of these seven boss shots named 3 of 4.
