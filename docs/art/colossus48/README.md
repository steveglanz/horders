# The Colossus as pixel art (HD-2D, 30 Nov)

`client/hd2d/colossus48.ts` draws the Smeltery's raid boss (id `colossus`, texture keys `colossusRaid` and, in
Meltdown, `colossusMelt`) on the heroes' texel (FOE_PX 0.024), palette-only (MASTER). His own file so parallel boss
passes don't edit one list; `colossusSets()` merges into the renderer's `PIX` after `slagSets()`, and into
tools/foeframes.cjs. 200x184 canvas.

World.md: the Kiln Mother's largest firing, a clay giant with a plated front; doesn't talk, groans like a cooling kiln;
"hit its back, not its plates". So a hulking giant of coil-built clay scorched dark by its firing, fired cracks still
glowing; a small beehive-kiln head sunk between boulder shoulders, one furnace slit for an eye under a brick arch, a
molten slot of a mouth; a chimney vent on each shoulder breathing flame; arms longer than its legs. His **front** wears
a slab of riveted dark iron (the plate); his **back** an open furnace hatch, white-hot behind a grate (the place to hit).

Frames: walk 0-3 (heavy stomp: a leg lifts, the body drops, arms swing, vents flicker), `wind` (a blow or Slag Sweep
winding up: both fists hauled overhead, eye and vents blazing), `atk` (both fists slammed into the floor in front,
molten cracks and shards). `colossusMelt` repeats the set with the plate split and glowing, more cracks alight and
slag running off him.

**Size.** The Octopath comparison (visuals/octopath-compare) found our bosses ~1.7-2.3x hero height against 3-4x
there. He is the largest firing, so he is drawn bigger at the same texel: ~134 px crown to sole against a ~48 px hero,
about 2.8x (the old 192 sheet stood ~1.9x). Sprite only: sim radius, feet ring and hit box are unchanged.

**Facing fix.** The HD-2D view flipped him by screen side like any foe, so his plate could show on the side the sim
treats as his back. He now flips by `w.colFacing` (as the 2D view already did), so the plate is always his real front.

- `frames.jpg`: contact sheet (`ZOOM=3 FLOOR=#4e5462 node tools/foeframes.cjs out.png colossusRaid,colossusMelt`).
- `before-after-phone.jpg`: 430x932 with 4 heroes, top row main (old 192 raid sheet), bottom row this branch, at the
  same stepped moments (the first moment is his swing winding up, which the old sheet had no frame for), then
  Meltdown.
- `party-430x932-atk.jpg`, `party-320x568-melt.jpg`: this branch, whole screen.

Draws before = after: 430x932 81 / 81 / 80 / 81 (walk, wind, blow, Meltdown); 320x568 after 79 / 79 / 78 / 78.

`shots.cjs <dist> <outDir> <tag>` (env VW/VH, DSF): smeltery t9, route `colossus`, 4 heroes; Meltdown by setting
his health under phase 3.
