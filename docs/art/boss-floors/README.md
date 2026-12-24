# Boss room floors painted whole (batch 18 row 9)

Three fresh testers (docs/art/look-again/) called the Hammerdeep's boss floor bare, two of them the Flue's, Pressworks' and Strongroom's too, and all three saw the Crucible's dark puddles repeat like a stamp. The cause was the same: a 208-texel tile (128 in the Crucible) laid over a room 690 texels wide. These five rooms now have one floor each, painted for the whole room, so nothing on it repeats.

| Place | Floor |
|---|---|
| Hammerdeep | a struck iron bed full of hammer dents, in a frame with a chain cut into it; four bolted ribs run out over the plates |
| Pressworks | a cogged turntable, left part-turned, between the tracks that serve the presses |
| Crucible | a casting bed: a runner from the great pot feeds two rows of ingot moulds, all cold; four spills, no two alike |
| Strongroom | a barred round vault door with its hand wheel, and coins dropped near the hoard |
| Flue | setts laid in rings round an iron soot grate, soot swept round by the draught |

- Code: `client/hd2d/bossfloors.ts` (one build per floor, one shared shading), picked by `PLACE_LOOK[place].bossFloor` in `kilnroom.ts`. 3D look only; the 2D look has its own floors.
- Cost: one draw fewer than before (67 to 76 with four heroes, bar 96): the smooth thin ring that lay over these floors is gone, as it cut across the pixels. Painting takes 45 to 96 ms here, once per place each time the game is opened; not timed on a phone. One 696 px texture a room.
- It is paint only: nothing to walk into, no rule changed.
- Calls: no red ring (the vault's frame was fired clay first, and read as a danger ring), no rings of slots in the grate (they read as a target), no basin with three arms in the Crucible (a stick figure), slag shows no live fire, brass keeps to its dark steps.
- Check: `npm run build && KINDS=boss,fight PLACES=hammerdeep node tools/floors18s4.cjs <out>` (`fight` lets the bot play and shoots three moments with danger marks down); `tests/bossfloors.test.ts`.

Pictures: `before-after.jpg`, `in-play.jpg`.
