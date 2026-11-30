# 48 px heroes: the Slagbinder (HD-2D step 3, 30 Nov 2026)

Steve's Kiln playtest (30 Nov) said the hero sprites look primitive. This is step 3 of `docs/art/hd2d-direction.md`:
the Slagbinder redrawn as 48 px pixel art with a full set of animation frames. The other four classes follow, one PR each.

## What changed
- **A finer grid, same size in the world.** `HERO48` in `client/hd2d/art.ts`: a 67x61 canvas at 0.024 world units a
  pixel (the 36 px heroes use 0.032), so the figure is exactly as tall on screen as before (camera rule unchanged) but has
  48 pixels top to toe instead of 36.
- **Drawn as shaded pixel volumes.** Each part (pot helm, hopper tank, pauldrons, breastplate, cannon barrel, boots) is
  a ball or cylinder whose pixels each take one tone of a 6-7 step ramp lit from the top left, so it reads as
  hand-shaded pixel art; visor, slag seams, rivets, brass bands, bandolier and hose go on pixel by pixel. No smoothing.
- **New look:** iron pot helm with a brass crest and a glowing visor slit, olive coat (CLOTH), slag hopper on the back
  with a window on the molten slag, a long slag cannon at the hip with a glowing breech window, bell muzzle, brass bands.
- **Frames (22):** idle 4 (breath, flickering slag), walk 6 (feet step by distance walked, body bob in the pixels),
  wind (gun drawn in, slag white-hot), shot 2 (flash and kick, then smoke), settle (a puff), hit, dodge roll 4 (a
  tucked ball, pixel-exact quarter turns), fallen (replaces the squash for a dead Slagbinder).
- **Under the lamp.** The 3D view hangs a point lamp over the hero, so a figure's head gets about 3x the light of its
  feet and the first try blew the helm out to white. `underLamp()` darkens the art's unlit pixels from 55% at the
  top to 100% at the feet.
- **Renderer** (`client/hd2d/renderer.ts`): each art set has its grid (`HERO_SPEC`, default `HERO`); hero plane,
  outline thickness and heroPx follow it. Pose picking uses the extra frames when a set has them (idle0-3 at 4 fps,
  walk0-5, atk0/atk1/settle, roll0-3 while `rollT > 0`, down) and falls back for the 36 px sets. `SIM.rollTime`
  added (tests/hd2dconsts.test.ts checks it against `ROLL.time`).

## Draw cost (hd2d.stats().calls, before -> after)
| Scene | Before | After |
|---|---|---|
| Kiln boss room, Slagbinder, 430x932 | 81 | 81 |
| Kiln map room, 430x932 | 69 | 69 |
| 4 heroes, 320x568 | 91 | 91 |

New frames are only more textures and materials on the same mesh, so no new draws.

## Shots
- `slagbinder-frames.jpg`: every frame on a dark and a warm floor (`node tools/heroframes.cjs out.png sb`, no build).
- `slagbinder-before-after.jpg`: close-up in the Kiln boss room, same sim moment.
- `slagbinder-in-fight.jpg`: the real build: stand and shoot (row 1), walk (row 2), dodge roll (row 3).
- `phone-before.jpg` / `phone-after.jpg`, `party-320x568-before.jpg` / `-after.jpg`.

Re-make: `npm run build && node docs/art/hero48/shots.cjs dist out slagbinder after` (and PARTY=1 VW=320 VH=568).
