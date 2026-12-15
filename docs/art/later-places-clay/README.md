# Clay rooms for the six later places (batch 5 step 4, 15 Dec 2026)

Art direction "fired clay, one hand" (https://claude.ai/artifact/6kZ7w9bZuDHMPU7m651miZ), rules 1, 2 and 5. Batch 4
opened the Ashvents, Pressworks, Crucible, Strongroom (`hoard`), Smeltery and Flue in hours 2-5, but their map rooms and
boss rooms still used the old smooth tiles and brick, while the six launch places have pixel flags, walls and coping on
the sprites' texel grid (visuals items 15-21). Now all twelve places do.

- **Map rooms** (client/hd2d/kilnroom.ts `PLACE_LOOK`): one entry per place, from the glaze palette's existing ramps (no
  new colours). Ashvents: ash flags, ash ashlar weeping sulphur (amber), sand coping. Pressworks: iron flags, sand ashlar
  weeping rust, riveted iron plate. Crucible: clay flags, burnt rust brick, ash coping. Strongroom: sand flags, fired clay
  ashlar, aged brass coping. Smeltery: cooled iron flags, iron ashlar bleeding rust, blued steel plate. Flue: sooted ash
  flags, ash firebrick, sand coping.
- **Boss rooms** (client/hd2d/renderer.ts `PLACE_CLAY`): the same path as the launch places. Floor = one disc of the
  map's flags, wall + wall piers = the map's wall texture, curb = its coping; the Flue's three chimneys and the
  Smeltery's furnace wear the wall texture too. Light: back light a smaller warm pool at the room's own fire (24, reach
  16, was 34/22), front light cool and dim (`#aab0c4` x8, was a warm orange x14). Kept: the vents, ladle and crucibles,
  gold mounds, press frames, ore carts, Regent's throne, lava pits.

Draws (`hd2d.stats().calls`, budget 96, 4 heroes, before -> after, identical at 390x844 and 320x568 except where shown):

| Place | Map room 1 (320 / 390) | Boss room |
|---|---|---|
| Ashvents | 74 / 76 -> 74 / 76 | 62 -> 62 |
| Pressworks | 69 / 71 -> 69 / 71 | 68 -> 68 |
| Crucible | 61 / 62 -> 61 / 62 | 75 -> 75 |
| Strongroom | 60 / 61 -> 60 / 61 | 65 -> 65 |
| Smeltery | 61 / 62 -> 61 / 62 | 69 -> 69 |
| Flue | 60 / 61 -> 60 / 61 | 79 -> 79 |

Shots (before on top, after below; places left to right: Ashvents, Pressworks, Crucible, Strongroom, Smeltery, Flue):
before-after-map-390x844.jpg, before-after-map-320x568.jpg, before-after-boss-390x844.jpg, before-after-boss-320x568.jpg;
zoom-ashvents-map.jpg and zoom-smeltery-boss.jpg (before left, after right, 4x).

Re-make: `npm run build && node docs/art/later-places-clay/shots.cjs dist <outDir> <tag>` with env
`DUNGEON=<place> BOSS=<boss id> TIER=<n> PARTY=1 VW=390 VH=844 DSF=1` and `MAP=1` for the map room (bosses: ashvents
ysmeret, pressworks oskel, crucible grandmotherSlag, hoard vorhulm, smeltery colossus, flue regent; tiers 10/12/15).

Not in this PR: the six places' own foes still wear re-glazed bodies of the foes they fight as (client/reglaze.ts);
their own clay shapes are the next step.
