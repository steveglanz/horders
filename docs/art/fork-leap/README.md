# Cousin Fork's Fork Leap, drawn as a jump (12 Dec 2026)

PR #1134 gave Cousin Fork her Restless move, Fork Leap: she flies to a red ring led along the farthest hero's run and
slams on landing. The sim moves her in a straight line over 1.2 s, so she read as gliding across the floor.

Display only (no gameplay change): the sim gains a read-only getter `World.forkLeapF` (0..1 through her flight, -1 on
the ground).

- **3D** (`client/hd2d/renderer.ts`, `LEAP_ART`): she rises on a parabola, peak 0.45 x her sprite height halfway, a
  little taller going up and squashed coming down. Her blob shadow and red feet ring stay on the floor under her and the
  blob shrinks 25% at the peak, so you see where she is over the floor. Standing frames in the air (her wind-up frames
  lie flat like a dive and read as falling over at take-off); the slam frame for the last 14%. A first try at 0.85
  lifted her off the top of a phone screen.
- **2D** (`client/GameScene.ts`): the sprite lifts by up to 1.6 x her radius; her shadow stays on the floor and shrinks.

Draws are the same before and after: 62 / 62 / 64 (take-off, peak, landing) solo at 430x932; 63 / 64 / 65 with 4
heroes at 320x568.

Shots: `before-after-2d.jpg` (rows: before 3D, after 3D, after 2D; columns: take-off, peak, landing),
`before-peak.jpg`, `after-peak.jpg`. Re-make with `npm run build && node docs/art/fork-leap/shots.cjs dist <out> <tag>`
(env `PARTY=1`, `FLAT=1`, `VW`/`VH`/`DSF`).
