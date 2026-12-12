# The Coldmarrow boss room in the clay glaze (11 Dec 2026)

Art direction "fired clay, one hand" (https://claude.ai/artifact/6kZ7w9bZuDHMPU7m651miZ), rules 1, 2, 4 and 5; the
fourth place after the Kiln (#1106), the Foundry (#1111) and the Glarewell (#1114). The Coldmarrow's map rooms have the
pixel look (`PLACE_LOOK.coldmarrow` in client/hd2d/kilnroom.ts: frozen slate flags, rime-pale frost stone walls and
caps), but the Banked Queen's boss room kept smooth blue tiles, a smooth frost shelf and smooth arches, so the boss door
changed art style. Now it matches the map. `COLD_CLAY` in client/hd2d/renderer.ts (a `PLACE_CLAY` entry), Coldmarrow only:

- Floor: one flat disc with the map's frozen slate flags (the Dead hearth hall's stone colour, the room that guards the
  boss door), world mapped on the sprites' texel, nearest filtered. It replaces ~700 tinted smooth tiles.
- Wall and wall piers: the map's frost stone ashlar, tinted darker (`#8a96aa`) so the arches stand out against it. A
  first try at the map's pale tint lost the arches into the wall.
- Arches: the same frost ashlar, pale (`#eef4fc`); icicles and ice caps kept.
- Frost shelf: face = frost ashlar a shade darker, walk and stairs = the map's frost coping. Curb = frost coping.
- Light: the back light stays a cold pool, smaller (34 -> 24, reach 22 -> 16); the front light was warm orange
  (`#ffb070` x14) where nothing burns, which broke the place's own rule (no warm colour, the Hearthcoals bring it); now a
  cool dim frost grey (`#a8b4c8` x8). The Hearthcoal light on sprites is unchanged.
- Kept: the frozen pit, the ice crystals, the wall lamps, the foreground strip.

Draws (`hd2d.stats().calls`, budget 96): 430x932 solo near the back rim 56 -> 56, at the centre 56 -> 56; 320x568 with
4 heroes 62 -> 62. The map is untouched (map room 0 at 430x932: 54).

Shots (430x932 = iPhone 15 Pro Max, before left, after right): before-after-rim.jpg (hero by the shelf),
before-after-centre.jpg, before-after-party-320.jpg; boss-vs-map.jpg puts the new boss room beside a Coldmarrow map room.
Re-make: `npm run build && node docs/art/coldmarrow-boss-clay/shots.cjs dist <outDir> <tag>` with env `SPOT=0,0`,
`PARTY=1 VW=320 VH=568 DSF=1` or `MAP=0`; `DUNGEON`/`BOSS`/`TIER` pick another place (default coldmarrow/nhevra/10).
