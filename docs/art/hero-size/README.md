# Heroes: full size, full frames (11 Dec 2026)

Steve on the PR #1031 preview: "the character doesn't look better? art wise?" His shot showed a small, thin hero
next to the Hounds.

Cause: since the free-pack heroes landed (#1015) every hero frame was stretched onto the old 48 px grid (HERO48,
67x61 texels), while the pack frames are 78-176 texels wide and 63-93 tall. Heroes drew at about half their width
and three quarters of their height, so they read thin and flat.

What changed
- `renderer.ts` sizes each hero set from its own frames (gridOfSet): every hero texel is FOE_PX, the foes' grid, with
  the feet on the frame's lowest row. `heroPx` now measures the figure, not its canvas, and names float over the head.
- `client/camera.ts` HERO_MIN_PX 70 -> 85, so a room zooms out only while your hero stays at least 85 px tall.
  At 430x932 your hero is 81-85 px in a Halls room and corridor (tools/heroheight.cjs). Rooms show a little less
  floor than before (about 1.16x closer in the measured room).
- `tools/kit/kitkiln.py` hero_full(): every frame of each hero's pack: idle (up to 8), walk (7-14), wind-up and strike
  split at the blow, hit (2-4) and, for the Lumen and Emberwright, a cast (8). The renderer plays them by time
  (heroPoses(): strike0 holds for the blow, the rest over the settle; hit frames over HERO_HIT). Frames: BW 31,
  DB 32, EW 49, LU 47, SB 51 (were 23 each).
- Lumen keeps its 0.62 shrink and the Slagbinder its exact half size (at native size they would stand 1.6x and 2x
  the others).

Checks (430x932)
- Draws with 4 heroes: map room with 8 foes 79 (79 before), boss room 68 (68 before).
- tsc, vitest 1,333/1,333, build pass. hd2d.js 2.42 MB -> 2.70 MB (the extra frames).

Pictures: before-after-map.jpg and before-after-zoom.jpg (left PR #1031, right this PR), heroes-full-frames.gif.
Shots: `PARTY=1 FOES=1 MAP=1 node docs/art/kiln-glaze/shots.cjs dist <out> <tag>`.
