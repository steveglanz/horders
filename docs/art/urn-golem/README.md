# Urn Warden: a clay golem, not a skeleton (11 Dec 2026)

Step 5 of the art direction "fired clay, one hand" (teams/visuals.md item 9): swap in free sprites whose shape is
already pottery or a golem. The Crock went first (docs/art/clay-shapes).

- **Urn Warden** (`husk`): **Kalponic Studio's Pixel Fantasy Golem** (v5, the free colour;
  https://kalponic-studio.itch.io/pixel-fantasy-golem-character), a slab-built stone giant, in plain Kiln clay glaze
  with 3 ember cracks, 1 px ink outline and 32 frames: walk 8 (Walk 0-7, the side-on stride; the sheet turns to face
  the camera after that), idle 4 (picked from 16), wind 5 + strike 9 (A3, a side-on lunging punch that lands on frame 6;
  A1/A2 are front-on so not used), hit 4 (GetHit 2/4/6/8). Native size, one pixel grid: figure ~70x82 px, about a
  hero's height. The pack faces right, so no mirroring.
- **Why it changed the same day:** PR #1090 used Eddie's Workshop's Old Golem, whose page allows free commercial use
  but says nothing about edits (we recolour). To avoid asking the author before store submission, it is replaced with
  a pack whose licence says it outright: "You can use the Licensed Asset: (a) edit and modify, cut and change the asset
  used for commercial purposes; (b) sell works created with the assets". Not allowed: use in a logo/trademark/service
  mark, or reselling the art (original or modified). Credit not required; credited in docs/art/credits.md anyway.
  The Old Golem is no longer in the code, the generator or the credits.
- Built by `tools/kit/kitshapes.py` into `client/hd2d/kitshapes.ts` (`URN_GOLEM_KIT`, same export name, so
  `client/hd2d/foes48.ts` is unchanged). The Crock set in the same file rebuilt byte-for-byte identical.

Draws unchanged: 70 / 70 (map room 1, 8 Kiln foes, 430x932), 78 / 78 (4 heroes + 8 foes, 320x568).
hd2d.js 5.45 -> 5.50 MB (32 frames instead of 24).

Shots: `before-after.jpg` (iPhone 15 Pro Max 430x932 at 2x, left the Old Golem, right Kalponic's golem),
`before-after-zoom.jpg` (the Urn Warden left of the hero), `contact-sheet.png` (all 32 frames at 3x). Re-make with
`node docs/art/urn-golem/shots.cjs <dist> <out> <tag>`.
Rebuild the kit: packs `monsters-creatures-fantasy-2` (`node tools/kit/itch.cjs monsters-creatures-fantasy-2 <dir>`) and
`kalponic-golem` (`node tools/kit/itch.cjs https://kalponic-studio.itch.io/pixel-fantasy-golem-character <dir>`), each
unzipped into `<packs>/<slug>/x`, then `python3 -I tools/kit/kitshapes.py <packs> client/hd2d/kitshapes.ts sheet.png`.
