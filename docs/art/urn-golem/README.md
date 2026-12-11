# Urn Warden: a clay golem, not a skeleton (11 Dec 2026)

Step 5 of the art direction "fired clay, one hand" (teams/visuals.md item 9): swap in free sprites whose shape is
already pottery or a golem. The Crock went first (docs/art/clay-shapes); the Urn Warden was left as LuizMelo's Skeleton
because the free golem the direction doc named is only ~13x12 px.

- **Urn Warden** (`husk`): now Eddie's Workshop's **Old Golem** (https://eddies-workshop.itch.io/old-golem), a slab-built
  giant, in plain Kiln clay glaze with 3 ember cracks, 1 px ink outline and 24 frames (walk 8, idle 4, wind 4, strike 4,
  hit 3; the overhead hammer-fist lands on frame 5 of 8). Its figure is ~62x88 px at native size (one pixel grid, no
  scaling), so the elite now stands a head taller than the hero instead of smaller. The pack faces left; frames are
  mirrored. Its white hit-flash frame is dropped (it glazed into a pale blob; the renderer flashes hits itself).
- Built by `tools/kit/kitshapes.py` into `client/hd2d/kitshapes.ts` (`URN_GOLEM_KIT`); `client/hd2d/foes48.ts` uses it
  for `husk`. kitkiln.py/kitkiln.ts/renderer.ts (PR #1035) are untouched; the old `URN_KIT` in kitkiln.ts is now unused
  (drop it from kitkiln.py after #1035).
- **Licence:** the page says "This package can be used freely and commercially, I hope you like it" and "Credits are
  not required but I would appreciate it". There is no licence file in the zip, and nothing on the page about edits
  (our glaze is a recolour). Credited in docs/art/credits.md.

Draws unchanged: 72 / 72 (map room 1, 8 Kiln foes, 430x932), 78 / 78 (4 heroes + 8 foes, 320x568).
hd2d.js 5.00 -> 5.16 MB (one more kit set).

Shots: `before-after.jpg` (iPhone 15 Pro Max 430x932 at 2x, left main, right this PR), `before-after-zoom.jpg` (the
Urn Warden left of the hero), `contact-sheet.png` (all 24 frames at 3x). Re-make with
`node docs/art/urn-golem/shots.cjs <dist> <out> <tag>`.
Rebuild the kit: packs `monsters-creatures-fantasy-2` (`node tools/kit/itch.cjs monsters-creatures-fantasy-2 <dir>`) and
`old-golem` (`node tools/kit/itch.cjs https://eddies-workshop.itch.io/old-golem <dir>`), each unzipped into
`<packs>/<slug>/x`, then `python3 -I tools/kit/kitshapes.py <packs> client/hd2d/kitshapes.ts sheet.png`.
