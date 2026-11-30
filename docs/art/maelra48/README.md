# Dowager Bellows (Maelra) as pixel art (HD-2D, 30 Nov)

`client/hd2d/maelra48.ts` draws the Drowned Foundry's boss on the heroes' texel (FOE_PX 0.024), 110x98 canvas,
palette-only, in its own file (`maelraSets()`, merged into the renderer's `PIX` next to `bossSets()`): a great forge
bellows from the shoulders down (soaked rust-leather pleats between an iron yoke and an iron-bound base board, a brass
nozzle jutting forward), a drowned grey-clay dowager's face in a black hood with a lace frill, forge-fire eyes, a
downturned scowl of needle teeth, kelp, barnacles, river water dripping down her pleats, steam off her head (her
Temper) and an anchor chain dragging behind.

Contrast: the Foundry floor is cool wet slate lit teal, and the old 2D sheet was teal leather. The pleats are now warm
rust and the hood near-black, so she sits off the floor; verdigris only on kelp and fittings; water uses the COLD ramp,
never the Interrupt blue.

Frames: walk 0-3 (she pumps herself: pleats squeeze and open, a puff from the nozzle, the chain swings), `wind`
(through her Undertow cast: both arms haul the bellows open, eyes and nozzle flare), `atk` (when a move goes off: her
steam circle or cone resets abilityT, or a cast ends; bellows crushed shut, a blast of steam out of the nozzle).
No renderer logic change: the Kiln Mother PR's cast-end blow already covers her.

- `frames.jpg`: contact sheet (`ZOOM=6 node tools/foeframes.cjs out.png maelra`).
- `before-after-phone.jpg`: 430x932, main walk + Undertow, then this branch walk, wind, atk.
- `phone-atk.jpg`, `party-320x568.jpg`.

Draws before = after: solo 430x932 74 / 71 (wind) / 76 (atk) vs 74-75 / 71 / 76; 4 heroes 320x568 87 / 75 / 78 both.

`shots.cjs <dist> <outDir> <tag>` (env VW/VH, DSF, PARTY=1): Foundry t4 boss route, hero 75 units south of her, world
stepped by hand; drops her to 50% health first so Undertow (phase 2+) can be caught for `wind`.
