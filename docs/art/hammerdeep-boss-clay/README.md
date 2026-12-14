# The Hammerdeep boss room in the clay glaze (11 Dec 2026)

Art direction "fired clay, one hand" (https://claude.ai/artifact/6kZ7w9bZuDHMPU7m651miZ), rules 1, 2, 4 and 5; the
sixth and last launch place after the Kiln (#1106), the Foundry (#1111), the Glarewell (#1114), the Coldmarrow (#1120)
and the Wrackline (#1124). The Hammerdeep's map rooms have the pixel look (`PLACE_LOOK.hammerdeep` in
client/hd2d/kilnroom.ts: iron flags, blued steel plate walls bleeding rust, whetstone coping), but the Iron Uncle's boss
room kept smooth tiles, a smooth brick wall, basalt plinths and shiny smooth anvils, so the boss door changed art
style. Now it matches the map. `HAMMER_CLAY` in client/hd2d/renderer.ts (a `PLACE_CLAY` entry), Hammerdeep only:

- Floor: one disc of the map's iron flags (Anvil hall colour `#686674`, the room that guards the boss door) instead of
  the smooth tiles.
- Wall and wall piers: the map's blued steel plate, tinted a little darker than the map (`#8c889c`) so the anvils
  stand out.
- Curb and anvil plinths: the map's whetstone coping (plinths were smooth basalt).
- Anvils and the giant hammer's head: matte dark iron (`#3c3a46`, metalness 0.8 -> 0.45). A first try put the wall's
  plate texture on them and they sank into the wall. The map's own Anvil hall anvils are plain iron too.
- Hammer haft: the map's pixel timber.
- The anvils were a mesh per part, each casting a shadow (15 meshes). Now one mesh per material (stone, iron, haft),
  baked into room space like the Foundry's boilers.
- Light: the back light stays a cold grey-violet pool, smaller (34 -> 24, reach 22 -> 16). The front light was warm
  orange (`#ff9a58` x14) where nothing burns, now a cool dim steel grey (`#aab0c4` x8).
- Kept: the slag pit and rim, the lamps, the slag patches.

Draws (`hd2d.stats().calls`, budget 96): 430x932 solo near the back rim 71 -> 58, at the centre 59 -> 56; 320x568 with
4 heroes 77 -> 64. The map is untouched (map room 0 at 430x932: 51 before and after).

Shots (430x932 = iPhone 15 Pro Max, before left, after right): before-after-rim.jpg (hero by the anvils),
before-after-centre.jpg, before-after-party-320.jpg; boss-vs-map.jpg puts the new boss room beside a Hammerdeep map room.
Re-make: `npm run build && node docs/art/hammerdeep-boss-clay/shots.cjs dist <outDir> <tag>` with env `SPOT=0,0`,
`PARTY=1 VW=320 VH=568 DSF=1` or `MAP=0`; `DUNGEON`/`BOSS`/`TIER` pick another place (default hammerdeep/ondrel/4).
