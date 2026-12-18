# Plain props get their place's texture (batch 14 fix 6b, 18 Dec 2026)

Batch 14 step 6 (docs/art/place-polish) found plain, untextured props in five places. One place per PR.

## Glarewell (this PR)

- **Pillars** were plain dark basalt cylinders (`basalt`, smooth, near black), read as black posts. Now a dressed column in
  the Glarewell's own pale ashlar (`PLACE_LOOK.glarewell.wall`, world-mapped pixel texture, tinted `GLARE_CLAY.face`):
  a darker plinth, the shaft, an aged-brass band and a stone cap. `pillarLook` in client/hd2d/renderer.ts: one merged
  geometry with vertex tints, one material, so still one draw and one shadow draw for all pillars. Any place with a
  `PLACE_LOOK` gets the same column in its wall stone (today only the Glarewell rolls pillars).
- **Shadow wedges** were a flat navy fill at 0.7 over the floor. In 3D they are now a shadow in the darkest lens violet
  (`#1a1430`) at 0.5-0.56, so the floor's flags show through; the bright edge line that says where the safe ground ends
  is unchanged. The 2D look is unchanged (client/GameScene.ts, `this.bridge` only).

Shots (before left, after right, 390x844, 3D, HUD hidden): `glarewell-trash.jpg`, `glarewell-named.jpg`,
`glarewell-boss.jpg`. Re-make with the step 6 script:

    npm run build
    for k in trash named boss; do case $k in trash) X="MAP=1";; named) X="ROLE=named";; boss) X="";; esac
      env $X DUNGEON=glarewell BOSS=lensmother TIER=7 FOCUS=1 NOHUD=1 VW=390 VH=844 DSF=1 NAME=glarewell-$k \
        node docs/art/place-polish/shots.cjs dist /tmp/after x; done

Draws (`hd2d.stats().calls`, before -> after): trash 62 -> 62, named 67 -> 65, boss 65 -> 65; all under 96.

## Coldmarrow (18 Dec 2026)

- **Props** (`themeProp` in client/hd2d/hallsthemes.ts) were vertex-colour boxes: the dead hearth read as a plain grey box
  with a black square, the rime stump as a plain white post. Their stone parts now wear the Coldmarrow's own frost-stone
  ashlar (`PLACE_LOOK.coldmarrow.wall`, world mapped): `part()` gives every part a `stone` attribute (0), `stone()` marks
  a part 1, and the Coldmarrow's prop material is `stoneMasked(worldMapped(...))` (client/hd2d/kilnroom.ts), so snow,
  ice, ash and logs stay plain colour. Dead hearth: dressed surround, jambs, a darker hearthstone, an arched mouth,
  icicles off the mantel. Rime stump: ashlar drum on a darker foot under a thinner rime cap. Cold crypt coffin: plinth,
  body and lid in the stone. Snowdrift: a stone block half buried in the drift. Still one material, one draw per room.
- **Standing stones** (`World.stones`) were smooth dark drums (basalt tinted by the floor colour). In the Coldmarrow
  they are now a rough block in the same ashlar on a darker foot with a rime cap (`coldStone` in renderer.ts, one
  geometry and one material, still one draw and one shadow draw).
- The other places' props are unchanged (their prop material ignores the `stone` attribute).

Shots (before left, after right, 390x844, 3D, HUD hidden): `coldmarrow-trash.jpg`, `coldmarrow-named.jpg`. Re-make:

    npm run build
    for k in trash named; do case $k in trash) X="MAP=1";; named) X="ROLE=named";; esac
      env $X DUNGEON=coldmarrow BOSS=nhevra TIER=10 FOCUS=1 NOHUD=1 VW=390 VH=844 DSF=2 NAME=coldmarrow-$k \
        node docs/art/place-polish/shots.cjs dist /tmp/after x; done

Draws (`hd2d.stats().calls`, before -> after): trash 71 -> 71, named 63 -> 63 (the first DSF 1 run read 73 both
sides); all under 96. The boss room was not shot (no theme props there; stones only if its layout rolls them).

## Pressworks (18 Dec 2026)

- **Props** (`themeProp`) were plain pale olive boxes: the screw press read as a pale frame and the plate store as two
  pale blocks under the room's warm light. Their iron parts now wear the Pressworks' own riveted iron plate
  (`PLACE_LOOK.pressworks.cap`, the plate already on its wall caps; halls3d.ts `propTex` picks cap for the Pressworks,
  wall for the Coldmarrow) through the same `stoneMasked` material. Press: riveted base, posts, crossbeam with brass bolt
  heads, a screw spindle with a handle bar, the ram, a dark brass die. Plate store: each stack is separate iron sheets
  with dark gaps and a little offset on a slatted pallet. Oil sump: drums in riveted iron under olive paint with two dark
  hoops each. The gear room's brass gear is unchanged. Still one material, one draw per room.

Shots (before left, after right, 390x844 at DSF 2, 3D, HUD hidden): `pressworks-trash.jpg` (press room),
`pressworks-named.jpg` (plate store). Re-make:

    npm run build
    for k in trash named; do case $k in trash) X="MAP=1";; named) X="ROLE=named";; esac
      env $X DUNGEON=pressworks BOSS=oskel TIER=12 PARTY=1 FOCUS=1 NOHUD=1 VW=390 VH=844 DSF=2 NAME=pressworks-$k \
        node docs/art/place-polish/shots.cjs dist /tmp/after x; done

Draws (`hd2d.stats().calls`, before -> after): trash 70 -> 70, named 64 -> 64; all under 96.

## Left for the next PRs

Hammerdeep (box benches, anvils), Ashvents (crates). Most are `themeProp` boxes in client/hd2d/hallsthemes.ts (vertex colours, no texture).
