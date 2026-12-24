# Swings, the chimney's top and the cones (batch 18 rows 10 and 11, 24 Dec 2026)

![Each blow before and after](before-after.jpg)
![The two props before and after](props.jpg)

Clips in a Kiln fight, before on the left: [Cutwick](cutwick.gif), [Bulwark](bulwark.gif).

All three testers of step 7 called the melee swoosh a flat pale crescent bigger than the hero, and the Flue's chimney lid a near-black box. One called the Ashvents' cones smooth, and two said the props hide friends.

| What | Was | Now |
|---|---|---|
| The pale crescent | drawn by the artist into the Cutwick's own blow frame (134 px across; he is about 50), so no change to our effect could remove it. The Bulwark's had a grey scribble | both taken out of the frames; the Cutwick lunges with his blade out in front |
| The light of a blow | one smooth washed-out arc for everyone, often hidden behind the foe it hit | whole pixels, white-hot front, colour behind it, a tail that breaks into streaks, drawn over the foe it cuts |
| Cutwick | pale pink | two thin pink cuts, a pair of shears |
| Bulwark | pale grey | one broad gold sweep throwing sparks off its rim |
| Foes | see-through red | solid red, still as wide as the reach that hit you |
| Execution, Rim Smash | flat crescents in the ability's frames | the same light as the blows |
| Flue chimney, stack folded away | a plain dark lid | an open flue: a rim of sooty bricks, the lining going down, an iron grate with a bar rusted through |
| Ashvents cones | smooth sides with yellow sticks | ragged clinker ledges, rubble at the foot, sulphur running down in lumps |
| Friends behind a prop | hidden (only your hero, the boss and the framed foe had a window) | the three friends nearest you get a window too |

- **Code.** `client/hd2d/smears.ts` (all blows, one draw as before; `SMEARS` holds each kind's colours, size and time). `tools/kit/heromoves.py` makes the cleaned `strike0` and the ability strokes; its frames win over the pack's in `kitkiln.ts`. `landmarks.ts` `flueChimney`, `ventStacks`. `seethrough.ts` `SEE_FRIENDS`.
- **Gotchas.** Look in a sprite's own frames before changing an effect. The Flue room's lamp hangs right over the chimney, so its top bricks are painted very dark, and anything flat laid across the opening shines like a plate. A friend right in front of a cone can still open part of it.
- **Seen, not new.** `tools/bosshidden17s11k.cjs` fails on the Ashvents boss room with and without this change (the cones hide the floor round the boss at 8 of 121 spots; the Flue passes).
- **Not touched.** The hero models (parked) and other foes without a window of their own.
- **Check.** `npm run build && node tools/swing18s11.cjs <out>` (blows frame by frame, both props, draws, shader errors), `node tools/heromoves.cjs <out>` (clips), `tests/smears.test.ts`.
