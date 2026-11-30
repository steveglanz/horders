# The Glarewell gets the Kiln's HD-2D light and depth (30 Nov 2026)

Follows docs/art/hd2d-direction.md, parts C and D, order item 6 ("then the other places, one PR each"), the same way
as the Foundry (`../foundry-hd2d/`, PR #1001). The Kiln's foreground strip, fire light on sprites, terrace and back
ledges were gated to the Kiln (and the Foundry since #1001); this brings them to the Glarewell from its own look
(docs/design/world.md: "The lens-tower where the Court watches the cold world above. White glare, black shadow,
pillars."). Room and lighting art only; no foe or boss sprite changed.

## What changed (client/hd2d/renderer.ts, halls3d.ts comment)
- **Foreground strip** (`glarewellOccluder()`): the observatory's near side in silhouette. A bank of fallen masonry
  with squared blocks, two broken fluted pillar stumps (the pillars you hide behind), a toppled telescope on its splayed
  tripod, a lens frame standing on edge and a cluster of crystal shards. Only the tops catch the glare, a thin line of
  the place's brass darkened (style.ts ACCENTS.glarewell), never glow. Same mesh and parallax as the Kiln's (`OCC`),
  +1 draw, only with the tilt-shift on. Thick shapes only (the Foundry's thin pipe blurred away on its first try).
- **Glare on sprites** (`FIRE`, `GLARE_LENS`, `GLARE_LAMP`): the Glarewell has no fire. Its light is the great lens
  (pale gold, the room's lamp colour `#ffe2a8`) and its pale wall lamps (cold white `#b8c4f0`, flameCanvas 'pale').
  The lens hangs high and about 9 units back, well past `FIRE.range`, so it lights at 4.5x; from up there its light
  lands mostly on sprites' tops (the shader's top term). It is subtle in shots (`glare-light-hero.jpg`); the wall lamps
  add side light near the rim. On the map it is each room's back light, as in the Kiln. No draw, no new light.
- **Viewing gallery** (`GLARE_GALLERY`, shared `buildTerrace()`): the lens's arms and the two telescopes stand on a
  raised walk of pale violet slate round the back of the boss room, with two stairs climbing to it out of the starry
  void either side of the lens. All outside the floor (stairs start at 7.65, the floor's edge is 7.45), so the sim
  stays flat. +2 meshes, no shadows.
- **Brass merged** (draw fix that pays for the gallery): the lens ring and arms were 3 meshes, the telescopes 4 meshes
  casting shadows (11 draws in all). Now one mesh for the lens frame (no shadow, as before) and one for both telescopes
  (with shadows): 3 draws. The lens disc stays its own mesh (it glows).
- **Back ledges on the map** (`ledge: true` for the Glarewell too): each tall far wall in a Glarewell Halls room
  becomes a low wall with a walk on top and one stair per room. 0 extra draws.

## Draw calls (`hd2d.stats().calls`, same scene, same sim moment)
| Shot | Before | After |
|---|---|---|
| Boss room north rim, solo 430x932 | 58 | 57 |
| Boss room north rim, 4 heroes 320x568 (cost bar 96) | 70 | 69 |
| Boss room east rim (200,-300), 4 heroes 320x568 | 72 | 69 |
| Boss room west rim (-200,-300), 4 heroes 320x568 | 69 | 67 |
| Map room 1, solo 430x932 | 80 | 81 |
| Map room 1, 4 heroes 320x568 | 77 | 78 |
| Rim sweep, solo 320x568 (`../rim-draws/sweep.cjs`, all rooms, walls, corridors, arena) | max 68 | max 69 |
| Kiln boss room / Foundry east rim, 4 heroes (unchanged check) | 86 / 76 | 86 / 76 |

The Glarewell's busiest known fight (the lampsInk pack, 83 with 4 heroes, #988) gains only the strip's 1 draw.

## Shots (before | after)
- `boss-room-phone.jpg`: the boss room at iPhone 15 Pro Max size (430x932 at 2x, halved): the gallery and stairs.
- `map-room-phone.jpg`: a map room (back ledge with its stair on the right, the strip along the bottom).
- `foreground-strip.jpg`: the bottom of the boss room shot at full size (pillar stumps and blocks, under the HUD).
- `glare-light-hero.jpg`: close-up (3x) of the Slagbinder at the north rim. The room's point lights flicker from a
  random seed, so small tone shifts between the two halves are not the change.
- `party-boss-320x568.jpg`, `party-boss-east-320x568.jpg`: 4 heroes at the cost-bar size.

Re-make: `npm run build && PLACE=glarewell BOSS=lensmother node docs/art/foundry-hd2d/shots.cjs dist <out> after`
(env as in that script: `PARTY=1`, `VW`/`VH`, `MAP=<room>`, `SPOT=x,y`). Build "before" from a worktree at the base.

## Next
Coldmarrow, Wrackline, Hammerdeep, one PR each. `occluderCanvas(id)` branch, fires with their own colour, terrace via
`buildTerrace`, add the id to `fireOn`/`occ.visible`/`ledge`. Merge multi-part back props first; the audio test pins
some prop positions (tests/audio.test.ts "edge sounds"), so update it when a prop is raised.
