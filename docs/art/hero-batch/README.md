# Hero shadows and outlines in one batch each (30 Nov)

After #1012 the Kiln's back rims with four heroes and a crowd of 13 drew 96, right at the bar. Each hero was three draws:
its sprite, its shadow pass and its green outline. Your own hero's shadow came from an invisible twin at the true spot
(the drawn sprite is lifted toward the camera), and that twin was a draw of its own in the colour pass as well as in the
shadow pass. So four heroes cost 13 draws, plus the 3 ally name plates.

## The change (`client/hd2d/renderer.ts`, "The party's shadows and green outlines in one batch each")

- Every hero frame (all sets in `artFrames(true)`) sits in one atlas (`heroAtlas`, made with the foe batch's `atlasFrom`).
- All the heroes' shadows are one `InstancedMesh` (`heroCasts`) on layer 1. The camera only sees layer 0, so it is never
  drawn in the colour pass; the key light's shadow camera has layer 1 enabled, so the shadow pass draws it once. Its depth
  material is the foe batch's `instDepthMat` (frame rect per instance, the same 0.5 alpha cut and double sides as each
  hero's sprite material gave its shadow). Your hero's instance takes the twin's pose (the true spot), now a plain
  `Object3D` that also still feeds `heroPx()`.
- All the green outlines are one `InstancedMesh` (`heroRims`) using the foe outline shader (`instRimMat`) with GOOD and
  the depth test on, as `rimMat(GOOD, false)` was. Same grow (RIM_GROW), the same edge (`HERO.px / grid.px` texels),
  render order 4, laid over the drawn (lifted) sprite. The instance matrix is the sprite's own (a mirrored hero keeps its
  negative x scale), so nothing about facing changed.
- The sprites stay one mesh each with their lit materials (rim light, fire light, own colours), so the local-only pose
  frames (Parry guard, Lumen and Emberwright cast frames, roll, fallen) are picked exactly as before; the frame picked is
  stored as `h.frame` and the shadow and outline use it. A fallen hero keeps its shadow and loses its outline, a hero
  the Craw swallowed has neither, as before.

## Draws (`hd2d.stats().calls`, 320x568, Kiln fight, 13 foes)

| Scene | main | this branch |
| --- | --- | --- |
| 4 heroes, room centre | 91 | 84 |
| 4 heroes, back rim (0.6, -0.45) | 96 | 89 |
| 4 heroes, Bulwark holding Parry (guard frame) | 91 | 84 |
| 4 heroes, Lumen ally mid cast | 91 | 84 |
| 4 heroes, one ally fallen | 89 | 83 |
| solo, 11 foes, centre | 76 | 75 |

A party now pays 2 draws for all its shadows and outlines (it was 3 a hero, 4 for your own). Solo saves the twin's draw.

## Look and sim

Each `*-diff.jpg` is before | after | difference (magenta = a pixel that moved by more than 8 of 255); the zooms are the
same three panels round the heroes. The heroes, their outlines, their shadows and the floor round them show no
magenta in any shot; the magenta is on the foes' edges, their bars and the motes. That is cosmetic `Math.random`
(hit jitter, motes): the same build shot twice already differs by about 2,400 pixels there, so it is the noise floor,
not this change. Both builds had three's uuid maker patched to a fixed-seed generator (as in kiln-room-draws).

The sim never sees the renderer: a dump of the world at each shot (tick, rng state, every hero's place, health and
facing, every foe's kind, place, health and life; `state-*.json` from `shots.cjs`) is byte-identical in both builds
for all six scenes above.

`node docs/art/hero-batch/shots.cjs <dist> <out> <tag>`, env as kiln-room-draws/shots.cjs plus `POSE=guard|cast|dead`.
