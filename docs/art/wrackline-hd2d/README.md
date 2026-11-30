# The Wrackline gets the Kiln's HD-2D light and depth (30 Nov 2026)

Follows docs/art/hd2d-direction.md, parts C and D, order item 6 ("then the other places, one PR each"), the same way
as the Foundry (`../foundry-hd2d/`, #1001), the Glarewell (`../glarewell-hd2d/`, #1002) and the Coldmarrow
(`../coldmarrow-hd2d/`, #1004). Built from its own look (docs/design/world.md: "The underground quay where stolen fire
was shipped in. Rafts, barges, black water."; style.ts ACCENTS.wrackline: sea slate and lantern amber). Room and
lighting art only; no foe or boss sprite changed, no sim change.

## What changed (client/hd2d/renderer.ts, halls3d.ts comment, tests/audio.test.ts pin)
- **Foreground strip** (`wracklineOccluder()`): the quay's near edge in silhouette. A course of dressed edge stones, a
  squat iron bollard with its mooring rope slung over, a rowboat hauled out keel-up, a crate on a barrel, a coil of rope
  and an anchor leaning on the edge (its arms drawn above the stones so it reads as an anchor, not a cross, once
  blurred). Only the tops catch the lanterns, a thin line of the place's amber darkened. Same mesh and parallax as
  the Kiln's (`OCC`), +1 draw, only with the tilt-shift on.
- **Lantern light on sprites** (`FIRE`, `WRACK_LANTERN` = ACCENTS.wrackline amber): the quay's wall flames are its dock
  lanterns (k 1.6), and a lantern hangs off the wreck's broken mast (one small glowing box, `WRACK_LANTERN_K` 7: it
  hangs about 9.4 back and 4 up, past `FIRE.range`). It lands as a warm amber line on sprites' tops and near sides
  (`lantern-light-hero.jpg`), never a wash. On the map it is each room's back light, as in the Kiln. No new light.
- **The quay** (`WRACK_QUAY`, shared `buildTerrace()`): a raised stone quay round the back of the boss room. The
  wrecked hull now lies hauled up on it, the six mooring posts are piles along its face in the water, and two flights
  of landing steps climb to it out of the harbour between the hull's bow and the first pile (0.52 rad out). All
  outside the floor (steps start at 7.65), so the sim stays flat. +2 meshes, no shadows.
- **Hull merged** (pays for the quay): keel, 7 ribs and mast were 9 meshes casting shadows (about 18 draws); now one
  mesh. The audio test pins the hull's position string (`wg.position.set(0, quH - 0.2, -9.6)`, x and z unchanged).
- **Back ledges on the map** (`ledge: true` for the Wrackline too): tall far walls in Wrackline Halls rooms become a
  low wall with a walk and one stair per room. 0 extra draws.

## Draw calls (`hd2d.stats().calls`, same scene, same sim moment; base = #1004's head)
| Shot | Before | After |
|---|---|---|
| Boss room north rim, solo 430x932 | 68 | 57 |
| Boss room north rim, 4 heroes 320x568 (cost bar 96) | 80 | 69 |
| Boss room east rim (200,-300), 4 heroes 320x568 | 82 | 69 |
| Boss room west rim (-200,-300), 4 heroes 320x568 | 77 | 67 |
| Map room 1, solo 430x932 | 64 | 66 |
| Map room 1, 4 heroes 320x568 | 73 | 74 |
| Rim sweep, solo 320x568 (`../rim-draws/sweep.cjs`, all rooms, walls, corridors, arena) | max 73 | max 71 |

## Shots (before | after)
- `boss-room-phone.jpg`: the boss room at iPhone 15 Pro Max size (430x932 at 2x, halved): the quay, steps, lantern.
- `map-room-phone.jpg`: a map room (back ledges with a stair on the right, the strip along the bottom).
- `foreground-strip.jpg`: the bottom of the boss room shot at full size (the anchor, under the HUD).
- `lantern-light-hero.jpg`: close-up (3x) of the Slagbinder at the north rim (amber on the helmet's top). The room's
  point lights flicker from a random seed, so small tone shifts between the halves are not the change.
- `party-boss-320x568.jpg`, `party-map-320x568.jpg`: 4 heroes at the cost-bar size.

Re-make: `npm run build && PLACE=wrackline BOSS=hessa node docs/art/foundry-hd2d/shots.cjs dist <out> after`
(env as in that script: `PARTY=1`, `VW`/`VH`, `MAP=<room>`, `SPOT=x,y`). Build "before" from a worktree at the base.

## Next
Hammerdeep (BOSS=ondrel), one PR. Same recipe: `occluderCanvas(id)` branch, fires with its own colour, terrace via
`buildTerrace` (merge the anvils' shadow meshes first), add the id to `fireOn`/`occ.visible`/`ledge`.
