# The Glass Heir as pixel art (HD-2D, 30 Nov)

`client/hd2d/glassheir48.ts` draws the Glarewell's boss on the heroes' texel (FOE_PX 0.024), 94x96 canvas, palette-only
(MASTER + ACCENTS.glarewell). Her own file so parallel boss passes don't edit one list; `heirSets()` merges into the
renderer's `PIX` under her texture key `lensmother`, after `bossSets()`.

World.md: the vain youngest, who watches the cold world through great lenses. A slim clay doll in her best glaze:
pale porcelain face with a lit brass monocle, black-violet glazed hair in a bun, a brass halo-collar set with small
lenses, a bell gown of the Glarewell's black glaze (the Lensbearers' cowls) with a brass hem, star-chart stitching and a
train, a hand mirror in her far hand, the great lens on a brass handle in her near hand.

Frames: walk 0-3 (hem sway, bob, a different halo lens glints), `wind` (every cast bar: the great lens raised to her
eye, white-hot, mirror dropped), `atk` (when a cast goes off, via #994's renderer change: lens thrust out level, a fan
of white-gold rays).

Contrast: the dark gown and red foe edge stand off the lilac slate floor (#5c5874); brass, porcelain and the lit lens
are the light shapes.

- `frames.jpg`: contact sheet (`ZOOM=4 FLOOR=#5c5874 node tools/foeframes.cjs out.png lensmother`).
- `before-after-phone.jpg`: 430x932, top row main (old 116 sheet), bottom row this branch; walk-shot, Lens Sweep wind, blow.
  (She is already casting at the first shot, so both left frames show a cast.)
- `phone-close.jpg`: this branch, cropped. `party-320x568.jpg`: 4 heroes, the blow.

Draws before = after: solo 430x932 62 / 64 (wind) / 63 (atk); 4 heroes 320x568 75 / 76 / 76.

`shots.cjs <dist> <outDir> <tag>` (env VW/VH, DSF, PARTY=1) = kiln-mother48's at glarewell t7, route `lensmother`.
