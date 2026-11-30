# The Furnace Regent as pixel art (HD-2D, 30 Nov)

`client/hd2d/regent48.ts` draws the Flue's raid boss (id `regent`, texture keys `regentRaid` and, in his phase 3
Abdication, `regentAbdicate`) on the heroes' texel (FOE_PX 0.024), palette-only (MASTER). His own file;
`regentSets()` merges into the renderer's `PIX` after `colossusSets()`, and into tools/foeframes.cjs. 180x188 canvas.

He was the last boss off the 48 px grid: the HD-2D view special-cased him with art.ts's flat-shaded `regent()` on its
own grid (BOSS, BOSS_PX 0.03, bossGeo, regentMat). That path is removed; he now goes through the same pixel-foe path
as every boss (wind-up and blow frames, hit flash, rim).

World.md: rules in Grandmother's name while she sleeps, hands out burning Decrees; pompous, official, "by order of".
So a tall clay magistrate: soot-and-oxblood state robe with a brass hem and a brass-edged tabard, a wide mantle with a
white-ash collar (his ermine), a powdered wig of ash curls under a brass crown that burns, a brass monocle, furnace-slit
eyes and a down-turned molten mouth. The robe opens on a stove grate at his chest, glowing. Front hand: the Seal, a
brass sceptre topped with a burning wax seal stamped with a crown. Back hand: a rolled Decree, smouldering. Two more
seals hang from his belt.

Frames: walk 0-3 (a stately procession: hem sways, a shoe peeks out, the Seal planted as a staff), `wind` (Seal raised
overhead, the Decree unrolled and burning, crown flaring), `atk` (the Seal stamped on the floor in front, a ring of
fire). `regentAbdicate`: crown tipped and guttering, wig askew, mantle slipped off the front shoulder, grate white-hot,
hem scorched, belt seals gone (his Decrees lapse), the Decree dropped burning at his feet.

**Size.** As the Colossus (#1006): ~134 px crown flame to hem against a ~48 px hero, about 2.8x. Sprite only: sim
radius, feet ring and hit box are unchanged. (The old flat sprite stood a little taller in the world, ~3.9 units of
canvas; this one is 4.5 units of canvas with room for the raised Seal.)

**Light.** The Flue's hot light washed his robe out to bright red, so: the robe ramp is mostly soot with oxblood only on
lit folds, his self-glow is 0.25 (`FOE_GLOW.regent`, the usual 0.6 is for dark floors), and his warm boss light moved
from in front of him to behind and above.

- `frames.jpg`: contact sheet (`ZOOM=3 FLOOR=#6a5548 node tools/foeframes.cjs out.png regentRaid,regentAbdicate`).
- `before-after-phone.jpg`: 430x932 with 4 heroes, top row main (old flat sprite), bottom row this branch, at the same
  stepped moments: walking, a swing winding up, the blow landing, Abdication.
- `party-430x932-wind.jpg`: this branch, whole screen, the wind-up.

Draws before = after (4 heroes, 430x932): 88 / 90 / 89 / 87 (walk, wind, blow, Abdication).

`shots.cjs <dist> <outDir> <tag>` (env VW/VH, DSF): flue t9, route `regent`, 4 heroes; Abdication by setting his
health under phase 3.
