# Polished in our own eyes: the bar

*Design, 18 Dec 2026 (roadmap batch 14 step 2). Steve, 18 Dec: no outside feedback (cold testers, the closed test) until the game is "pretty much fully polished (in our eyes)". This page says what that means, line by line, and names the tool, test or panel question that checks each line. Batch 14 steps 3-7 measure against it; step 8 fills the scorecard at the bottom.*

**Design call (Steve may veto):** the bar is met when every line below reads **pass** on the scorecard, each with evidence from main no older than its last relevant change. Only then do the cold testers and the closed test start (Steve sends them). A line that can't be checked without real phones or real players is marked so and doesn't block the bar; it stays on [gates.md](gates.md).

**Where the lines come from:** the pillars and "What changes" in [roadmap.md](roadmap.md), the world bible and voice guide ([world.md](world.md)), the art direction "fired clay, one hand" (11 Dec, project files teams/visuals.md item 9), the phone rules ([mobile-ux.md](mobile-ux.md); camera, banner and tap-size rules), the fight budgets ([fight-budgets.md](fight-budgets.md)) and Steve's calls (no touch damage, every room a fight, no feature switches, keep the Suno songs).

**How a line is scored:** pass or fail, the evidence (a shot, a log line, a tool's output or a test name), the main commit and the date. "By hand" means a person or panel tester looked at the shot; it is never a guess from the code. A fail becomes a numbered fix step, never a quiet note.

## 1. Every screen

Screens: the wake screen and title, the town of Wick and each building, the Delve sheet and tier row, Bags and the Forge, Refire, the Journal (Places, Treasures, Deeds), the Notice Board, Quick Delve, the Weekly Cache, Keys (sheet and end screen), the Seal sheet (`?seal=1&store=fake`), Settings with About and Copy bug report, the co-op lobby, and in a run: HUD, Spark draft, Relic pick, pause, boss frame, win and loss screens. In 3D, at 320x568, 390x844 and 568x320.

| # | Line | Checked by |
|---|---|---|
| S1 | Nothing overlaps and no text is cut (no "…" except where a line is designed to fold) at all three sizes | `tools/uxaudit.cjs` brought up to the list above (step 5), shots read by hand; `tools/keeperfit.cjs`, `tools/tauntfit.cjs`, `tools/shorttips.cjs`, `tools/bannerline.cjs` all pass |
| S2 | Every control a finger uses is at least 44 px on its short side | uxaudit `<size>-metrics.json` under-44 list is empty (or each entry is not a tap target) |
| S3 | Every button does something you can see within one tap: opens, closes, changes a number, or says why not ("Sealed", "Not on sale yet") | `TAPS=1 node tools/uxaudit.cjs <out> p390 p320` (batch 15 step 4) taps every button of every uxaudit screen once and writes `<size>-taps.md`, screen x button x what changed (`tools/uxtaps.cjs`); a tap that changes nothing fails; rows of more than 6 alike buttons (bag items, Journal entries) are tapped for their first 2 |
| S4 | The back gesture closes one layer at a time and never leaves the game | `tools/backcheck.cjs` passes |
| S5 | One look: every sheet, card and button in the clay glaze (client/clay.css), no leftover pre-glaze panel | step 5 shots by hand against the Delve sheet |
| S6 | Text size Large, colour-blind Danger colours and Shake off all still pass S1 | `tools/a11yshots.cjs` (with `SEAL=1`) passes |
| S7 | No page errors on any screen | uxaudit and every step 5 run report 0 page errors |

## 2. Every word

| # | Line | Checked by |
|---|---|---|
| W1 | Every word a player sees is plain English or explained once where it first shows (Spark, Relic, Omen, Heat, Quench, Key, Seal, Refire, embers) | panel question P2 (no "huh?" word); `tools/kidwordsshots.cjs` passes |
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
| F4 | Every death is explained: the loss screen names the blow that killed you and shows something kept | tests/hurtrecap.test.ts, tests/best-try.test.ts; `tools/endbriefshots.cjs` loss shot; `tools/firsthour.cjs` never sees an empty loss screen |
| F5 | Your hero is big and clear: 70-80 px tall at 390x844 (client/style.ts `SIZE.heroPx`, the one hero-height number; the camera's room-fit floor `HERO_MIN_PX` is its top) and never under the action bar | `tools/heroheight.cjs` (prints PASS/FAIL at 390x844), `tools/heroband.cjs`, tests/camera.test.ts |
| F6 | Every boss can be beaten in melee range and every class has an answer to every move | melee-answers.md; `tools/neverlose.cjs` (every launch boss killed in 3D) green in CI |
| F7 | Hits feel solid: flash and shatter on every foe kind, knockback on every walking normal and elite foe (an elite half a normal's push, `KNOCK_SHARE`, batch 15 step 9c); rares and bosses brighten and hold their ground (client/feel.ts) | `tools/feelcheck.cjs` (flash, push and shatter per foe kind, and a 20 s clip, per place) |

## 5. Steady to play

| # | Line | Checked by |
|---|---|---|
| T1 | A player tapping straight through waits 3.5 s or less after the title shows | `tools/coldstart.cjs` (gates.md row; fails today at 3.5-4.2 s) |
| T2 | 30 minutes of delves in one sitting stay smooth and error-free | `tools/soakcheck.cjs` flat; `tools/errorcheck.cjs` passes |
| T3 | Graphics: Light is lighter than Full and Auto drops to it on a slow phone | `tools/lightcheck.cjs` |
| T4 | 60 fps on a mid-range phone | **needs a real phone**: this container's software GPU can't measure it. Doesn't block the bar; stays on gates.md |

## 6. The panel

All 8 personas in project files playtesters/ (new player, kid, impatient casual, survivors fan, WoW veteran, min-maxer, co-op duo with Fill, small phone at 320x568; bug hunter is not one of the 8), on main after steps 3-6, report format as in `_report-format.md`. Besides their usual scores, each answers these, citing a shot or an actions.log line:

| # | Panel question |
|---|---|
| Q1 | Did anything look unfinished, borrowed, broken or out of place? Where? |
| Q2 | Was there a word or a symbol you didn't understand? Which, on which screen? |
| Q3 | Did you ever die or lose a fight without knowing why? |
| Q4 | Did any button do nothing, or something you didn't expect? |
| Q5 | Which place were you in? (one shot each, as the place-naming panel asks) |

| # | Line | Checked by |
|---|---|---|
| N1 | Fun, Clarity and Keep at least 7 for every persona | the panel's SUMMARY.md scores table. Pay is reported, not part of the bar until the Seal is on sale |
| N2 | No blocker or major finding open | every major becomes a fix step 7a, 7b... and is re-checked after its fix |
| N3 | Every Q1-Q4 answer that names a real problem has a fix step or a reason it is not one | SUMMARY.md, by hand |

## Scorecard

Scored by batch 14 step 8 on 18 Dec 2026, on main 631fc45 (all of fixes 7a-7g in), with S1's town re-checked on c0651cb after #1388 (fixes 5a and 5b) and #1389 merged during the scoring. Logs, shots and the contact sheet are in project files horders/design/batch14-step8/. **The bar is not met: 16 of 33 lines pass, 16 fail, and T4 needs a real phone.** Every fail is a step of roadmap batch 15. A line whose check was only partly run is scored fail, not pass.

| Section | Lines | Pass | Fail | Not scored |
|---|---|---|---|---|
| 1 Every screen | S1-S7 | 4 | 3 | 0 |
| 2 Every word | W1-W4 | 1 | 3 | 0 |
| 3 Every place (x12) | P1-P8 | 6 | 2 | 0 |
| 4 Every fight | F1-F7 | 3 | 4 | 0 |
| 5 Steady to play | T1-T3 (T4 needs a real phone) | 2 | 1 | 1 (T4) |
| 6 The panel | N1-N3 | 0 | 3 | 0 |
| **All** | S1-N3 (33) | **16** | **16** | **1** |

| # | Score | Evidence (main, 18 Dec unless said) | Batch 15 step |
|---|---|---|---|
| S1 | **fail** | `tools/uxaudit.cjs` p320 and p390 ALL PASS (36 and 36 checks); l568 FAIL on the town plates on 631fc45, then ALL PASS (35 checks) on c0651cb once #1388 (fix 5a) merged; `tools/shorttips.cjs` 4 FAILED of 168 at 320 (Dampers and Brushes "Thin them, then break...", the Kiln Mother Breathing "Breathing in..." and Turning "Her fire turns...", Dowager Bellows "Lead her over the steaming..."), the same 4 as batch 14 step 3 saw; `keeperfit` ALL PASS (44 lines), `tauntfit` ALL PASS (203), `bannerline` ALL PASS | 2 |
| S2 | **fail** | uxaudit `small`: only the run HUD's Omen and twist chips, 28x44 (run-hud 4, run-boss 3). Fix 5c left them as a design call | 3 |
| S3 | **fail** (not checked) | No run taps every button once: step 5 and this step's uxaudit tap the screens' main buttons only. The buttons the panel named (hero chip, open seat, locked place, party Delve) were fixed in 7d and 7g and checked by `tools/coopcheck.cjs` and `tools/smallfixshots.cjs` | 4 |
| S4 | pass | `tools/backcheck.cjs` ALL PASS | |
| S5 | pass | 27 uxaudit screens at 390x844 read by hand on one sheet (batch14-step8/ux/sheet390.jpg): every sheet, card and button in the clay glaze, no pre-glaze panel. The panel (7) called the screens one style | |
| S6 | pass | `SEAL=1 tools/a11yshots.cjs` ALL PASS | |
| S7 | pass | uxaudit 0 page errors at 320x568, 390x844 and 568x320 (fresh, hour-10 and Seal saves); `tools/errorcheck.cjs` ALL PASS | |
| W1 | **fail** (re-check due) | `tools/kidwordsshots.cjs` ALL PASS at 320x568 and 390x844. The panel (step 7, before fix 7f) met unexplained words on first sight (6 of 8); fix 7f added a line for each, checked by `tools/firstsightshots.cjs`; no panel has asked Q2 since | 13 |
| W2 | **fail** | tests/rename-map.test.ts and tests/short-tips.test.ts pass (vitest 1985/1985). By hand over the lines of 7b-7g: the Hearthkeeper's hero-chip line ends "Delve again!" (client/opening.ts `HOME_HUB_LINES.heroChip`, fix 7g); world.md voice rule 8 says no exclamation marks in her voice | 5 |
| W3 | **fail** | "Lv" means two things: the hub's hero chip says "Lv 20" for the hero's level (client/hub.ts:503) and the run badge says "Lv" over the delve's own level, which starts at 1 each delve (fix 7b). Gear score and Omen counts now agree (5d, 7a, 7e) | 5 |
| W4 | pass | Fixes 5d, 7b, 7c, 7d, 7f and 7g list their words for Steve's veto in the PR and the roadmap row; docs/design/first-sight.md lists the first-sight lines | |
| P1 | pass | Step 6 shots, all 12 places pass; place-naming panel 137 of 144 (17 Dec) | |
| P2 | **fail** | Fixed since step 6: Kettle, Ballast, Inkpot and Anvil Guard drawn as clay (6a, #1395 #1396 #1398); Glarewell, Coldmarrow and Hammerdeep props textured (6b, #1393 #1397 #1400). Still open: the Pressworks' and Ashvents' plain props (#1401, which carries #1399, has merge conflicts), and the judgment on Cousin Fork, who reads as a stock snake-woman (6a) | 1, 6 |
| P3 | pass | Batch 13 steps 6a-6c (#1378 #1380 #1382) ported the last borrowed pictures; their probe found none left in 3D. Not re-run: nothing since draws from client/textures.ts in 3D | |
| P4 | pass | `LIST=1 tools/foeframes.cjs`: 74 of 74 sets have hit0 (fix 6c); every foe dies in the clay shatter, as P4 now says | |
| P5 | pass | tests/tracks.test.ts passes; the borrowed songs are all on songs-wanted.md | |
| P6 | **fail** | CI `fight-budget` green in all 12 places on #1410. The batch 13 tier sweep (seeds 1-6, #1364, 18 Dec ~00:10Z) has 188 of 235 solo boss cells at 60-90 s: 33 under, 14 over (left: Kiln Emberwright t7/t8/t12 46-54 s, Coldmarrow Lumen t14 50 s / t15 103 s, melee 1-3 of 6 wins at t9/t12/t15 on under-geared hero files) | 7 |
| P7 | pass | Step 6: 56-80 draws in every room; 6a, 6b and 6c PRs report draws unchanged | |
| P8 | pass | Step 6 notes, all 12 places | |
| F1 | **fail** (part not checked) | tests/style.test.ts (telegraphs warn at least 0.8 s), tests/danger-ring.test.ts and tests/raid-danger.test.ts pass. The by-hand look per boss (each tell shown, every red mark owned or named) was not done: step 6 left the F lines to their tests | 9 |
| F2 | **fail** (part not checked) | tests/melee-answers.test.ts passes. The by-hand note of any hit with no swing shown was not made (step 6) | 9 |
| F3 | pass | tests/ability-sounds, foe-cast-audio and audio pass; `tools/busycheck.ts` (raid, Hammerdeep, Coldmarrow, 4 heroes): priority cues dropped none, priority cue over the rest median 8.2-8.7 dB | |
| F4 | pass | tests/hurtrecap.test.ts and best-try.test.ts pass; `tools/endbriefshots.cjs` (hour-10 save) 4/4 ok, the loss shot names the blow ("Felled by Chimney Pot") and what is kept; firsthour's empty-loss check ALL PASS (17 Dec) | |
| F5 | **fail** | `tools/heroheight.cjs` at 390x844 in 3D: hero 73.7 px in a room, 77.2 px in a corridor, under this line's 85 px (`HERO_MIN_PX`). The two numbers disagree: tests/style.test.ts still checks a 70-80 px target, which these meet. `tools/heroband.cjs p320 3d`: hero under the bar 0% of frames | 8 |
| F6 | pass | CI `never-lose` (kiln, foundry, glarewell, coldmarrow, wrackline, hammerdeep, coop-rejoin) green on #1410; melee-answers.md | |
| F7 | **fail** (not checked) | tests/style.test.ts checks the flash time and shard count; no shot or clip per place shows flash, knockback and shatter on each foe kind | 9 |
| T1 | **fail** | `WAYS=app RUNS=3 tools/coldstart.cjs`: phone wait from the title's first frame 4.2 s median of 3 (gate 3.5 s); phone part 7.0 s passes its 8.0 s gate | 10 |
| T2 | pass | `tools/errorcheck.cjs` ALL PASS; `tools/soakcheck.cjs` 30 minutes flat on 17 Dec (#1298). Re-run here stopped after 3 delves (about 13 min each wall in this container, over the 15-minute re-run rule): heap in town 25.7, 27.6, 28.3 MB, draws 51-66, no errors | |
| T3 | pass | `tools/lightcheck.cjs` ALL PASS | |
| T4 | needs a real phone | Doesn't block the bar; stays on gates.md | |
| N1 | **fail** | Step 7 (before fixes 7a-7g): 3 of 8 personas at 7 or more on Fun, Clarity and Keep (averages 6.6 / 6.8 / 6.6). No panel since the fixes | 13 |
| N2 | **fail** (re-check due) | Majors 7a-7d are built and each checked by its own tool, but 7b's done-when is that the next panel has no tester misreading the badge, and no panel has run since | 13 |
| N3 | **fail** | Two Q answers in the step 7 SUMMARY have no step and no reason: Q1 bot name tags ("Emberwright (bot)", "Lumen (bot)") drawn on top of each other at a group start in 3D (casual-3d-fight.png); Q3 the loss screen's "Stop blue casts with Quench" tip sits behind "More about this delve" (sf-more-about-death.png) | 11, 12 |

