# Kiln light and depth (HD-2D step 2, 30 Nov 2026)

Follows docs/art/hd2d-direction.md, part C. Steve's Kiln delve (30 Nov): the HD-2D look wasn't there, and the warm
light washed his Slagbinder into one orange shape on the orange floor.

## What changed (client/hd2d/renderer.ts)
- **Banded tilt-shift** (`TILT`, `bandBlur()`): the middle 40% of the screen, where the hero and the fight are, stays
  sharp; the top and bottom 30% blur harder toward the edge (2.8 CSS px steps at the very edge, 9 taps). It replaces
  three.js's tilt-shift, which ramped from one line and had been softened to 0.9 so heroes off the line kept sharp,
  so it barely showed. Same two passes, so no extra draws.
- **Hero rim light** (`RIM_LIGHT`): a bone-white edge (style.ts MASTER.hearth[1]) on the top texels of the figure and a
  fainter one down its sides, as if a lamp stood behind it. Drawn in the hero's own material, no extra mesh.
- **Hero keeps its colours** (`RIM_LIGHT.hue` 0.6): the fire light still sets how bright the hero is, but 60% of its
  orange tint is traded back for the sprite's own colours, so iron reads as iron and cloth as cloth. Heroes only;
  foes and the room are unchanged.

## Draw calls (same scene, same sim moment)
| Shot | Before | After |
|---|---|---|
| Slagbinder solo, 430x932 | 80 | 80 |
| Bulwark solo, 430x932 | 79 | 79 |
| 4 heroes, 320x568 (cost bar 96) | 90 | 90 |
| 4 heroes, 430x932 | - | 92 |

## Shots (iPhone 15 Pro Max size, 430x932 at 2x)
- `slagbinder-phone.jpg`: full frame, before | after. Look at the top and bottom bands.
- `slagbinder-hero.jpg`, `bulwark-hero.jpg`: hero close-ups, before | after (Bulwark is mid-swing).
- `party-320x568.jpg`: 4 heroes at the cost-bar size.
- `slagbinder-before-430x932.jpg`, `slagbinder-after-430x932.jpg`: full size.

Re-make: `npm run build && node docs/art/kiln-light/shots.cjs dist <out> slagbinder after` (build "before" from a
worktree at the base). Env: `VW`/`VH`, `DSF`, `PARTY=1` for 4 heroes. About 30 s a run.
