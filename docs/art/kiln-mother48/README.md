# The Kiln Mother as pixel art (HD-2D, 30 Nov)

`client/hd2d/bosses48.ts` draws her on the heroes' texel (FOE_PX 0.024), 96x89 canvas, palette-only: a dark brick
beehive kiln for a body with a grated furnace mouth, a clay matron's head in an ash-grey headscarf, two chimney stacks
at her shoulders, a scorched apron with clay handprints, and a kiln peel for her Swipe. Frames walk 0-3 (heavy sway),
`wind` (peel hauled back, mouth roaring; shown through every cast bar) and `atk` (peel swept through).

Renderer: `bossSets()` merges into `PIX`. Pixel foes now also show `atk` and lunge when a cast goes off (the bar ends
without a stun): she has no touch blow and her casts never reset touchCd/abilityT, so `atk` never showed before.

- `frames.jpg`: contact sheet (`ZOOM=4 node tools/foeframes.cjs out.png kilnMother`).
- `before-after-phone.jpg`: 430x932, main walk + wind, then this branch walk, wind, atk (the atk crop is a later cast).
- `phone-atk.jpg`, `party-320x568.jpg`.

Draws before = after: solo 430x932 78 / 79 (wind); 4 heroes 320x568 89 / 89 / 85-88.

`shots.cjs <dist> <outDir> <tag>` (env VW/VH, DSF, PARTY=1): boss route, hero 75 units south of her, world stepped by
hand; the atk shot renders the cast bar, steps to its end, renders, then steps 4 ticks.
