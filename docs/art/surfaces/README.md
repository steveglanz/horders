# Surfaces, smoke and soft light (batch 18 step 3, 24 Dec 2026)

![Before and after](before-after.jpg)

The 23 Dec audit found shapes with no pixel surface, smoke like smooth balls, and light shafts that ended in a hard rounded edge.

| What | Was | Now |
|---|---|---|
| Ashvents rocks | smooth pink balls. The audit took them for smoke; they are the pumice room's boulders | broken, pitted grey rock with small pieces at its foot |
| Smoke and steam (Ashvents, Foundry, Hammerdeep, Kiln) | a blurred dot that popped in and out | a puff in three flat tones on the sprites' pixels, thinning away in steps |
| Smeltery legs | flat brown faces | wide iron sheets with seams, rivets and rust |
| Crucible pot | flat triangles | cast iron; the slag is a knobbly crust |
| Vent stacks, Flue chimney | flat colour | the iron and stone grain |
| Raised discs and corner blocks in map rooms | one blank grey | the place's own wall stone, darkened |
| Boss room light shafts | brightest at the floor, cut off there | gone a tenth of the way above the floor, sides fade too |
| Boss room mist | a blurred white dot stretched wide | four flat strengths, dithered |
| Other room props | parts in flat colour | flecks and worn patches |

- **Code.** `client/hd2d/puffs.ts` (puffs, mist, shafts); `solidgeo.ts`: `surfaced()` gives a landmark's parts their grain (4 slag, 5 iron plate are new), `pixelSkin()` does the room props.
- **Gotchas.** Three sizes `Points` as if the view were 90 degrees tall, so `puffSize()` corrects for our 30. Small iron plates read as the Kiln's brick; keep them wide. Noise per triangle (`jit`) draws the triangles on a wide part, so `surfaced()` keeps it low.
- **Check.** `npm run build && node tools/surfaces18s3.cjs <out>`: pictures, draws and shader errors (most 69 of 96 at 390x844, same as before). `tests/puffs.test.ts`.
