# Kiln foes as pixel art (HD-2D step 4, part 1)

30 Nov 2026. `client/hd2d/foes48.ts` draws the Kiln's three most common foes on the 48 px heroes' texel (FOE_PX 0.024
world units, = HERO48.px), with the same shaded volumes (ball/post/pipe from art.ts) and finalize() outline. Every colour
is from style.ts (the file is `// style: palette-only`): terracotta from MASTER.clay, Urn Warden stoneware from soot +
the Kiln's ash accent, the black-to-ember glaze from the Kiln's glaze accent, glowing cracks and eyes from MASTER.fire.

| Foe (texture key) | Size | Frames |
|---|---|---|
| Hound (`cinderhound`) | 30x21 | walk 0-3, wind (crouch, head low), atk (lunge, jaw wide) |
| Urn Warden (`husk`) | 40x38 | walk 0-3, wind (fists over the lid), atk (fists in the floor, dust) |
| Spout (`emberSpitter`) | 36x27 | walk 0-3, wind (spout up, white-hot), atk (the fire leaves the spout) |
| Crock (`cinderBrute`) | 48x46 | walk 0-3, wind (Ground Pound cast: fists over the burning mouth, fire standing up), atk (fists in the floor) |
| Censer (`acolyte`) | 28x34 | 0-3 sway (smoke curls, holes flicker; it stands still), wind/atk (holes and offered embers flare) |
| Wall Crack (`rift`) | 42x44 | 0-3 breathe (crack brightness, rising embers; stationary, so the renderer cycles them), wind/atk (crack forced open, spilling) |
| Sherds (`ashling`) | 20x16 | walk 0-3 (scuttle hop), wind (crouch), atk (jump, broken-edge jaw open) |

Each keeps its old size in the world (renderer `foeSize`: canvas pixels x FOE_PX, given in 2D texture pixels so every
size site is unchanged). The renderer shows `wind` while a swing or cast winds up and `atk` through the strike; the red
edge is 0.7 of a pixel texel so it stays as thick as before. Draw calls unchanged: 83 (urnHounds, 430x932), 94 with 4
heroes at 320x568 before and after.

Part 2 (30 Nov, same day): Crock, Censer, Wall Crack and Sherds, so every Kiln foe is now pixel art. The renderer now
also cycles frames for a stationary pixel foe of normal rank (the Wall Crack), which used to sit on frame 0. Draw calls unchanged: 94 with 4 heroes at 320x568 (crackHounds) before and after.
Part 2 shots: `part2-frames.jpg` (contact sheet); `crock-crack-before-after.jpg` (rows: Crock before/after over three
moments, its Ground Pound wind-up in the middle; Wall Crack + Hounds before/after, a Sherd spilling at the right);
`crock-censers-phone-before-after.jpg` (430x932 phone frame, the Crock and two Censers).

Tools: `node tools/foeframes.cjs out.png [keys]` (contact sheet, no build);
`node docs/art/kiln-foes48/shots.cjs <dist> <outDir> <tag> [route]` (a Kiln pack in an arc above a Bulwark, full frame +
8 crops 6 ticks apart; env VW/VH/DSF/PARTY=1).

- `frames.jpg`: every frame, on a dark and a warm floor.
- `urn-hounds-before-after.jpg`: top today, bottom this change, same sim moments.
- `hounds-spout-in-fight.jpg`, `phone-after.jpg`: Hounds and a Spout coming in.
- `party-320x568-before.jpg` / `-after.jpg`: 4 heroes on a small phone (draw check).
