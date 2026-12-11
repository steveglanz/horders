# The Glarewell boss room in the clay glaze (11 Dec 2026)

Art direction "fired clay, one hand" (https://claude.ai/artifact/6kZ7w9bZuDHMPU7m651miZ), rules 1, 2, 4 and 5; the
third place after the Kiln (#1106) and the Foundry (#1111). The Glarewell's map rooms have the pixel look
(`PLACE_LOOK.glarewell` in client/hd2d/kilnroom.ts: grey-violet steel flags, pale dressed stone, aged brass coping), but
the Glass Heir's boss room kept smooth violet tiles and a smooth slate viewing gallery, so the boss door changed art
style. Now it matches the map. `GLARE_CLAY` in client/hd2d/renderer.ts, Glarewell only:

- Floor: one flat disc with the map's steel flags (`pixelFloorCanvas` on the Glarewell ramps, the Lens gallery's stone
  colour, the room that guards the boss door), world mapped on the sprites' texel, nearest filtered. It replaces ~700
  tinted smooth tiles.
- Wall, the viewing gallery and the wall piers: the map's pale dressed stone (gallery face a shade darker). Curb: the
  map's aged brass coping, a thin gold band like the map's wall caps. A first try put brass on the gallery's whole walk
  too; under the lens it shouted gold over the fight, so the walk stays stone.
- Light: the great lens stays the room's warm lamp, a smaller pool (34 -> 24, reach 22 -> 16); the front light, where
  nothing burns, goes from strong violet (`#9a8cff` x14) to a cool dim grey-violet (`#aeaac8` x8).
- Kept: the great lens and its brass arms, the two telescopes, the starry void pit, the crystal shards, the wall lamps.
- Code: the Foundry's consts now sit in one `PLACE_CLAY` record (foundry, glarewell) with a shared `placeMat()`, so the
  next places only add a const and a record entry.

Draws (`hd2d.stats().calls`, budget 96): 430x932 solo near the back rim 55 -> 55, at the centre 54 -> 55 (the same +1
the Foundry showed); 320x568 with 4 heroes 61 -> 61. The map is untouched (map room 1 at 430x932: 67).

Shots (430x932 = iPhone 15 Pro Max, before left, after right): before-after-rim.jpg (hero by the gallery),
before-after-centre.jpg, before-after-party-320.jpg; boss-vs-map.jpg puts the new boss room beside a Glarewell map room.
Re-make: `npm run build && node docs/art/glarewell-boss-clay/shots.cjs dist <outDir> <tag>` with env `SPOT=0,0`,
`PARTY=1 VW=320 VH=568 DSF=1` or `MAP=0`; `DUNGEON`/`BOSS`/`TIER` pick another place (default glarewell/lensmother/7).
