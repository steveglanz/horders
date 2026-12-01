# Wrackline draws (01 Dec 2026)

After #1019-#1021 the Wrackline test scene (room 1, 4 heroes, all five Wrackline trash kinds spawned round the party,
`docs/art/kit-places/shots.cjs DUNGEON=wrackline PARTY=1`) measured 97-99 draws against the phone bar of 96.

**Breakdown tool.** `hd2d.draws()` (renderer.ts, shot tools only): the first call hooks `onAfterRender` /
`onAfterShadow` on every object in the scene, each later call returns the average draws per frame per object label
since the last call (`path [geometry material:texture size]`, `SHADOW` for the shadow pass). What the scene sum
doesn't cover is the post passes (~4-5).

```
npm run build && DUNGEON=wrackline PARTY=1 VW=320 VH=568 FRAMES=2 node docs/art/wrackline-draws/draws.cjs dist <out> <tag>
```

Works for any place (DUNGEON env, foe table inside, same as kit-places). Full lists: before-320x568.txt, after-320x568.txt.

**Where they went.** 24 of the draws were the Conchblowers' conch shells (two in that room): each shell was a cone
body, a torus whorl and five cone spikes, 7 meshes that each cast a shadow = 14 draws a conch.

**The change.** The seven parts are merged into one geometry once (`conchGeo`, same transforms, same material, still
casts a shadow): 2 draws a conch. The merged vertices equal the old parts' world positions exactly (990 vertices,
max difference 0), and the shell group still lifts and glows the same.

| 4 heroes, room 1, all Wrackline trash | before | after |
|---|---|---|
| 320x568, settled frame | 97 | 72 |
| 320x568, busiest frame | 99 | 75 |
| 430x932, settled frame | 96 | 73 |
| 430x932, busiest frame | 100 | 76 |

conch-before-after.jpg: the shell beside the Conchblower, before (left) and after (right), 430x932 crop.
