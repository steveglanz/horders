# The Coldmarrow gets HD-2D light and depth (30 Nov 2026)

Follows docs/art/hd2d-direction.md, parts C and D, order item 6 ("then the other places, one PR each"), after the
Foundry (#1001) and the Glarewell (#1002). Its look comes from docs/design/world.md: "Where even the Court's fire died.
Frost on clay. Your coal is the only light." Room and lighting art only; no foe or boss sprite changed.

## What changed (client/hd2d/renderer.ts, halls3d.ts)
- **Foreground strip** (`coldmarrowOccluder()`): the near side in silhouette, a drift of rime over the slate, the stump
  of a fallen arch with icicles hanging from its broken lintel, a cold brazier tipped on its side with its dead coals
  spilled, a cracked clay jar frozen to the floor and a spur of ice. Its tops catch only a thin line of dim frost
  (no warm colour anywhere: the coal is the only light). Same mesh and parallax as the Kiln's (`OCC`), +1 draw, only
  with the tilt-shift on.
- **Coal light on sprites** (`COAL_LIGHT`, the shared `FIRE` shader): no brazier or lamp lights the sprites here. Each
  living hero's Hearthcoal does, held a little ahead of them and as warm as it still is (`Player.coal`), on the map and
  in the boss room alike. Its falloff is the coal's own reach (3 units, about COLD.maxR), not FIRE.range, so a foe
  inside your coal's light catches its ember on the side facing you and a foe out in the cold stays dark. Before the
  first fight the coals aren't lit (`coal` undefined, as in 2D), so there is no light. No draw, no new light.
  Strength: 1.6 and 3.5 hardly showed on the Banked Queen beside the hero; 8 lights her near side and she stays
  cold-coloured; 30 washed her orange (`coal-light-queen.jpg`: before above, after below).
- **Frost shelf** (`COLD_SHELF`, shared `buildTerrace()`): the boss room's three ice arches stand on a raised walk of
  rimed slate round the back, with two stairs climbing to it out of the frozen pit either side of the great arch
  (0.42 rad out, between it and the side arches). All of it lies outside the floor (stairs start at 7.65), so the sim
  stays flat. Ice chunks beside the shelf stand on it, not buried in it. +2 meshes, no shadows.
- **Arches merged per material** (draw fix): each arch was 4 meshes casting shadows (12 meshes, about 24 draws). Now all
  the arch stone is one mesh and all the ice caps one (icicles were already one).
- **Back ledges on the map** (`LEDGE`, `ledge: true` for the Coldmarrow too). 0 extra draws.
- **Sleeping foes' blob shadows and red rings instanced** (draw fix, every place): a Halls map's sleeping foes each had
  their own blob and ring mesh. A Coldmarrow map room with 13 sleepers in view (map room 1, seed 3) drew 26 for them
  and stood at **101 of 96 solo / 98 with 4 heroes on main**. Now they are two instanced meshes for the whole map, like
  the awake foes' (`feetOf`). Same geometry, material, size and height.

## Draw calls (`hd2d.stats().calls`, same scene, same sim moment)
| Shot | Before (main) | After |
|---|---|---|
| Coldmarrow boss room north rim, solo 430x932 | 65 | 58 |
| Boss room north rim, 4 heroes 320x568 (cost bar 96) | 77 | 70 |
| Boss room east rim (200,-300), 4 heroes 320x568 | 80 | 71 |
| Boss room west rim (-200,-300), 4 heroes 320x568 | 79 | 69 |
| Boss fight, Queen beside 4 heroes, 320x568 | not taken | 77 |
| Coldmarrow map room 1, solo 430x932 | **101** | 78 |
| Coldmarrow map room 1, 4 heroes 320x568 | **98** | 85 |
| Kiln map room 1, solo 430x932 (sleeper fix) | 88 | 74 |
| Wrackline map room 1, 4 heroes 320x568 (sleeper fix) | 80 | 72 |
| Kiln boss room, 4 heroes 320x568 (unchanged check) | 86 | 86 |
| Glarewell boss room, 4 heroes 320x568 (unchanged check, #1002 said 69) | 69 | 69 |

## Shots (before | after, or before above after)
- `boss-room-phone.jpg`, `map-room-phone.jpg`: iPhone 15 Pro Max size (430x932 at 2x, halved).
- `party-boss-320x568.jpg`, `party-map-320x568.jpg`: 4 heroes at the cost-bar size.
- `coal-light-queen.jpg`: 2x crop, the Slagbinder's coal lighting the Banked Queen's near side.
- `foreground-strip.jpg`: the bottom of the boss-room shot, where the strip runs under the HUD buttons.

Re-make: `npm run build && PLACE=coldmarrow BOSS=nhevra node docs/art/foundry-hd2d/shots.cjs dist <out> after` (env as
in foundry-hd2d: `VW`/`VH`, `DSF`, `PARTY=1`, `MAP=<room>`, `SPOT=x,y`), and `coalshot.cjs` (same args) for the coal.

## Next
Wrackline (`BOSS=hessa`) and Hammerdeep (`ondrel`), one PR each. Map rooms with many sleepers are no longer the risk.
