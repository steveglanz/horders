# Kiln verticality (HD-2D step 5, 30 Nov)

Height for the look only (docs/art/hd2d-direction.md, D): the sim stays flat and every new piece lies outside the floor.

- **Boss room** (`KILN_TERRACE` in client/hd2d/renderer.ts, `buildRoom`, Kiln only): a brick-faced firing terrace 0.75 tall runs round the back between the curb and the wall. The three kilns stand on it, their plinths run down to the ground as pedestals over the lava, and two stairs of pale fired stone climb from the lava's inner edge to the terrace either side of the great kiln. The floor's edge (ROOM_R 7.45 = the sim's arena radius after the room's scale) is untouched: the stairs start at 7.65. +2 meshes (face, stone), no shadows.
- **Map rooms** (`LEDGE` in client/hd2d/halls3d.ts, `ledge: true` only for the Kiln): each tall far wall piece becomes a back ledge (a low wall 0.95 tall, a stone walk 0.7 deep on top, the rest of the wall set back). The set-back wall stands `d/0.88` lower, so it hides no more of the floor beyond than the old wall did (the clearance rule). One far piece per room, the one facing the camera most squarely without a prop in front, is a 4-step stair up onto the walk. All extra pieces are instances in the chunk's existing wall and cap batches: 0 extra draws.
- **Entrance arch: not built.** The camera looks north, so an arch on the near side would stand between it and the fight, and an arch over a far doorway would hide the corridor floor behind it. The foreground strip (step 2b) already frames the bottom of the screen.

Draws (`hd2d.stats().calls`):

| Shot | Before | After |
|---|---|---|
| Boss room, solo 430x932 | 72 | 75 |
| Boss room, 4 heroes 320x568 (two spots) | 83, 84 | 86, 86 |
| Map room 1, solo 430x932 (two spots) | 88, 94 | 88, 94 |
| Map room 1, 4 heroes 320x568 | 86 | 86 |

Step 2b measured 91 with 4 heroes in the boss room on the Urn Wardens fight, so that fight's worst should now be about 94 of 96.

Shots: `npm run build && node docs/art/kiln-verticality/shots.cjs <dist> <out> <tag>` (env VW/VH/DSF, PARTY=1, MAP=<room>, SPOT=x,y; about 40 s a run). Each jpg is before (left) and after (right). Copies in project files horders/visuals/kiln-verticality/.
