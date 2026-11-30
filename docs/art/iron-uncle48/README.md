# The Iron Uncle (Ondrel) as pixel art (HD-2D, 30 Nov)

`client/hd2d/uncle48.ts` draws the Hammerdeep's boss on the heroes' texel (FOE_PX 0.024), 120x104 canvas,
palette-only, in its own file (`uncleSets()`, merged into the renderer's `PIX` after `maelraSets()`): a big
pot-bellied clay uncle wearing stolen Wick iron a size too big (world.md: "a collector showing off"). A great helm
tipped back so his face shows under the pushed-up visor, a real anvil strapped on as a breastplate (horn forward),
a blued armoury pauldron and an upturned iron pot on the other shoulder, his clay belly bulging out underneath, a chain
belt hung with trophies (horseshoes, tongs, keys), a brass medal he gave himself, boots far too big, Wick's sledge in
his near hand (Hammer Sweep) and a bare clay fist glowing with slag (Slag Grip). Bushy moustache, smug grin.

Contrast: the Hammerdeep floor is cold grey-violet stone. The old 2D sheet was a steel cuirass and sank into it; now
the clay (belly, arms, face) is the big warm shape and the iron is dark trim.

Frames: walk 0-3 (a heavy stomp, sledge on his shoulder, trophies swinging), `wind` (through his Hammer Sweep and
Anvilfall casts: sledge hauled up and back over his head, slag fist flaring, roaring), `atk` (the cast going off, via
the Kiln Mother PR's cast-end blow: sledge swept round low in front, a pale arc and sparks). No renderer logic change.

- `frames.jpg`: contact sheet (`ZOOM=6 FLOOR=#5c5a66 node tools/foeframes.cjs out.png ondrel`).
- `before-after-phone.jpg`: 430x932, main walk + Hammer Sweep wind, then this branch walk, wind, atk.
- `party-320x568.jpg`: 4 heroes, the blow.

Draws before = after: solo 430x932 67 / 69 (wind) / 66 (atk); 4 heroes 320x568 78 / 80 / 77.

`shots.cjs <dist> <outDir> <tag>` (env VW/VH, DSF, PARTY=1): Hammerdeep t4 boss route, hero 75 units south of him,
world stepped by hand; Hammer Sweep is caught at 7.5 s and goes off at 8.6 s.
