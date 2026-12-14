# The boss rush drawn as a charge (14 Dec 2026)

Steve, 14 Dec playtest: "Boss should have more of a charge animation instead of its feet just moving really fast."
The rush (BOSS_RUSH, sim `World.runBossRush`) plants her for the red lane's 1.2 s wind-up, then runs her down it at
900/s. The 3D view showed her walk cycle the whole time, so the dash was her feet spinning.

Display only, no gameplay change (`client/hd2d/renderer.ts`, `RUSH_ART`), the Kiln Mother first:

- **Brace** (the wind-up, `lungeW`): her crouched pose (`wind1`), squashing lower and leaning back off the lane as it
  fills, trembling harder, pawing pale clay dust back off her feet. She faces down the lane.
- **Dash** (`lungeD`): one held lunge frame (`atk1`, head down, blade forward) instead of the walk cycle, leaning into
  the run, stretched along it, with three ember afterimages behind her and a dust trail off her feet.
- **Skid**: 0.32 s of her braking frame (`atk2`) when the run ends (lane done, a wall or a stun), squashed, with a fan
  of dust thrown ahead.

Any other rushing boss (BOSS_RUSH.names) joins with one line in `RUSH_ART.sets` naming its brace/dash/stop frames.
The 2D QA view (`?flat=1`) is unchanged.

Draws (430x932 solo, before -> after): brace 70 -> 71, dash 68 -> 72, skid 68 -> 69. With 4 heroes at 320x568:
74 -> 75, 72 -> 76, 73 -> 73. The extra draws (dust: one instanced mesh; afterimages: one mesh each, off in Battery
saver) exist only during a rush.

Shots: `before-after.jpg` (columns: brace 40%, brace 95%, dash halfway, skid), `after-dash.jpg`. Re-make with
`npm run build && node docs/art/boss-charge/shots.cjs dist <out> <tag>` (env `PARTY=1`, `FLAT=1`, `VW`/`VH`/`DSF`).
