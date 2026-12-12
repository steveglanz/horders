# The Foundry boss room in the clay glaze (11 Dec 2026)

Art direction "fired clay, one hand" (https://claude.ai/artifact/6kZ7w9bZuDHMPU7m651miZ), rules 1, 2, 4 and 5; the
second place after the Kiln (#1106). The Foundry's map rooms have the pixel look (`PLACE_LOOK.foundry` in
client/hd2d/kilnroom.ts: wet slate flags, slate ashlar weeping verdigris, rusted iron plate), but the boss room where the
Dowager Bellows fights kept smooth teal tiles and a smooth slate gantry, so the boss door changed art style. Now it
matches the map. `FOUNDRY_CLAY` in client/hd2d/renderer.ts, Foundry only:

- Floor: one flat disc with the map's slate flags (`pixelFloorCanvas` on the Foundry ramps, the Cistern's stone colour),
  world mapped on the sprites' texel, nearest filtered. It replaces ~700 tinted smooth tiles.
- Wall, the gantry's face and the wall piers: the map's slate ashlar. Curb, gantry walk and stairs: the map's rusted
  iron plate.
- Light: the teal gauges at the back stay the room's lamp, a smaller pool (34 -> 24, reach 22 -> 16); the front light,
  where nothing burns, goes from warm orange (`#ffa868` x14) to a cool dim slate light (`#a8bcc4` x8).
- Kept: the three brass boilers and their teal gauges, the water pit and the wet rim, the wall lamps.

Draws (`hd2d.stats().calls`, budget 96): 430x932 solo near the back rim 61 -> 61, at the centre 61 -> 62 (checked
twice); 320x568 with 4 heroes 67 -> 67. The map is untouched (map room 1, 4 heroes + 8 foes at 320x568: 89).

Shots (430x932 = iPhone 15 Pro Max, before left, after right): before-after-rim.jpg (hero by the gantry),
before-after-centre.jpg, before-after-party-320.jpg; boss-vs-map.jpg puts the new boss room beside a Foundry map room.
Re-make: `npm run build && node docs/art/foundry-boss-clay/shots.cjs dist <outDir> <tag>` with env `SPOT=0,0`,
`PARTY=1 VW=320 VH=568 DSF=1` or `MAP=1`; `DUNGEON`/`BOSS`/`TIER` pick another place (default foundry/maelra/5).
