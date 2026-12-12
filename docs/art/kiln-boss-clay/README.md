# The Kiln boss room in the clay glaze (11 Dec 2026)

Art direction "fired clay, one hand" (https://claude.ai/artifact/6kZ7w9bZuDHMPU7m651miZ), rules 1, 2, 4 and 5. The Kiln's
map rooms got pixel flagstones, clay brick and the cool light in #1036 and #1047; the boss room (where the Kiln Mother
fights) kept the old smooth red tiles and a warm wash, so walking through the boss door changed art style. Now it
matches the map. `KILN_CLAY` in client/hd2d/renderer.ts, Kiln only:

- Floor: one flat disc with the map's pixel flagstones (`pixelFloorCanvas`, ash/sand stone, cracked), world mapped on
  the sprites' texel, nearest filtered. It replaces ~700 tinted smooth tiles (one draw fewer).
- Walls, the three beehive kilns, the brick piers and the terrace face: the map walls' pixel clay brick
  (`kilnBrickCanvas`). Curb, kiln plinths and stair treads: the map's sand coping (`kilnCopingCanvas`), not smooth basalt.
- The soft glowing ember seams on the floor are gone (no glow; the flagstones carry their own pixel cracks).
- Light: the back light is the great kiln's mouth, a warm pool (38 -> 22, reach 22 -> 14); the front light, where no
  fire stands, is cool and dim like the map's follow light (`#ff8a40` x14 -> `#a4a8c4` x8). Kiln mouths, braziers and
  lava keep their warm light.

Draws (`hd2d.stats().calls`): 430x932 solo 61 -> 60; 320x568 with 4 heroes 67 -> 66 (budget 96). The map is untouched
(map room 1, 4 heroes + 8 foes at 320x568: 79).

Shots: before-after-rim.jpg (hero by the great kiln), before-after-centre.jpg, before-after-party-320.jpg.
Re-make: `npm run build && node docs/art/kiln-boss-clay/shots.cjs dist <outDir> <tag>`.
