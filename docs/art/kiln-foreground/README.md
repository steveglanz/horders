# Kiln foreground and fire light (HD-2D step 2b, 30 Nov 2026)

Follows docs/art/hd2d-direction.md, parts C and D. Steve's Kiln delve (30 Nov): the HD-2D look wasn't there.
Step 2 (#977) brought back the tilt-shift and gave heroes a rim light. This step adds the two things it left.

## What changed (client/hd2d/renderer.ts, the Kiln only)
- **Foreground occluder** (`OCC`, `occluderCanvas()`): a dark, out-of-focus near side of the room along the bottom
  22% of the screen: a soot rubble bank, broken brick piers and two cracked jars, in silhouette (style.ts soot, no
  glow). It stands between the camera and the fight, and its texture is pinned to the world as it moves with the camera,
  so it slides past faster than the floor (parallax). One mesh, so +1 draw. It draws on top at 94% opacity, so a red
  mark under it still shows, and it is only on with the tilt-shift (not in battery saver).
- **Fire light on sprites** (`FIRE`, `fireShader()`): the sprites are flat cards facing the camera, so the Kiln's fires
  behind them never lit their faces. Now the 4 nearest fires light each hero's and foe's edge texels on the side facing
  them (a fire to the left lights the left edge, one behind lights the top), flickering with the flame. In the boss room
  the fires are the three beehive kiln mouths and the four braziers; on the map it is the room's warm back light, which
  has no flame of its own (the map's rule: nothing glows but lava and danger), so the effect is quieter there. It is
  in the sprites' own shader from shared uniforms: no draw, no new light. On heroes it comes after the hue trade-back
  (#977), so their fire-lit edge stays warm. Foes take a one-texel edge: two texels lit too much of a spiky foe and
  washed the Urn Warden's dark body pink.

## Draw calls (same scene, same sim moment)
| Shot | Before | After |
|---|---|---|
| Slagbinder solo, boss room, 430x932 | 80 | 81 |
| Bulwark solo, boss room, 430x932 | 79 | 80 |
| Slagbinder solo, map room, 430x932 | 70 | 71 |
| 4 heroes, boss room, 320x568 (cost bar 96) | 90 | 91 |
| 4 heroes, map room, 320x568 | 83 | 84 |

## Shots (before | after; iPhone 15 Pro Max size, 430x932 at 2x)
- `boss-room-phone.jpg`, `map-room-phone.jpg`: full frames.
- `bottom-strip.jpg`, `bottom-strip-map.jpg`: the bottom of the screen, where the foreground sits.
- `fire-slagbinder.jpg`, `fire-bulwark.jpg`: close-ups in the boss room (warm edges on the hero's legs and arm, on the
  Urn Wardens' spikes and backs).
- `party-320x568.jpg`, `party-map-320x568.jpg`: 4 heroes at the cost-bar size.

Re-make: `npm run build && node docs/art/kiln-foreground/shots.cjs dist <out> slagbinder after` (build "before" from a
worktree at the base). Env: `VW`/`VH`, `DSF`, `PARTY=1` for 4 heroes, `MAP=1` for a map room. About 30 s a run.
