# The Drowned Foundry gets the Kiln's HD-2D light and depth (30 Nov 2026)

Follows docs/art/hd2d-direction.md, parts C and D, order item 6 ("then the other places, one PR each"). The Kiln got a
foreground strip and fire light on sprites (#978) and steps and ledges (#983). Checked in the code on main 6bec370: all
four were gated to the Kiln (`rid === 'kiln'`, `ledge: rid === 'kiln'`, `id === 'kiln' ? KILN_TERRACE`), so none of
them reached the Foundry, Glarewell, Coldmarrow, Wrackline or Hammerdeep. This PR brings them to the Foundry with its
own light sources. Room and lighting art only; no foe or boss sprite changed.

## What changed (client/hd2d/renderer.ts, halls3d.ts)
- **Foreground strip** (`foundryOccluder()`): the Foundry's own near side in silhouette, a silted slate bank with a
  fallen pipe run (flanged joints, one end snapped into the silt), a stopcock with its valve wheel, the stub of a sunken
  boiler and a pipe riser. Edges catch a thin line of dark verdigris (style.ts ACCENTS.foundry), never glow. Same mesh
  and parallax as the Kiln's (`OCC`), +1 draw, only with the tilt-shift on. Shapes are kept thick: a thin pipe blurred
  away under the tilt-shift on the first try.
- **Lamp light on sprites** (`FIRE`, `FOUNDRY_LAMP`): the Foundry has no braziers and no fire. Its lights are the
  boilers' sea-glass gauges and its teal wall lamps, so those now light the hero's and foes' edges, in teal (`#4fe3c1`,
  the lamps' own flame colour) at 1.8x the Kiln's strength, since teal on teal-lit slate read too faintly at 1x. Each
  fire now carries its own colour (`userData.fireCol`), so the Kiln stays orange. On the map it is each room's back
  light, as in the Kiln. No draw, no new light.
- **Boiler gantry** (`FOUNDRY_GANTRY`, `buildTerrace()`): the boss room's three boilers stand on a raised wet-slate walk
  round the back, with two stairs climbing to it out of the dark water either side of the great boiler. The tanks run
  down past the lip into the water like piers. It is the Kiln terrace's shape, now one shared function. All of it lies
  outside the floor (stairs start at 7.65, the floor's edge is 7.45), so the sim stays flat. +2 meshes, no shadows.
- **Back ledges on the map** (`LEDGE`, `ledge: true` for the Foundry too): each tall far wall in a Foundry Halls room
  becomes a low wall with a walk on top and one stair per room. 0 extra draws (instances in the existing batches).
- **Boilers merged per material** (draw fix): the gantry took the boss room's east rim with 4 heroes from 94 to 99 of
  96. Each boiler was 7 meshes casting shadows (about 15 draws a boiler). Now all three boilers and both pipe runs are
  one bronze, one verdigris and one iron mesh; only the glowing gauges stay a mesh each. Found on the way: the lower
  bronze pipe run was never added to the room (its `room.add` sat inside a comment); it rides in the bronze mesh now.

## Draw calls (`hd2d.stats().calls`, same scene, same sim moment)
| Shot | Before | After |
|---|---|---|
| Boss room north rim, solo 430x932 | 79 | 63 |
| Boss room east rim (200,-300), solo 430x932 | 83 | 64 |
| Boss room north rim, 4 heroes 320x568 (cost bar 96) | 91 | 75 |
| Boss room east rim, 4 heroes 320x568 | 94 | 76 |
| Boss room west rim (-200,-300), 4 heroes 320x568 | not taken | 75 |
| Map room 1, solo 430x932 | 76 | 77 |
| Map room 1, 4 heroes 320x568 | 82 | 83 |
| Kiln boss room, 4 heroes 320x568 (check the Kiln is unchanged) | 86 | 86 |

The Foundry's busiest known fight, the Ballast pack with 4 heroes on the map (89 after #990), gains only the strip's 1 draw.

## Shots (before | after)
- `boss-room-phone.jpg`, `boss-east-rim-phone.jpg`: the boss room at iPhone 15 Pro Max size (430x932 at 2x, halved).
- `map-room-phone.jpg`: a map room (back ledge and stair on the left, the foreground strip along the bottom).
- `lamp-light-hero.jpg`: close-up (3x) of the Slagbinder by the great boiler; the teal lamp light on helmet and cannon tops.
- `party-boss-320x568.jpg`, `party-boss-east-320x568.jpg`: 4 heroes at the cost-bar size.

Re-make: `npm run build && node docs/art/foundry-hd2d/shots.cjs dist <out> after` (build "before" from a worktree at
the base). Env: `VW`/`VH`, `DSF`, `PARTY=1` for 4 heroes, `MAP=<room>` for a map room, `SPOT=x,y`, `PLACE`/`BOSS` for
another place (default foundry/maelra). About 40 s a run.

## Next
Glarewell, Coldmarrow, Wrackline, Hammerdeep, one PR each, each with its own light sources and its own near side.
Before adding a terrace to a boss room, count the back props' meshes: multi-part props casting shadows are where the
draws go (see the boiler fix above).
