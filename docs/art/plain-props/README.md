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

## Left for the next PRs

Coldmarrow (plain grey boxes, white posts), Hammerdeep (box benches, anvils), Pressworks (pale blocks and frames),
Ashvents (crates). Most are `themeProp` boxes in client/hd2d/hallsthemes.ts (vertex colours, no texture).
