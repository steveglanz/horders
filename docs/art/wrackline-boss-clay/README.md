# The Wrackline boss room in the clay glaze (11 Dec 2026)

Art direction "fired clay, one hand" (https://claude.ai/artifact/6kZ7w9bZuDHMPU7m651miZ), rules 1, 2, 4 and 5; the
fifth place after the Kiln (#1106), the Foundry (#1111), the Glarewell (#1114) and the Coldmarrow (#1120). The
Wrackline's map rooms have the pixel look (`PLACE_LOOK.wrackline` in client/hd2d/kilnroom.ts: sea-slate harbour ashlar
weeping weed, sand coping), but Aunt Ebb's boss room kept a smooth dark brick wall, a smooth grey quay and smooth
timber, so the boss door changed art style. Now it matches the map. `WRACK_CLAY` in client/hd2d/renderer.ts (a
`PLACE_CLAY` entry), Wrackline only:

- Floor: unchanged. It is harbour water (the rafts and the Ebb), so no flag disc.
- Wall and wall piers: the map's sea-slate ashlar, tinted a little darker than the map (`#8a9692`) so the wreck stands
  out against the tall wall.
- Quay: face = the same ashlar a shade darker, walk and landing steps = the map's sand coping. Curb = sand coping.
- Wreck and mooring piles: the map's pixel timber (the jetty posts' planks, `pixelWoodCanvas`), tinted wet and darker.
- Light: the back light stays a cold sea-green pool, smaller (34 -> 24, reach 22 -> 16); the front light was warm orange
  (`#ffb070` x14) where nothing burns (only the dock lanterns may be amber), now a cool dim sea grey (`#a8bcbc` x8). The
  lantern light on sprites is unchanged.
- Kept: the water and its drift, the wet rim, the lanterns, the anchor foreground strip.

Draws (`hd2d.stats().calls`, budget 96): 430x932 solo near the back rim 54 -> 54, at the centre 54 -> 54; 320x568 with
4 heroes 60 -> 60. The map is untouched (map room 0 at 430x932: 47 before and after).

Shots (430x932 = iPhone 15 Pro Max, before left, after right): before-after-rim.jpg (hero by the quay),
before-after-centre.jpg, before-after-party-320.jpg; boss-vs-map.jpg puts the new boss room beside a Wrackline map room.
Re-make: `npm run build && node docs/art/wrackline-boss-clay/shots.cjs dist <outDir> <tag>` with env `SPOT=0,0`,
`PARTY=1 VW=320 VH=568 DSF=1` or `MAP=0`; `DUNGEON`/`BOSS`/`TIER` pick another place (default wrackline/hessa/13).
