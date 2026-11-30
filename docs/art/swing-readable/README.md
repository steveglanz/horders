# Danger ring: wind-ups you can read on a phone (28 Nov 2026)

Shots at 430x932 (iPhone 15 Pro Max), 3D, before (left) and after (right).

- `trash-*-before-after.jpg`: an Ashling half-way into its swing beside the hero (north, east, south). Before, your own hero (drawn over foes) hides the foe and its whole wedge. After, a red ring closes in on your green ring.
- `raid-crucible-before-after.jpg`: Grandmother Slag's pour lane with your Bulwark stood in it, four heroes.
- `raid-smeltery-before-after.jpg`: the Colossus's swing at his tank (you). His wedge sits under him and the tank, so before there was nothing to see.
- Draw calls: +1 only while the ring shows (Smeltery 85 -> 86, Flue 95 -> 96 at this size).

Run: `npm run build && node docs/art/swing-readable/shots.cjs dist <outDir> [trash|raid|all]` (`RAIDS=crucible,smeltery` to pick raids). About 3 min for trash and 5 min a raid in a cloud container.

## Crucible boss fight re-measured (30 Nov 2026)

On 28 Nov the Crucible fight read 100 draws at 430x932 before the ring. Re-measured on main 2cc5dbd (after #928/#929 raid pacing and the place foe bodies), 4 heroes, Graphics full, DSF 1:

| Check | Size | Draws |
|---|---|---|
| This script, Grandmother Slag mid-swing at you, danger ring showing | 430x932 | 88 |
| Same, at the cost-bar size | 320x568 | 86 (`raid-crucible-320x568.jpg`) |
| `ARENA_ONLY=1 docs/art/rim-draws/sweep.cjs dist out crucible` (centre, south, 8 rim points) | 320x568 | max 90 (NE rim), centre 78 |

All under the 96 bar, so no fix is needed. The script now takes `VW`/`VH` env for the viewport:
`VW=320 VH=568 DSF=1 RAIDS=crucible node docs/art/swing-readable/shots.cjs dist out raid`.
