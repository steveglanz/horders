# Aunt Ebb as pixel art (HD-2D, 30 Nov)

`client/hd2d/ebb48.ts` draws the Wrackline's boss on the heroes' texel (FOE_PX 0.024), 108x102 canvas, palette-only
(MASTER + ACCENTS). Her own file so parallel boss passes don't edit one list; `ebbSets()` merges into the renderer's
`PIX` under her texture key `hessa`, after `heirSets()`.

World.md: runs the underground quay, holds the drain, keeps whatever floats; a brisk dockside bargainer. A stout clay
harbour aunt standing in her drain (iron grate ring, black water swirling down round her hem), tarred sailcloth skirt with
barnacles and kelp, sea-slate oilskin coat belted with rope and a ring of keys, a knitted lantern-amber shawl, a rust-coral
headscarf over a broad clay face (lamp-lit eyes, a grin with one brass tooth, a brass hoop earring), a ship's lantern in
her far hand, an iron boathook in her near hand, and a net sack of salvage (pot, bottle, key) over her shoulder.

Frames: 0-3 (she never moves, speed 0: the drain turns, the lantern swings, the shawl fringe stirs), `wind` (her Sink cast
bar: boathook raised high, lantern swung up and blazing), `atk` (Sink goes off, via #994's cast-end change: boathook
driven down and out, a splash, a shout).

Contrast: the old 2D sheet was pale sea-foam on the grey-green water floor (#4a6a62) and sank into it. Now the coat and
skirt are near-black tar with a slate sheen, with the shawl, face, scarf and lantern as the warm light shapes.

- `frames.jpg`: contact sheet (`ZOOM=4 FLOOR=#4a6a62 node tools/foeframes.cjs out.png hessa`).
- `before-after-phone.jpg`: 430x932, top row main (old 120 sheet), bottom row this branch: idle, Sink wind, Sink going off.
- `phone-atk.jpg`: this branch, cropped. `party-320x568.jpg`: 4 heroes, Sink going off.

Draws before = after: solo 430x932 66 / 69 (wind) / 69 (atk); 4 heroes 320x568 73 / 81 / 79.

`shots.cjs <dist> <outDir> <tag>` (env VW/VH, DSF, PARTY=1) = glass-heir48's at wrackline t13, route `hessa`.
