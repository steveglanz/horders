# One draw per foe kind (30 Nov)

Every foe on screen used to be three draw calls of its own: its sprite, the sprite's shadow-pass draw, and its red x-ray
outline. A pack of six cost 18, and Grandmother Slag's Crucible with 10+ Slaglings and four heroes went well over the
96 bar (crucible-draws, #1008, left this open).

Now (`client/hd2d/renderer.ts`, "One atlas and one instanced draw per foe kind"):

- Each foe kind's frames are packed into one atlas (pixel sets nearest-filtered with a 2 px gutter; the last 2D sheets,
  such as the Slagling's, filtered with an 8 px gutter).
- All foes of a kind are one `InstancedMesh` for the sprite (+1 shadow-pass draw) and one for the red outline, whatever
  the count. Bosses keep their own meshes.
- Per instance: the frame's place in the atlas (mirrored for a left-facing foe, so the normals and the fire light's side
  test stay as before), its glow (was `emissiveIntensity` per foe), its white hit flash (was a swapped-in
  `MeshBasicMaterial`; now the same sRGB wash in the shader) and whether it casts a shadow (party trash still casts none,
  as #1008 set; the custom depth material drops those instances).
- The fire light's one-texel edge test stops at the frame's own edge, so a neighbouring frame in the atlas never counts.
- Sleeping packs on the map draw through the same batches (frame 0, no outline, glow 0.22: on main they shared frame 0's material with awake foes, so they showed 0.22 until an awake foe of their kind set it to 0.6).

## Draws (`hd2d.stats().calls`)

| Scene | main | this branch |
| --- | --- | --- |
| Kiln fight, 4 heroes, 320x568, 13 foes (2 Urn Wardens, 9 Sherds, 2 Hounds) | 120 | 99 |
| Kiln fight, solo, 320x568, 11 foes, all mid hit | 108 | 84 |
| Kiln map room 1, solo, 430x932 | 74 | 59 |
| Crucible sweep, 4 heroes on bots, 430x932, 25 s: max | 129 (20 foes up) | 97 (16 foes up) |
| Crucible sweep: mean / samples over 95 | 102.8 / 181 of 250 | 87.0 / 6 of 250 |
| Crucible boss walk / wind / blow (crucible-draws/shots.cjs) | 82 / 84 / 95 | 82 / 84 / 95 |

The 4-hero Kiln crowd is still 99 at 320x568: the foes now cost 7 of that (3 kinds x sprite + outline, one shadow for the
elite Wardens); the rest is the room and the four heroes. The Crucible's last 97 is the room, heroes and her own effects
with 16 Slaglings up; the Slaglings themselves now cost 2.

## Look

Same moment in both builds (`shots.cjs` stops Phaser's loop, steps it at a fixed 1/30 s and seeds `Math.random`):

- `kiln-party-320x568.jpg`, `kiln-party-zoom.jpg` (3x): the 4-hero crowd. A pixel diff shows only drifting motes and
  a few texels where foes overlap.
- `kiln-solo-hit-zoom.jpg`: solo (sprite shadows on), every foe glowing from a hit and every other one mid white flash.
- `kiln-map-room1-430x932.jpg`: a map room (that script is not time-locked, so the hounds' walk frames differ).

## Tools

`node docs/art/foe-batch/shots.cjs <dist> <out> <tag>`, env VW/VH (320x568), DSF, PARTY=0 for solo, N extra Sherds
(10), HIT=1 for the hit glow and flash. Crucible numbers: `docs/art/crucible-draws/sweep.cjs` with SECS=25.
