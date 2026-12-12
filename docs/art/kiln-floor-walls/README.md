# Kiln floors and walls on the sprite grid (11 Dec 2026)

Step 4 of the art direction "fired clay, one hand" (teams/visuals.md item 9; doc https://claude.ai/artifact/6kZ7w9bZuDHMPU7m651miZ):
"Kiln floor and walls on the sprite grid. Pixel stone in sand and ash, kiln brick in clay."

What changed (client/hd2d/kilnroom.ts, halls3d.ts, hallsthemes.ts; Kiln map rooms and corridors only):

- **Floors:** irregular dressed flagstones (rows of 20-32 px, stones 18-46 px wide) drawn only in the glaze palette's
  world ramp nearest each room's floor colour (`WORLD_RAMP` = tools/kit/glaze.py ash/sand/clay). 1 px dark mortar, lit
  top-left bevel, shadowed bottom-right edge, ordered-dither wear (no soft gradients), chipped corners, pits, hairline
  cracks and soot patches. Still 208 px per repeat on the heroes' 0.024 texel, so floor and figures share one grid.
- **Cracked rooms** (Slag channel, Cooling yard) cut their cracks as pixel walks in the texture; before they were soft
  anti-aliased canvas lines that broke the grid.
- **Walls:** fired brick drawn in the clay ramp (15x7 px bricks in running bond, burnt bricks, chips, glaze glints,
  mortar shadow). Each room's wall colour now only tints it a little, so every wall reads as Kiln brick.
- **Wall caps:** sand-stone coping blocks instead of grey-tinted brick.
- The beehive kilns share the new brick bond (`pixelBrickCanvas`, same signature).

Draws unchanged (textures only), measured with `docs/art/kiln-glaze/shots.cjs`:

| Shot | Before | After |
| --- | --- | --- |
| Map room 1, 8 foes, 430x932 | 70 | 70 |
| Map room 1, 4 heroes + 8 foes, 320x568 | 79 | 79 |
| Boss room, 4 heroes, 320x568 | 67 | 67 |

Not changed: the Kiln Mother's boss room floor and wall (drawn in renderer.ts, which PR #1035 also changes; a later PR
can move them onto `pixelFloorCanvas`/`kilnBrickCanvas`). No third-party art: every texture is drawn in code.

Re-make: `npm run build`, then `MAP=1 FOES=1 node docs/art/kiln-glaze/shots.cjs dist out after` (and a `before` from
a build of the base commit).
