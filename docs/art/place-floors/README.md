# The other places' floors and walls on the sprite grid (11 Dec 2026)

Step 6 of the art direction "fired clay, one hand" (teams/visuals.md item 9; doc https://claude.ai/artifact/6kZ7w9bZuDHMPU7m651miZ),
following PR #1047 (the Kiln). Map rooms and corridors of the Foundry, Glarewell, Coldmarrow, Wrackline and Hammerdeep.

Before: these places drew their map floors as smooth 128 px linear-filtered tiles and their walls as flat colour.
Now (client/hd2d/kilnroom.ts `PLACE_LOOK`, halls3d.ts `place` option, one line in renderer.ts passing `place: rid`):

| Place | Floor (ramps a room colour picks from) | Walls | Caps / ledge walks |
| --- | --- | --- | --- |
| Foundry | dark wet slate (slate, iron) | slate ashlar weeping verdigris at the joints | riveted rusted iron plate |
| Glarewell | steel-grey flags (steel, ash) | pale dressed stone (ash) | aged brass blocks (gold ramp's darker steps) |
| Coldmarrow | frozen slate (frost, steel) | rime-pale frost stone | frost stone |
| Wrackline | sand-stone jetty flags (sand, slate) | sea-slate harbour stone, weed drips | sand coping |
| Hammerdeep | iron flags (iron, ash) | blued steel plate bleeding rust from the rivets | whetstone (ash) |

- Same pixel flagstone drawing as the Kiln (`pixelFloorCanvas`, now takes the place's ramps and a `shift` to sit a step
  darker), nearest filtering, 208 px per FLOOR_REPEAT on the heroes' 0.024 texel. Every pixel is a glaze ramp colour
  (tools/kit/glaze.py RAMPS, the places' style.ts ACCENTS as ramps).
- Walls and caps are world-mapped 64 px textures (`blockPattern`, `platePattern`, `ashlarPattern`, stains via `drips`);
  each room's theme wall colour only tints them a little (the Kiln's tint).
- Full gold caps shouted over the fight and sat near the Stand-here gold, so the Glarewell's brass uses the gold ramp's
  darker steps (`AGED_BRASS`).
- `kilnCopingCanvas` is now `blockPattern(sand, 32, 16, 17)`: same random sequence, so the Kiln is unchanged.
- Water floors (the Wrackline's quays) are untouched. Boss rooms (renderer.ts buildRoom) and each place's light are
  not changed: renderer.ts is also changed by PR #1035, so those wait.

Draws (textures only), map room 1, 430x932 solo unless noted:

| Place | main | this PR |
| --- | --- | --- |
| Foundry t5 | 72 | 71 |
| Glarewell t7 | 66 | 66 |
| Coldmarrow t10 | 72 | 72 |
| Coldmarrow t10, 4 heroes, 320x568 | 77 | 77 |
| Wrackline t13 | 60 | 60 |
| Hammerdeep t6 | 68 | 67 |

(The ±1 is the same frame's sim noise between runs.)

Re-make: `npm run build`, then `MAP=1 PLACE=<place> TIER=<tier> DSF=1 node docs/art/place-floors/shots.cjs dist out after`
(PARTY=1 VW=320 VH=568 for the 4-hero check), and a `before` from a build of the base commit.
