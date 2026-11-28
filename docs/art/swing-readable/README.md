# Danger ring: wind-ups you can read on a phone (28 Nov 2026)

Shots at 430x932 (iPhone 15 Pro Max), 3D, before (left) and after (right).

- `trash-*-before-after.jpg`: an Ashling half-way into its swing beside the hero (north, east, south). Before, your own hero (drawn over foes) hides the foe and its whole wedge. After, a red ring closes in on your green ring.
- `raid-crucible-before-after.jpg`: Grandmother Slag's pour lane with your Bulwark stood in it, four heroes.
- `raid-smeltery-before-after.jpg`: the Colossus's swing at his tank (you). His wedge sits under him and the tank, so before there was nothing to see.
- Draw calls: +1 only while the ring shows (Smeltery 85 -> 86, Flue 95 -> 96 at this size).

Run: `npm run build && node docs/art/swing-readable/shots.cjs dist <outDir> [trash|raid|all]` (`RAIDS=crucible,smeltery` to pick raids). About 3 min for trash and 5 min a raid in a cloud container.
