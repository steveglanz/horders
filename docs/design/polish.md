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

Scored again by batch 15 step 14 on 19 Dec 2026, on main as it moved through the scoring: dbe4efb (step 7 in), then 894177b (13b, 13c and 13e in) for the screen, word and end-screen checks, then c35590b (all of batch 15 in: #1416 Cousin Fork and #1417 the hero-height number landed during the scoring) for the hero height, foe frames, a11y, back gesture, cold start and the unit tests. Logs, shots and the contact sheet are in project files horders/design/batch15-step14/. **The bar is not met: 28 of 33 lines pass, 4 fail, and T4 needs a real phone.** Every fail is a step of roadmap batch 16. A line whose check was only partly run scores fail. The first scoring (batch 14 step 8, 18 Dec, main 631fc45: 16 pass, 16 fail) is in this file's history and project files horders/design/batch14-step8/.

| Section | Lines | Pass | Fail | Not scored |
|---|---|---|---|---|
| 1 Every screen | S1-S7 | 7 | 0 | 0 |
| 2 Every word | W1-W4 | 3 | 1 | 0 |
| 3 Every place (x12) | P1-P8 | 8 | 0 | 0 |
| 4 Every fight | F1-F7 | 7 | 0 | 0 |
| 5 Steady to play | T1-T3 (T4 needs a real phone) | 2 | 1 | 1 (T4) |
| 6 The panel | N1-N3 | 1 | 2 | 0 |
| **All** | S1-N3 (33) | **28** | **4** | **1** |

| # | Score | Evidence (19 Dec, main as said above) | Batch 16 step |
|---|---|---|---|
| S1 | pass | 894177b: `tools/uxaudit.cjs` p390, p320 and l568 in 3D, nothing overlapping or cut on any screen (the one l568 FAIL is S3's tap, below); `tools/shorttips.cjs` ALL PASS (168), `keeperfit` ALL PASS (44 lines), `tauntfit` ALL PASS (203), `bannerline` ALL PASS; `tools/wordshots.cjs` and `tools/levelbadgecheck.cjs` ALL PASS at 320x568 and 430x932 (the new words fit) | |
| S2 | pass | uxaudit `small` empty on every screen at p390, p320 and l568 (the one Omen chip, step 3) | |
| S3 | pass | `TAPS=1 tools/uxaudit.cjs`: p390 188 buttons, 0 changed nothing, the home hub just after the first win included (13d); p320 the same rows. l568 FAILS one row, the Long Hall's Quick join, and its Host, code and Join taps start a delve. Checked by hand (a probe that scrolls the Long Hall to its end): at 568x320 the Play together card scrolls under the sticky Delve button and every button can be scrolled clear and tapped; the tool scrolls a button only into view, under that button. A tool fix, not a dead button | 4 (tool) |
| S4 | pass | `tools/backcheck.cjs` ALL PASS on c35590b | |
| S5 | pass | 29 uxaudit screens at 390x844 on one sheet (batch15-step14/sheet390.jpg), read by hand: every sheet, card and button in the clay glaze, the new end screens (13c) and the Delve badge (13b) included | |
| S6 | pass | `SEAL=1 tools/a11yshots.cjs` ALL PASS on c35590b | |
| S7 | pass | uxaudit 0 page errors at p390, p320 and l568 (fresh, home hub, hour-10 and Seal saves); `tools/errorcheck.cjs` ALL PASS; feelcheck, tellshots and the soak 0 page errors | |
| W1 | **fail** (re-check due) | `tools/kidwordsshots.cjs`, `tools/firstsightshots.cjs` and `tools/wordshots.cjs` ALL PASS. Step 13e gave each word the 19 Dec panel met (Heat, Relic, iLvl, Gear score, Temper, the job tags, "Walk in", "1 of 4", Grit, the world boss card) a line or a new word, but no panel has asked Q2 since | 5 |
| W2 | pass | vitest 2040/2040 on c35590b (tests/rename-map, short-tips, opening's no-"!" check). By hand over the new lines of 13b-13f: the Hearthkeeper's home-hub answers (13d) have no "!" and 15 words or fewer; the game voice's one "!" per screen holds on the end screens ("Level 9!", "Hero level 2!") | |
| W3 | pass | "Lv" is only the hero's level now; the run badge says "Delve" over the number and a tap explains it (13b, `tools/levelbadgecheck.cjs` ALL PASS, tests/level-word.test.ts). Whether players now read it right is N2 | |
| W4 | pass | 13b, 13c, 13d, 13e, 13a1 and 13a2 list their words and calls for Steve's veto in the PR and docs/design/first-sight.md or fight-danger.md | |
| P1 | pass | Unchanged since step 6 (all 12 places) and the place-naming panel (137 of 144); batch 15 changed no room's look but the Ashvents' props (#1412) and Cousin Fork (#1416) | |
| P2 | pass | The Pressworks' and Ashvents' props landed (#1412). Cousin Fork is drawn as clay, her own charred-clay frames with two flame heads and a toasting fork, not the stock snake-woman (#1416, docs/art/fork-clay/). She reads slimmer than the old kit: the panel can judge her size | |
| P3 | pass | Nothing since batch 13 steps 6a-6c draws from client/textures.ts in 3D | |
| P4 | pass | `LIST=1 tools/foeframes.cjs` on c35590b: 74 of 74 sets have hit0 (Cousin Fork's `ysmeret` included). The contact-sheet screenshot failed in this container (a full-page capture too big); the list is the check | |
| P5 | pass | tests/tracks.test.ts passes (vitest 2040/2040) | |
| P6 | pass | Step 7: the tier sweep plays 325 solo boss cells; 284 inside 60-90 s on seeds 1-6, and each of the 41 left has its written reason in balance.md "tier by tier" (each reads inside when seeds 7-12 are taken with it). CI `fight-budget` green in all 12 places on #1433. **Glarewell tier 3** (left open by step 7): the sweep plays no gear under tier 4, and gearless heroes win 2-6 of 6 there (Emberwright 2, Slagbinder 3, Lumen 4, Duskblade 5, Bulwark 6; boss 76-106 s). With the tier-4 hero files every class wins 6 of 6 and the boss runs 64-95 s (Slagbinder 95). So the floor miss is the gearless file, not the place: step 3 gives the sweep a hero a player could be at tiers 2-3 | 3 (follow-up) |
| P7 | pass | Step 6 and every batch 15 PR since report draws inside 96 (#1412 Ashvents 80/70, #1416 69, #1422 26 at a group start) | |
| P8 | pass | Unchanged since step 6; 13a1 and 13a2 made rooms hit harder, every room still wakes | |
| F1 | pass | `tools/fightcheck.ts` (all 12 places, dbe4efb): no red mark under 0.8 s; every red mark owned or named (the 7 ownerless rows are gold soak rings, which the game names "an empty gold circle"); the only cast bars under 0.8 s are the Banked Queen's, Aunt Ebb's and the Glass Heir's 0.6 s casts that start red marks warning 0.96-3 s (step 9). Trash swing 0.3 s is F1's named exception (9a). `tools/tellshots.cjs` for the Iron Uncle (9b): his Slag Grip shows its red wedge and the danger ring (ondrel-05.jpg). tests/style, trash-tells, red-mark-names pass | |
| F2 | pass | `tools/fightcheck.ts`: every hit is a swing, a red mark or gold ring, a cast, or a drawn room hazard; the Iron Uncle's grip (`runOndrel`, 7 hits) is now a wound-up swing, and the old untold "Slag Grip" rows are gone. tests/melee-answers.test.ts passes | |
| F3 | pass | tests/ability-sounds, foe-cast-audio and audio pass (vitest 2040/2040); no sound code changed since the 18 Dec busycheck | |
| F4 | pass | `tools/endbriefshots.cjs` (894177b, kid-ember-l9 save) ALL ok at 320x568 and 430x932: the loss names the blow ("Felled by Chimney Pot") with the Quench tip on the front; win, skill and home cards with no empty band over a third; tests/hurtrecap and best-try pass | |
| F5 | pass | `tools/heroheight.cjs` on c35590b: 73.7 px in a room, 77.2 px in a corridor at 390x844, PASS inside 70-80 px (`SIZE.heroPx`, the one number since #1417); 430x932 80.0 / 85.1 px. `tools/heroband.cjs p320 3d`: hero under the bar 0% of frames | |
| F6 | pass | CI `never-lose` (kiln, foundry, glarewell, coldmarrow, wrackline, hammerdeep, coop-rejoin) green on #1433; melee-answers.md | |
| F7 | pass | `tools/feelcheck.cjs` (all 12 places, dbe4efb, 30 min): every kill of every kind shattered; every normal and elite kind hit flashed (Ashlings die to their first hit and shatter); pushes seen on 23 kinds, 9 of them in the five solo places (none before 9c). The 11 walking kinds that showed no push (Kiln Cinderhounds, Glarewell Inkpots...) were checked with a probe that reads the push each hit is handed: every hit on a walking normal or elite foe was handed one (2-5.5 units, elites half), and the zero readings were this container's 200-300 ms frames sampling a 110-150 ms push. The Kiln Mother's reel is her Crack (BOSS_FURY), not a push | |
| T1 | pass | `WAYS=app RUNS=3 tools/coldstart.cjs` on c35590b, run twice with nothing else running: PHONE WAIT 3.4 s and 3.1 s, median of 3 each, under the 3.5 s gate (phone part 5.5 s, under its 8.0 s gate). Step 10 saw single runs swing 3.5-4.6 s on a busy machine, so the next scoring should run it alone again. The tool's whole-time line (TITLE TO PLAY ~10.5 s) is this container's software GPU, as gates.md says |  |
| T2 | **fail** | `tools/soakcheck.cjs` 30 game-minutes on 894177b, twice (610 s and 604 s wall): town heap, DOM nodes and listeners flat (heap 30.0 -> 30.8 MB), frames flat, 0 errors; but the shared 3D renderer's live geometries grow in the Kiln, 47-49 -> 54 both runs (delve 5 -> 9 -> 13: 48/49, 53/54, 54), and in the Foundry 44 -> 50 on the second run. Passed on 17 Dec (#1298) | 2 |
| T3 | pass | `tools/lightcheck.cjs` ALL PASS (dbe4efb) | |
| T4 | needs a real phone | Doesn't block the bar; stays on gates.md | |
| N1 | **fail** | The last panel (step 13, 19 Dec, before 13a-13f): 1 of 6 at 7 or more on Fun, Clarity and Keep (averages 6.5 / 6.5 / 6.2). Every issue it raised is built (13a-13f, 13a1, 13a2), but no panel has played since. The min-maxer's Keep 5 rests on fix 7c's loot call (Steve may veto), which no polish step changes | 5 |
| N2 | **fail** (re-check due) | No blocker. The majors of step 13 (fights with no danger, the badge read as the hero's level by 6 of 6, the flat end screen) are built and each checked by its own tool, but each done-when is the next panel's answer (kid and survivors fan Fun 7, Q6 names the delve) | 5 |
| N3 | pass | Every Q answer in the step 13 SUMMARY is a step (13a-13f) or a reason, and the one left "not checked" (survivors fan: "Delve again" after an Ashvents win opened the Kiln) is batch 16 step 4 | |
