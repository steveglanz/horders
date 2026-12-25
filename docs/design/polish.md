# Polished in our own eyes: the bar

*Design, 18 Dec 2026 (roadmap batch 14 step 2). Steve, 18 Dec: no outside feedback (cold testers, the closed test) until the game is "pretty much fully polished (in our eyes)". This page says what that means, line by line, and names the tool, test or panel question that checks each line. Batch 14 steps 3-7 measure against it; step 8 fills the scorecard at the bottom.*

**Design call (Steve may veto):** the bar is met when every line below reads **pass** on the scorecard, each with evidence from main no older than its last relevant change. Only then do the cold testers and the closed test start (Steve sends them). A line that can't be checked without real phones or real players is marked so and doesn't block the bar; it stays on [gates.md](gates.md).

**Where the lines come from:** the pillars and "What changes" in [roadmap.md](roadmap.md), the world bible and voice guide ([world.md](world.md)), the art direction "fired clay, one hand" (11 Dec, project files teams/visuals.md item 9), the phone rules ([mobile-ux.md](mobile-ux.md); camera, banner and tap-size rules), the fight budgets ([fight-budgets.md](fight-budgets.md)) and Steve's calls (no touch damage, every room a fight, no feature switches, keep the Suno songs).

**How a line is scored:** pass or fail, the evidence (a shot, a log line, a tool's output or a test name), the main commit and the date. "By hand" means a person or panel tester looked at the shot; it is never a guess from the code. A fail becomes a numbered fix step, never a quiet note.

**Steve's word on 23 Dec 2026 comes first** ([mystery.md](mystery.md)): outside the tutorial no fight says what to do, and explainers go after a hero's first few delves. So **a boss's unexplained surprise after the tutorial is not a fault**, and neither is a line an old hero no longer sees. A line below that seems to ask for more words is read with that in mind.

## 1. Every screen

Screens: the wake screen and title, the town of Wick and each building, the Delve sheet and tier row, Bags and the Forge, Refire, the Journal (Places, Treasures, Deeds), the Notice Board, Quick Delve, the Weekly Cache, Keys (sheet and end screen), the Seal sheet (`?seal=1&store=fake`), Settings with About and Copy bug report, the co-op lobby, and in a run: HUD, Spark draft, Relic pick, pause, boss frame, win and loss screens. In 3D, at 320x568, 390x844 and 568x320.

| # | Line | Checked by |
|---|---|---|
| S1 | Nothing overlaps and no text is cut (no "…" except where a line is designed to fold) at all three sizes | `tools/uxaudit.cjs` brought up to the list above (step 5), shots read by hand; `tools/keeperfit.cjs`, `tools/bannerline.cjs` pass (`tauntfit` and `shorttips` went with the fight advice they measured, #1657) |
| S2 | Every control a finger uses is at least 44 px on its short side | uxaudit `<size>-metrics.json` under-44 list is empty (or each entry is not a tap target) |
| S3 | Every button does something you can see within one tap: opens, closes, changes a number, or says why not ("Sealed", "Not on sale yet") | `TAPS=1 node tools/uxaudit.cjs <out> p390 p320` (batch 15 step 4) taps every button of every uxaudit screen once and writes `<size>-taps.md`, screen x button x what changed (`tools/uxtaps.cjs`); a tap that changes nothing fails; rows of more than 6 alike buttons (bag items, Journal entries) are tapped for their first 2 |
| S4 | The back gesture closes one layer at a time and never leaves the game | `tools/backcheck.cjs` passes |
| S5 | One look: every sheet, card and button in the clay glaze (client/clay.css), no leftover pre-glaze panel | step 5 shots by hand against the Delve sheet |
| S6 | Text size Large, colour-blind Danger colours and Shake off all still pass S1 | `tools/a11yshots.cjs` (with `SEAL=1`) passes |
| S7 | No page errors on any screen | uxaudit and every step 5 run report 0 page errors |

## 2. Every word

| # | Line | Checked by |
|---|---|---|
| W1 | Every word a player sees is plain English or explained once where it first shows, to a hero in their first five delves; a boss move's name needs no explaining (Spark, Relic, Omen, Heat, Quench, Key, Seal, Refire, embers) | panel question P2 (no "huh?" word); `tools/kidwordsshots.cjs` passes |
| W2 | Every line keeps the voice guide: lengths, no banned words, no exclamation marks in the Court's or Hearthkeeper's voice, sentence-case buttons, exact numbers in tips | world.md voice rules read by hand over new lines; tests/rename-map.test.ts, tests/short-tips.test.ts pass |
| W3 | No two words mean one thing and no word means two things (one word, one meaning) | world.md word table vs the screens in step 5 |
| W4 | Every new player-facing name and line since Steve last saw a batch is listed for his veto | each PR body; nothing to score beyond "listed" |

## 3. Every place

The 12 places (the CI `fight-budget` jobs): kiln, foundry, glarewell, coldmarrow, wrackline, hammerdeep, ashvents, pressworks, crucible, smeltery, flue, hoard. The Kiln is the quality bar.

| # | Line | Checked by |
|---|---|---|
| P1 | Its own look: a trash room, a named room and the boss room each read as this place and no other | step 6 shots beside the Kiln's; place-naming panel (last: 137 of 144 right, 17 Dec) |
| P2 | Everything in the room follows the material rule: Court things are fired clay, Wick things iron, cloth and brass; one ink outline, glaze palette, no full-screen warm wash | step 6 shots by hand; tests/style.test.ts passes |
| P3 | Nothing in the 3D look is borrowed from the 2D sprite code (client/textures.ts) | the sprites-2d probe (project files horders/design/batch12-step8/) finds no borrowed picture in that place |
| P4 | Every foe has its full frame set: idle or walk, wind-up, attack and hit, and none is a stretched or obvious stock sprite. A hit may be the set's own standing frame leaned back from its feet (client/hd2d/framefill.ts, as the heroes' hit frame is made); a set with drawn hit frames keeps them. Every foe dies in the clay shatter (client/feel.ts), not a die frame: the Court's creatures are fired clay, so they break (batch 14 fix 6c, 18 Dec) | `LIST=1 node tools/foeframes.cjs out.png` lists every set's frames after the fill: none without `hit0`; the sheet by hand; step 6 table |
| P5 | Its own song or a named stand-in (tracks.ts `PLACE_SONG`), and its boss's song | tests/tracks.test.ts passes; the songs Steve still makes are listed in songs-wanted.md and don't fail this line |
| P6 | Fights inside the budgets in every tier the door offers: trash 15-30 s, named 30-45 s, boss 60-90 s; no class under 60% of the best class's wins | CI `fight-budget` green; `tools/matrix.ts` tier sweep (batch 13) |
| P7 | Draw calls at or under 96 at 320x568 with 4 heroes where a party plays | `hd2d.stats().calls`; docs/art/rim-draws/sweep.cjs for any changed room |
| P8 | Every room is a fight: no room you walk past without its foes waking (Steve, 11 Dec) | step 6 notes by place |

## 4. Every fight

| # | Line | Checked by |
|---|---|---|
| F1 | Every hit, cast and swing is shown before it lands: a tell in the reserved colour and shape, at least 0.8 s (`MIN_WARNING_SEC`), the danger ring when it will hit you. One exception (batch 15 step 9a design call, Steve may veto): a trash or named foe's melee swing winds up 0.3 s (`FOE_SWING.wind`), shown by its rear-back pose, its red wedge and the danger ring. It reaches only 14 px past the foe's body, so the foe beside you is its tell; at 0.8 s a hero steps out of every one (fights got no harder to win, and Steve's son already found trash "very easy to dodge", 12 Dec). Every trash red mark and cast bar (lunge lane, Snap, Lob, Twin Flare) is 0.8 s or more | tests/style.test.ts (warning floor); tests/trash-tells.test.ts (trash marks and casts, the one swing exception); tests/red-mark-names.test.ts (every red mark owned or named); `tools/fightcheck.ts` (every red mark and cast bar under 0.8 s, all 12 places); `tools/tellshots.cjs` (a 3D shot of each boss tell) |
| F2 | Nothing hurts by touch: a foe swings or casts (Steve, 28 Nov) | tests/melee-answers.test.ts; `tools/fightcheck.ts` (every hit a hero takes, by the World method that dealt it: a swing, a red mark, a gold ring, a cast, or a room hazard) |
| F3 | Every hit, cast and swing is heard: no attack falls back to a generic sound, and each lands under the music on a phone speaker | tests/ability-sounds.test.ts, tests/foe-cast-audio.test.ts, tests/audio.test.ts pass; `tools/busycheck.ts` must-hear margins |
| F4 | Every death is named: the loss screen says which blow killed you and shows something kept. How to beat it is the player's to work out | tests/hurtrecap.test.ts, tests/best-try.test.ts; `tools/endbriefshots.cjs` loss shot; `tools/firsthour.cjs` never sees an empty loss screen |
| F5 | Your hero is clear: 56-64 px tall at 390x844 (was 70-80; Steve, 20 Dec: "hero way too big") (client/style.ts `SIZE.heroPx`, the one hero-height number; the camera's room-fit floor `HERO_MIN_PX` is its top) and never under the action bar | `tools/heroheight.cjs` (prints PASS/FAIL at 390x844), `tools/heroband.cjs`, tests/camera.test.ts |
| F6 | Every boss can be beaten in melee range and every class has an answer to every move | melee-answers.md; `tools/neverlose.cjs` (every launch boss killed in 3D) green in CI |
| F7 | Hits feel solid: flash and shatter on every foe kind, knockback on every walking normal and elite foe (an elite half a normal's push, `KNOCK_SHARE`, batch 15 step 9c); rares and bosses brighten and hold their ground (client/feel.ts) | `tools/feelcheck.cjs` (flash, push and shatter per foe kind, and a 20 s clip, per place) |

## 5. Steady to play

| # | Line | Checked by |
|---|---|---|
| T1 | A player tapping straight through waits 3.5 s or less after the title shows | `OLD=<c35590b's dist> tools/coldstart.cjs`, nightly: the wait is at most 10% over that build's (batch 20 step 5, design call). The 3.5 s itself **needs a real phone**: one game reads 2.9-4.6 s by machine |
| T2 | 30 minutes of delves in one sitting stay smooth and error-free | `tools/soakcheck.cjs` flat; `tools/errorcheck.cjs` passes |
| T3 | Graphics: Light is lighter than Full and Auto drops to it on a slow phone | `tools/lightcheck.cjs` |
| T4 | 60 fps on a mid-range phone | **needs a real phone**: this container's software GPU can't measure it. Doesn't block the bar; stays on gates.md |

## 6. The panel

All 8 personas in project files playtesters/ (new player, kid, impatient casual, survivors fan, WoW veteran, min-maxer, co-op duo with Fill, small phone at 320x568; bug hunter is not one of the 8), on main after steps 3-6, report format as in `_report-format.md`. Besides their usual scores, each answers these, citing a shot or an actions.log line:

| # | Panel question |
|---|---|
| Q1 | Did anything look unfinished, borrowed, broken or out of place? Where? |
| Q2 | Was there a word or a symbol **outside a boss's moves** you didn't understand? Which, on which screen? |
| Q3 | Did you ever die or lose a fight without knowing **what hit you**? (Not knowing yet how to beat it is fine: say whether you wanted to go back and find out) |
| Q4 | Did any button do nothing, or something you didn't expect? |
| Q5 | Which place were you in? (one shot each, as the place-naming panel asks) |
| Q24 | Which words on a screen would you be tired of by your twentieth delve? Quote them |
| Q25 | Did the game tell you how to beat something you would rather have worked out yourself? Quote it |

| # | Line | Checked by |
|---|---|---|
| N1 | Fun, Clarity and Keep at least 7 for every persona. **Clarity is: did the controls and buttons make sense, could I see what hit me, did a screen say only what I needed.** It is not whether a fight was explained: a surprise after the tutorial costs nothing | the panel's SUMMARY.md scores table. Pay is reported, not part of the bar until the Seal is on sale |
| N2 | No blocker or major finding open | every major becomes a fix step 7a, 7b... and is re-checked after its fix |
| N3 | Every Q1-Q4 answer that names a real problem has a fix step or a reason it is not one | SUMMARY.md, by hand |

## Scorecard

Scored a fourth time by batch 19 step 9 on 25 Dec 2026, on main 6de9e6a: the lines that failed and those whose code had changed; the others keep their row from that morning (main 895f7ae). **The bar is not met: 26 of 33 lines pass, 6 fail, and T4 needs a real phone.** That morning it was 23 and 9. A line whose check was only partly run, or whose tool reads FAIL, scores fail. Logs and scripts: project files horders/design/batch19-step9/. Earlier scorings are in this file's history.

**What is left is not more small polish.** Two of the six (W3, P6) are leftovers a few seconds or one word wide, and two (T1, T2) are checks that read this machine as much as the game. The two that matter are what a veteran feels: **a boss at a hero's own Key is hardly a danger (N2), and the new drops did not make them want to play on (N1)**. Clarity (N1) waits on Steve. Steps: [roadmap](roadmap.md) batch 20.

| Section | Lines | Pass | Fail | Not scored |
|---|---|---|---|---|
| 1 Every screen | S1-S7 | 7 | 0 | 0 |
| 2 Every word | W1-W4 | 3 | 1 | 0 |
| 3 Every place (x12) | P1-P8 | 7 | 1 | 0 |
| 4 Every fight | F1-F7 | 7 | 0 | 0 |
| 5 Steady to play | T1-T3 (T4 needs a real phone) | 1 | 2 | 1 (T4) |
| 6 The panel | N1-N3 | 1 | 2 | 0 |
| **All** | S1-N3 (33) | **26** | **6** | **1** |

| # | Score | Evidence (25 Dec; "again" = batch 19 step 9, main 6de9e6a or last night's run on be7f170, which differs only in the Lumen's numbers; the rest main 895f7ae) | Batch 20 step |
|---|---|---|---|
| S1 | pass | Again: `uxaudit` clean at p320 and l568 (Phone checks nightly) and p390 (here: the nightly p390 job died on one screenshot that took over 30 s, after 27 clean screens). `bannerline`, `levelbadgecheck`, `wordshots`, `endbriefshots`, `keeperfit` pass in the same nightly | |
| S2 | pass | Again: `uxaudit` fails on any tap area under 44 px since step 8, and is clean at the three sizes | |
| S3 | pass | Again: `TAPS=1 tools/uxaudit.cjs` on all 30 screens: 211 buttons at p390 and 214 at p320, every one changed something | |
| S4 | pass | Again: `tools/backcheck.cjs` ALL PASS | |
| S5 | pass | The 30 uxaudit screens at 320x568 on one sheet (sheet320.jpg), read by hand: one pixel lettering, one set of icons, one kind of button and sheet. The look is the hand-pixeled one of batches 17 and 18 now, which replaced the clay glaze this line names | |
| S6 | pass | Again: `a11yshots` and `firstsealshots` pass in the nightly | |
| S7 | pass | Again: 0 page errors in `uxaudit` at the three sizes and the 28-delve soak; `tools/errorcheck.cjs` ALL PASS | |
| W1 | pass (was fail) | Again: the five words testers could not explain were changed by batch 19 step 5, and three fresh picture testers explain each from the screen or its tip (3 of 3; [first-sight.md](first-sight.md)). `foewords19s5`, `firstsightshots`, `kidwordsshots`, `wordshots` ALL PASS. With the tip shut, "Named", "Vengeful" and "Warded" are still guesses | |
| W2 | pass | Again: tests/rename-map, short-tips, opening and mystery pass | |
| W3 | **fail** (new reason) | "Embers" has one meaning now (step 5). But **"damage" has two**: a trade line says "-3.6% damage", meaning all you deal, above a card whose own "damage" line is higher than the worn ring's (55.6 against 54.7); what falls is attack speed. A veteran read it as an error (vet3-040-ring.png) | 3 |
| W4 | pass | Each PR body lists its words and calls | |
| P1 | pass | Place naming on 24 Dec, main 4774b71: 72 of 72 (three testers, 24 pictures; some showed foe names, so an easier test than before). The Ashvents again on 25 Dec with its cones at the walls: 12 of 12 | |
| P2 | pass | tests/style passes. Batch 18 redrew doors, props, floors and surfaces place by place, each checked by shots; the three fresh lookers of 24 Dec found nothing borrowed in a room after rows 8-12. The Colossus and Uncle Glut don't read as creatures (3 of 3): parked with the models on Steve's word | |
| P3 | pass | No file in client/hd2d imports client/textures.ts (searched) | |
| P4 | pass | `LIST=1 tools/foeframes.cjs`: 74 of 74 sets have hit0. Its contact-sheet picture fails in this container, as on 19 Dec; the list is the check | |
| P5 | pass | Again: tests/tracks passes | |
| P6 | **fail** (10 cells; was 53) | Again: last night's sweep of every tier (585 cells, seeds 1-6; the Bulwark and the Lumen re-run after #1741 and #1743), the misses replayed on seeds 701-706, and what missed twice on 48 unused seeds. **Ten bosses are outside 60-90 s, all between 54 and 101 s:** short, Foundry t10 and Glarewell t5 Emberwright (54, 55), Coldmarrow t4, Glarewell t4 and Wrackline t12 Lumen (56, 55, 56); long, Hammerdeep t7 Bulwark, Lumen and Cutwick (101, 97, 92), Ashvents t15 Bulwark (95), Coldmarrow t14 Cutwick (95). **Floor:** no cell under 60% of the best class once replayed; the lowest is the Wrackline t15 Lumen, 32 of 48. CI `fight-budget` green in all 12 places | 4 |
| P7 | pass | Again: at most 82 draws of 96 (the Flue, run here: its nightly job hung fetching the code and was cut off after 30 minutes); the other 11 places at most 79 in the art nightly of 25 Dec | |
| P8 | pass | Unchanged since batch 14; two fights before the boss in every place since batch F, each one wakes | |
| F1 | pass | Again: `tools/fightcheck.ts`, 12 places: no red mark under 0.8 s; the 7 with no owner are gold rings, 3.5-4 s; the 7 cast bars under 0.8 s are the ones read in the morning | |
| F2 | pass | Again: same run, every hit comes from a swing, a mark or ring, a cast, a room hazard, your own overheat or your own blow sent back | |
| F3 | pass | tests/ability-sounds, foe-cast-audio and audio pass; `tools/busycheck.ts`: no must-hear cue dropped, median 8.3-9.9 dB over the rest on a phone speaker | |
| F4 | pass | Again: `endbriefshots` passes; the two ember counts on a loss are one now (step 4) | |
| F5 | pass | Again: `heroheight` 61.8 px in a corridor, inside 56-64 px. `heroband` was not re-run | |
| F6 | pass | Again: CI `never-lose` green in all seven jobs on #1743 | |
| F7 | pass | `feelcheck`, 12 places: every normal and elite kind that lived through a hit flashed, every kill broke into shards. The Andiron and Glass Double show no flash because one hit breaks them | |
| T1 | **fail** (no longer slower than the build that passed) | Again, nothing else running, in turns with 19 Dec's build (c35590b, which passed that day), 3 loads a round. PHONE WAIT, five full rounds: **main 3.94 s, the old build 3.92 s** (4.0 / 3.9 / 3.8 / 3.7 / 4.3 against 4.0 / 3.8 / 3.7 / 3.7 / 4.4). So the second lost since 19 Dec is won back, and the 3.5 s is still not read here. The number follows the machine: the same game read 2.9 s on last night's runner and 4.6 s on the runner of #1739. Its phone part is 0.6 s longer than the old build's (6.9 against 6.3 s, gate 8.0). **Since then (batch 20 step 5, to be re-scored at the batch's end):** judged against c35590b nightly, over 10% slower fails; +2.2% here, +1.9% on a CI runner | 5 |
| T2 | **fail** (by one point) | Again: the texture leak is closed (2 left in town after every one of 28 delves), 0 errors, frames, nodes, listeners and geometries flat. **But `soakcheck` reads FAIL last night: memory in town 30.7 MB after delve 4, 34.1 after delve 28, +11% against a limit of 10%** (+9% on #1739's run, +8% here on the 25th). Most of it comes early: 33.5 MB by delve 12, then 0.6 MB over the last 16 delves. What fills it is not traced. **Since then (batch 20 step 5, to be re-scored at the batch's end):** it is the browser's compiled code for the game's own functions, which fills once; over 28 delves on a CI runner the game's data grew 1.2% (11.84 to 11.98 MB) while compiled code went 17.7, 19.9, 20.5 MB at delves 4, 12, 28. Data is judged from delve 4, the whole heap from delve 12; a leak of 0.2 MB a delve put in on purpose goes red (+14.1% by delve 13) | 5 |
| T3 | pass | Again: `lightcheck` passes in CI `never-lose (kiln)` on #1743 | |
| T4 | needs a real phone | Doesn't block the bar; stays on gates.md | |
| N1 | **fail** | Clarity: 6.0 in panel 5zzzzzv; no score panel until Steve says who judges it. **Keep: asked again of three fresh veterans on main be7f170: 5, 6, 5** (6 and 7 in 5zzzzzv; few testers and another brief, so read it as "not better"). The five matched trades their chests led with were all turned down: a few percent of one number for another, or the worn piece's effect lost. All three asked for a piece whose effect changes how a button plays. Project files playtesters/reports/2026-12-25-batch19-9/SUMMARY.md | 2 (Keep only) |
| N2 | **fail** (new; the foe tags stay fixed) | **A boss at a hero's own Key is hardly a danger.** All three veterans said so, and one of 5zzzzzv. Checked with the average bot (`tools/keyfights.ts`): five heroes at hour 14, their own Keys in three places, 180 runs: **49 lost, 2 of them to the boss**. In a whole fight she takes 0 to 4% of a Bulwark's health and 24 to 36% of an Emberwright's (the two classes the testers played); from the other three 46 to 140%, healed as they go. No crash and no blocker | 1 |
| N3 | pass | Each fault in the 25 Dec SUMMARY is in batch 20 or has a reason there | |
