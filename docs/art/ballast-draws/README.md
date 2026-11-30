# Ballast pack draw budget (30 Nov 2026)

The Foundry's `ballast` pack (Ballast + Kettle) drew 99 calls with 4 heroes at 320x568 on main (98 after PR #989),
over the 96 bar. Cause: the Ballast's 3D anchor (`makeAnchor` in client/hd2d/renderer.ts) was 7 separate meshes
(shank, arms, two flukes, stock, ring, chain), all casting shadows: 14 draws per Ballast.

Fix: the 6 rigid iron parts are baked into one shared geometry (`mergeGeometries`, same transforms as before); only the
chain stays its own mesh because it stretches. The anchor is now 2 meshes, 4 draws with shadows. Same material, so the
glow on wind-up and plant is unchanged.

| Shot (`docs/art/foundry-foes48/shots.cjs <dist> <out> <tag> ballast`) | Before | After |
|---|---|---|
| 4 heroes, 320x568 (`PARTY=1 VW=320 VH=568 DSF=1`) | 99 | 89 |
| solo, 430x932 | 89 | 79 |

`before-after.jpg`: the same fight moments, top row before, bottom after. Pixel diff before vs after is smaller than
before vs a second before run (6.1k vs 7.0k changed pixels out of 132k per crop; the rest is floating motes), so the
look is unchanged.
