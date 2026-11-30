# Uncle Glut and his Craw as pixel art (HD-2D, 30 Nov)

`client/hd2d/glut48.ts` draws the Strongroom's raid boss (id `vorhulm`) and his Craw (`craw`) on the heroes' texel
(FOE_PX 0.024), palette-only (MASTER + ACCENTS). His own file so parallel boss passes don't edit one list; `glutSets()`
merges into the renderer's `PIX` after `ebbSets()`, and into tools/foeframes.cjs.

World.md: keeps the Court's strongroom and eats the embers he is meant to guard; greedy, chewing, delighted. So his belly
IS the strongroom: a round iron vault door set into his gut (riveted rim, spoked wheel, hinges, brass dial, keyhole) with
ember light leaking round its edge, in a soot waistcoat straining at its brass buttons. A broad jowly clay head with no
neck, bald glazed pate, small greedy ember eyes under a knitted brow, a mouth across his whole face (clay teeth and two
iron ones, embers on his tongue), a scorched napkin under his chins, an iron ladle heaped with embers in his near hand,
the strongroom's ring of keys in his far hand, short legs in iron-shod boots. 136x126 canvas.

The Craw (40x40): a swollen clay gullet stretched thin and glowing from inside, veined, held shut by an iron strap and a
padlock; it throbs over its four frames and stays the brightest thing near him.

Frames: walk 0-3 (waddle: gut bobs, a boot steps, the jaw chews, the keys swing), `wind` (Chomp and Gorge cast bars:
head back, jaws gaping, ladle raised to tip embers in, the door's edge blazing), `atk` (a cast going off, via #994's
cast-end change: lunged forward, jaws snapped shut on sparks, ladle swung down). Note: Gorge is followed at once by a
Chomp, whose wind hides Gorge's blow; Chomp's own blow shows.

Contrast: the old sheet was a coal-black heap that was mostly mouth. Now the bulk is near-black soot and cool iron on the
warm bone-stone floor (#5e4a42), with the head, hands and napkin as the light shapes and the mouth and door edge hot. No
gold beyond small brass buttons and the dial: gold is the Banked Coals' soak colour here.

- `frames.jpg`: contact sheet (`ZOOM=4 FLOOR=#5e4a42 node tools/foeframes.cjs out.png vorhulm,craw`).
- `before-after-phone.jpg`: 430x932 with 4 heroes, top row main (old 192 raid sheet), bottom row this branch: walk, Chomp wind, Chomp going off.
- `party-430x932-atk.jpg`, `party-320x568-wind.jpg`: this branch, whole screen.

Draws before = after: 4 heroes 430x932 77 / 77 / 77; 320x568 75 / 75 / 76 (this branch).

`shots.cjs <dist> <outDir> <tag>` (env VW/VH, DSF) = aunt-ebb48's at hoard t9, route `vorhulm`, always 4 heroes.
