# Kiln room in fewer draw calls (30 Nov)

After #1010 (one draw per foe kind) a 4-hero Kiln fight with 13 foes at 320x568 still drew 99 of the 96 bar. Foes
were 7 of that. A per-object count (a temporary `onAfterRender` / `onAfterShadow` hook on every mesh, as in
room-life-draws, not committed) split the rest:

- post passes (bloom mips, tilt-shift, grade, output): about 17
- the four heroes: 15 (sprite, green outline and shadow pass each = 12, plus 3 ally name plates)
- the room: the rest, with every shadow-casting piece paying twice (its draw and its shadow pass)

The room had several static pieces that share a material but were separate draws:

- the three beehive kilns: a basalt plinth mesh and a brick mesh each (6 meshes, 12 draws with shadows)
- the basalt curb round the floor: an instanced batch (2 draws)
- the potters' shelves, shelf posts and firewood: three instanced batches of the same wood (6 draws)

## The change

`bakeStatic()` in `client/hd2d/renderer.ts` applies each instance's (or the kiln group's) matrix to a copy of the
geometry and merges them into one plain mesh. Same geometry, same UVs, same material, same shadow flags, so the room
looks the same; only the number of draws changes:

- the kilns' basalt plus the curb: one mesh (2 draws with its shadow)
- the kilns' brick: one mesh (2 draws)
- shelves, posts and firewood: one mesh (2 draws)

Only the Kiln's room uses these pieces (the kilns' branch of `buildRoom` and the potters' props are Kiln only), so no
other room changes. The kilns' fire mouths stay one mesh each: the great kiln's mouth flares on its own while the
Kiln Mother is inside it.

## Draws (`hd2d.stats().calls`, 320x568)

| Scene | main | this branch |
| --- | --- | --- |
| Kiln fight, 4 heroes, 13 foes, room centre | 99 | 91 |
| same, back rim (hero at 0.6, -0.45 of the arena radius; kilns and terrace fill the view) | 106 | 96 |
| same, other back rim (-0.6, -0.45) | 106 | 96 |
| same, north (0, -0.75) | 104 | 94 |
| Kiln fight, solo, 11 foes, centre | 84 | 76 |
| solo, back rims / north | 91 / 91 / 89 | 81 / 81 / 79 |
| Kiln Mother arena, solo (rim-draws/sweep.cjs ARENA_ONLY=1): max / centre | 80 / 74 | 70 / 67 |

The back rims with four heroes and a crowd of 13 sit at the bar (96), not over. The next cuts, if a crowd there needs
more room: hero sprites and outlines in one atlas and instanced draw like the foes (#1010), about 12 -> 3.

## Look

Each jpg is before | after | difference (magenta = a pixel that moved by more than 8 of 255).

- `party-back-rim-before-after-diff.jpg`: the kilns, terrace, stairs and wall: no difference.
- `solo-north-rim-before-after-diff.jpg`, `party-centre-before-after-diff.jpg`.

The only magenta is on the foes, their bars and the drifting motes. That is not the renderer and not the sim: three's
object uuids draw from `Math.random`, baking makes a different number of objects, so the client's cosmetic randoms
(motes, camera shake, hit sparks and jitter, all `Math.random` in GameScene) come out differently. The sim never uses
`Math.random` (sim/rng.ts only): a dump of the world at the shot moment (tick, rng state, every foe's and hero's
position and health) is byte-identical in both builds, party and solo, so replays and co-op are untouched. For the
shots both builds had three's uuid maker patched to its own seeded generator (in the built `hd2d.js`,
`function ma(){const e=Math.random()*4294967295|0,...` with `Math.random` swapped for a fixed-seed generator).

`node docs/art/kiln-room-draws/shots.cjs <dist> <out> <tag>`, env as foe-batch/shots.cjs plus `POS=x,y` (hero 0's spot
as a fraction of the arena radius).
