# The Banked Queen as pixel art (HD-2D, 30 Nov)

`client/hd2d/bankedqueen48.ts` (`queenSets()`, texture key `nhevra`, merged into the renderer's `PIX`). 104x100 on FOE_PX.
A gaunt cold-clay queen wrapped to the floor in the patchwork quilt she slept under (slate, iron, old rust, cold clay,
frost stitching), rime across the shoulders, a crown of iron fire-dogs with dull embers, her banked heart (an iron grate
of coals barely alight) where the quilt parts, and a great snuffer on a long pole.
Frames: walk 0-3 (glide, hem ripple), `wind` (snuffer raised, hand clawed out, motes drawn in, mouth open, coals bright),
`atk` (snuffer clapped down in front, frost puff).

- `frames.jpg`: contact sheet (`FLOOR=#1c242c node tools/foeframes.cjs out.png nhevra`).
- `before-after-{walk,wind,atk}.jpg`: 430x932, same world moment, old sheet left, new right.
- `party-320x568.jpg`: 4 heroes, wind-up.
- Draws before = after: 64 / 63 / 69 solo at 430x932; 76 / 75 / 77 with 4 heroes at 320x568.
- `shots.cjs <dist> <out> <tag>` = kiln-mother48's at coldmarrow t10, route nhevra (env PARTY=1, VW, VH).
