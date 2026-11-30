# Pressworks fight in fewer draw calls (30 Nov)

Cousin Stamp's fight with four heroes drew 107 calls at 430x932 (105 at 320x568) against the 96 bar, at the moment his
first cast winds up (PR #1011 note; the same on main before his pixel art). Walking, before any cast, it was 79-80.

## What caused the peak

A per-object count (a temporary `onAfterRender` / `onAfterShadow` hook on every mesh, as in room-life-draws, not
committed) at the peak against the walking frame: about 22 of the 28 extra draws were round danger rings. Every round
telegraph was two meshes, the hatched ring and the fill that grows inside it, each with its own material, so 2 draws
each. At that moment 13 telegraphs are on the floor, 11 of them his Rivets rings. The rest of the jump is his Stamp die
(2 draws, `oskel3d.ts`) and a few hero/pose draws.

## The change

`client/hd2d/renderer.ts`: round telegraphs (`hit` and `soak` circles) go into instanced batches instead of a mesh pair
each.

- One geometry: the ring's quad, then the fill's disc 0.004 above it (the old meshes' heights), so every instance draws
  its ring and then its fill, as the two meshes did.
- One atlas of the same canvases, drawn in at their own pixels (`circleTel` hit/soak 256 px on top, `fillDisc` hit/soak
  128 px under), sampled cell for cell. Per instance: kind, the ring's pulsing opacity (same formula), and the fill's size
  as a share of the ring's. The ring keeps its 1.25 colour lift, the fill none, as before.
- Order: instances are sorted far to near by three's own transparent sort depth (clip-space z of the centre, as
  `WebGLRenderer.projectObject`). The old meshes were sorted one by one among the other floor marks at `renderOrder` 2
  (hero rings and outlines, foe feet, ghost and safe rings), so a ring nearer the camera than the heroes' rings lay over
  them and a farther one under. To keep that, rings are cut into runs between those marks' sort depths, one batch per run,
  each sorting at its first ring's depth. A first try with a single batch put the heroes' green rings over the Rivets rings
  under them; with runs that is back as on main.
- Cones and foe swings keep their own meshes (`tel()`), and so would round telegraphs past 64 at once.

Cost: 1-3 draws for any number of round telegraphs (one per run), instead of 2 each.

## Draws (`hd2d.stats().calls`)

| Scene | main | this branch |
| --- | --- | --- |
| Pressworks, Cousin Stamp, 4 heroes, 430x932: walking / first wind-up (13 telegraphs) / 0.5 s on (10) | 80 / 107 / 100 | 80 / 85 / 83 |
| same at 320x568 | 78 / 105 / 99 | 78 / 83 / 82 |
| same, solo, 430x932 (9 / 6 telegraphs) | 68 / 83 / 75 | 68 / 73 / 70 |
| Ashvents, Cousin Fork, 4 heroes, 430x932 (cousins48/shots.cjs): walk / wind / atk | 76 / 76 / 81 | 76 / 76 / 79 |

Re-measured after #1013 (hero shadows and outlines batched) landed on main and was merged into this branch:

| Scene | main (with #1013) | this branch |
| --- | --- | --- |
| Pressworks, 4 heroes, 430x932: walk / wind-up / 0.5 s on | 73 / 100 / 93 | 73 / **78** / 76 |
| same at 320x568 | 71 / 98 / 92 | 71 / **76** / 75 |

## Look

Each `party-*-before-after-diff.jpg` is main | this branch | difference (magenta = a pixel that moved by more than 8 of
255), with both builds' three uuid maker swapped to a seeded generator (see kiln-room-draws/README.md; the function is
the one that starts `{const e=Math.random()*4294967295|0`). Two runs of main against each other differ by 165 / 467 /
2,928 pixels (walk / wind / wind-late; the GPU emulator is not quite deterministic); main against this branch by 412 /
5,740 / 7,168. On main with #1013 the same check gives 1,104 / 3,419 / 1,202 (main twice) and 1,482 / 1,439 / 4,357
(this branch twice) against 647 / 9,188 / 11,765 (main against this branch): the extra is the fill fix below plus the
Stamp reticle's pulse, which follows the page's real clock (`stampMark`'s `now`), so it differs run to run in any build.

The one real difference is in `fill-on-raised-tiles-before-after.jpg`: on main the fill had no polygon offset (only the
ring did), so where a floor tile stands a little proud the fill was cut off in square chunks. In one batch the fill shares
the ring's offset, so those chunks now show the fill like the rest of the ring. Everything else in the diffs is a few
edge pixels.

## Sim

The sim at each shot (tick, rng state, every live foe and hero position and health, every telegraph) is dumped next to
the screenshot (`*.sim.json`); main and this branch are byte-identical at all three moments. Nothing in `sim/` changed.

`node docs/art/pressworks-draws/shots.cjs <dist> <out> <tag>` (env VW/VH, DSF, PARTY=0 for solo).
