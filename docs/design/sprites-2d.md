# The old 2D sprite code: keep it, remove it, or decide later

*Batch 12 step 8 (roadmap G5), 17 Dec 2026. Plan only: nothing is removed until Steve answers.*

## What it is

`client/textures.ts` is 6,079 lines that draw every picture of the 2D look in code (about 160 texture keys: heroes, foes, bosses, floors, vents, props, effects). It is the **2D look**, which players can pick in Settings as "2D (saves battery)". The game also falls back to it when a device has no WebGL or `hd2d.js` fails to load. Since batch 9 step 3 the pictures draw only when first asked for, so a fresh save draws 18 of them before play (about 0.1 s) and the rest in idle time.

Size: about 193 KB minified, **about 52 KB gzipped, 6.6% of the 782 KB gzipped page** (esbuild of `client/textures.ts` on main 987dbc0).

## What still uses it

**The 3D look still shows some of its pictures.** That matters most: deleting the file would break 3D, not only the 2D look. In a probe, the 3D build played each of the 12 places for 90 s at 4x speed (seed 7, one class each, invulnerable bot). It logged every texture the floor bridge put on the 3D floor and every 2D sheet the 3D view asked for. These textures.ts pictures showed up in 3D:

| Where | Pictures from textures.ts seen in 3D |
|---|---|
| Floor tells, all 12 places | each place's vents (`kilnVent`, `vent`, `steamVent`, `forgeVent`, `fumaroleVent`, `pressVent`, `slagVent`, `emberVent`, `tuyereVent`, `ashVent`) |
| Floor tells, by place | Kiln `lavaTile`; Glarewell `pillar`; Coldmarrow `coalLight`, `driftEmber`; Wrackline `raft`, `raftRim`, `drain`; Crucible `burn` |
| Foes standing in 3D | The Taster (`ashmaw`, a Kiln rare) and Slaglings (`slagling`, Crucible raid): neither has a 48 px set yet. (`kilnBellows` was asked for too, but the 3D bellows hides it.) |
| Hub | The world boss card's portrait (`drawWorldBossPortrait`) |

**Ported since (batch 13 step 6, 18 Dec 2026):** the vents (6a, `client/ventart.ts`) and the floor tells by place, `lavaTile`, `pillar`, `coalLight`, `driftEmber`, `raft`, `raftRim`, `drain` and `burn` (6b, `client/floorart.ts`), now have 3D pixel art of their own; the 2D look keeps the textures.ts pictures. 6c: the Taster and the Slaglings have 48 px sets (`client/hd2d/taster48.ts`, `client/hd2d/slagling48.ts`), and with the 3D look on, the hub's world boss card draws the boss's own 3D pixel set (`client/hd2d/portrait.ts`, through the loaded renderer; blank until the 3D file is in, the old portrait if it fails to load). With that, none of the pictures in the table above is shown in the 3D look any more (the hidden `kilnBellows` sheet is still asked for and never seen). Shots: project files `horders/design/batch13-step6c/`.

That is about 21 of the roughly 160 keys. A 90 s sample doesn't reach every room or tell, so the real list may be longer. Probe script, log and results: project files `horders/design/batch12-step8/`.

**Only the 2D look uses the rest:**
- Players who pick 2D in Settings, devices with no WebGL, and a failed `hd2d.js` load.
- `?flat=1`, the QA debug view. It keeps the texture keys but draws flat shapes instead of the art (`client/flatart.ts`), so it keeps working when the art goes.
- 24 tools open the game with `?hd2d=0` because 3D runs 8-10x slower in a cloud container. Among them: `openingcheck.cjs`, which CI runs; `firsthour.cjs`; `quickreal.cjs`; and `playdriver.cjs --2d`, which the AI player panel uses. So the panel judges the 2D art, not the 3D look players see.

**How often it changes:** 3 art PRs touched it in December (#1060, #1064, #1222; +57 lines in all). Most new art since 1 Dec has been made for 3D only (48 px sets, `propart.ts`).

## The three choices

| | A. Remove it now | B. Keep it as the low-power look | C. Decide after the closed test (recommended) |
|---|---|---|---|
| Work | About 5-7 agent days (judgment): draw the ~21 pictures 3D uses as pixel art (2-3 days); swap the other draw functions for flat shapes, as flatart.ts plans (0.5 day); remove the 2D Settings choice and the 2D-only scene code, and add a "this phone can't run 3D" screen (1-2 days); move the 24 tools and the panel to `?flat=1` and fix checks that read pictures (1 day) | Nothing now. New foes and floor tells still need a 2D picture, a few lines each | Now, about 1 day: port only the pictures the 3D look still borrows (or log them as a fix step), so 3D owns its art. Nothing else changes until the closed test ends |
| Saves | About 52 KB gzipped (6.6%) of download, one art set to keep in step, gates.md row passes | Nothing | Nothing until the decision; then A's savings if the data says remove |
| Lost | The 2D look for players; the fallback when WebGL is missing or hd2d.js fails; a fast browser run with real art for QA and the panel (flat shapes only, or 3D at 8-10x slower) | A Checkpoint 5 gate stays failed; the panel keeps judging a look most players don't see | A few weeks with the gate failed |
| Risk to weak phones | A phone too slow for Graphics: Light has nothing lower. Light is the low-power 3D mode (no tilt-shift, bloom, rim light or moving shadows, 1x scale; Light draws 35 calls per frame at the median vs 63 on Full, `lightcheck.cjs`), and Auto drops to it by itself. It has never been timed on a real low-end Android | None | None until the decision, which then rests on real phones |

**Why C:** the closed test tells us what we're guessing at now. `app_open` already logs `renderer: '3d' | '2d'` (client/telemetry.ts), so we will see how many testers play in 2D. The 12+ Android testers will show whether Light holds up on weak phones. A rule we can apply then: **remove the 2D look if under 2% of test sessions use it and no tester's phone is too slow on Light; otherwise keep it as the low-power look.** The 2% figure is a judgment call that Steve can change. Either way, the 3D look should stop borrowing 2D pictures now. That work is needed under all three choices.

**The one question for Steve:** remove the old 2D sprite code now, keep it as the low-power look, or decide after the closed test?
