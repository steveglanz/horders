# Grandmother Slag as pixel art (HD-2D, 30 Nov)

`client/hd2d/slag48.ts` draws the Crucible's raid boss (id `grandmotherSlag`, texture key `slagCroneRaid`) on the
heroes' texel (FOE_PX 0.024), palette-only (MASTER). Her own file so parallel boss passes don't edit one list;
`slagSets()` merges into the renderer's `PIX` after `uncleSets()`, and into tools/foeframes.cjs. 140x146 canvas.

World.md: the matriarch who hoarded the first fire and never let go of anything; slow, certain, bored. So a tall,
hunched clay crone whose skirts have cooled to slag: a wide bell of dark crust plates, most seams cooled black, the
lower ones still glowing and dripping at the hem. Soot-wool shawl with a fringe over a hump, a long pale clay face with
heavy bored lids, hooked nose and a thin down-turned mouth, bone-white hair in a pinned bun, a crown of cooled slag
spikes with molten tips. On a chain at her chest the first fire, white-hot in an iron cage. Her near hand leans on the
great ladle like a walking staff, its bowl brimming; a ring of old keys at her belt; the far hand a gnarled claw.

Frames: walk 0-3 (slow glide: the hem drags, seams pulse, drips run), `wind` (Ladle Pour's cast bar and her tank
swing's wind-up: ladle hauled overhead, brimming and spilling, eyes open), `atk` (a cast going off or the swing
landing: ladle tipped forward, a molten stream to the floor).

Contrast: the Crucible floor tile (#8a6458) is the same value as the middle clay steps, so her bulk is near-black crust
and soot wool, and her face, hands and hair use only the pale clay and bone steps. The old 2D sheet was a brown cloak
with a red lining that sat closer to the floor's value.

- `frames.jpg`: contact sheet (`ZOOM=4 FLOOR=#8a6458 node tools/foeframes.cjs out.png slagCroneRaid`).
- `before-after-phone.jpg`: 430x932 with 4 heroes, top row main (old 192 raid sheet), bottom row this branch: walk,
  wind, blow.
- `party-430x932-atk.jpg`, `party-320x568-wind.jpg`: this branch, whole screen.

Draws before = after: 430x932 82 / 84 / 100; 320x568 80 / 82 / 99. The blow moment is over the 96 bar on main too
(not caused by this art; the pour's ground effects plus 4 heroes), worth a look by whoever owns the Crucible's effects.

Found: she has a tank swing (FOE_SWING) that winds up the moment Ladle Pour ends, so the swing's wind frame hides the
pour's blow frame; the swing's own blow shows when it lands (shots.cjs catches that).

`shots.cjs <dist> <outDir> <tag>` (env VW/VH, DSF) = uncle-glut48's at crucible t9, route `grandmotherSlag`, 4 heroes.
