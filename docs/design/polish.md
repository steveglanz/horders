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

Scored a fifth time on 25 Dec 2026, on main 48dc0ef, once batch 20 was built: only the six lines that failed (W3, P6, T1, T2, N1, N2), from the steps' own numbers, measured again where a later change touched them. The others keep their row from that morning's scoring (main 6de9e6a or 895f7ae). **The bar is not met: 30 of 33 lines pass, 2 fail (P6, N1), and T4 needs a real phone.** That morning it was 26 and 6. A line whose check was only partly run, or whose tool reads FAIL, scores fail. Logs and scripts: project files horders/design/batch20-rescore/ (this scoring) and batch19-step9/. Earlier scorings are in this file's history.

**No new round of small polish is planned.** What still fails, and what each needs:

| Line | What fails | What it needs |
|---|---|---|
| N1 Clarity | 6.0 against 7 in the last score panel (25 Dec). Six veterans have given it 7 since, but veterans alone are not the panel | **Steve:** who judges it (row 1 of [steves-list.md](../store/steves-list.md)). An AI score won't settle it |
| N1 Keep | Three veterans: 5, 6, 6 against 7 | **Real build work, and Steve's word on whether it comes before the test:** late chests teach something new 11% of the time against a goal of one in four; about 30 more skill tricks a class are needed, and nobody has shown yet that more of them lift Keep. Real players would say more than another three testers |
| P6 | 7 of 590 boss fights sit 1 to 6 s outside 60-90 s | **Steve's word, or a little build work:** 48 plays of one cell move by 5 to 13 s, so some cells will always sit just outside. The nightly fails a boss only outside 50-100 s, and none is. Taking that as the bar would pass this line; it is not taken here |
| T4 (doesn't block) | 60 fps, and T1's 3.5 s in seconds | **A real phone,** ten minutes on an Android |

| Section | Lines | Pass | Fail | Not scored |
|---|---|---|---|---|
| 1 Every screen | S1-S7 | 7 | 0 | 0 |
| 2 Every word | W1-W4 | 4 | 0 | 0 |
| 3 Every place (x12) | P1-P8 | 7 | 1 | 0 |
| 4 Every fight | F1-F7 | 7 | 0 | 0 |
| 5 Steady to play | T1-T3 (T4 needs a real phone) | 3 | 0 | 1 (T4) |
| 6 The panel | N1-N3 | 2 | 1 | 0 |
| **All** | S1-N3 (33) | **30** | **2** | **1** |

| # | Score | Evidence (25 Dec; "fifth" = this scoring, main 48dc0ef; "again" = batch 19 step 9, main 6de9e6a or last night's run on be7f170, which differs only in the Lumen's numbers; the rest main 895f7ae) | Batch 20 step |
|---|---|---|---|
| S1 | pass | Again: `uxaudit` clean at p320 and l568 (Phone checks nightly) and p390 (here: the nightly p390 job died on one screenshot that took over 30 s, after 27 clean screens). `bannerline`, `levelbadgecheck`, `wordshots`, `endbriefshots`, `keeperfit` pass in the same nightly **Fifth: one slip found and fixed with this scoring.** Since #1750 the nightly p390 run read "Emberwrig..." on the hero's button in town (three screens); the name had no pixel to spare, so this machine drew it whole and the runner did not. It has about 10 px now, and `uxaudit` is clean here at p390 and p320 | |
| S2 | pass | Again: `uxaudit` fails on any tap area under 44 px since step 8, and is clean at the three sizes | |
| S3 | pass | Again: `TAPS=1 tools/uxaudit.cjs` on all 30 screens: 211 buttons at p390 and 214 at p320, every one changed something | |
| S4 | pass | Again: `tools/backcheck.cjs` ALL PASS | |
| S5 | pass | The 30 uxaudit screens at 320x568 on one sheet (sheet320.jpg), read by hand: one pixel lettering, one set of icons, one kind of button and sheet. The look is the hand-pixeled one of batches 17 and 18 now, which replaced the clay glaze this line names | |
| S6 | pass | Again: `a11yshots` and `firstsealshots` pass in the nightly | |
| S7 | pass | Again: 0 page errors in `uxaudit` at the three sizes and the 28-delve soak; `tools/errorcheck.cjs` ALL PASS | |
| W1 | pass (was fail) | Again: the five words testers could not explain were changed by batch 19 step 5, and three fresh picture testers explain each from the screen or its tip (3 of 3; [first-sight.md](first-sight.md)). `foewords19s5`, `firstsightshots`, `kidwordsshots`, `wordshots` ALL PASS. With the tip shut, "Named", "Vengeful" and "Warded" are still guesses | |
| W2 | pass | Again: tests/rename-map, short-tips, opening and mystery pass | |
| W3 | pass (was fail) | Fifth: a gear line's sum of damage per hit, attack speed and crits is "firepower" on the chest, the end screens and the Bags, and "damage" on a piece is only the one stat (step 3, #1748). Read again after #1753 rewrote the chest: its trick and trade lines keep to it. `chestwords20s3` and `chesttricks20s2` ALL PASS on main. No fresh tester has read "firepower" yet | 3 |
| W4 | pass | Each PR body lists its words and calls | |
| P1 | pass | Place naming on 24 Dec, main 4774b71: 72 of 72 (three testers, 24 pictures; some showed foe names, so an easier test than before). The Ashvents again on 25 Dec with its cones at the walls: 12 of 12 | |
| P2 | pass | tests/style passes. Batch 18 redrew doors, props, floors and surfaces place by place, each checked by shots; the three fresh lookers of 24 Dec found nothing borrowed in a room after rows 8-12. The Colossus and Uncle Glut don't read as creatures (3 of 3): parked with the models on Steve's word | |
| P3 | pass | No file in client/hd2d imports client/textures.ts (searched) | |
| P4 | pass | `LIST=1 tools/foeframes.cjs`: 74 of 74 sets have hit0. Its contact-sheet picture fails in this container, as on 19 Dec; the list is the check | |
| P5 | pass | Again: tests/tracks passes | |
| P6 | **fail** (7 cells, 1 to 6 s out; was 10) | Fifth: every tier of all 12 places swept again on main 48dc0ef, because #1746, #1752 and #1754 moved the Emberwright and the Slagbinder, who also fight as bots in other classes' parties: 590 cells, seeds 1-6; the 70 that looked off replayed on 6101-6106; the 21 off both times, and two known close ones, on 48 unused seeds (6201-6248). **Seven bosses are outside 60-90 s:** Foundry t2 Slagbinder 57, Lumen 59 and Bulwark 59; Coldmarrow t13 Emberwright 59; Wrackline t15 Lumen 54; Foundry t12 Bulwark 92; Hammerdeep t14 Bulwark 93. None of the ten named that morning is among them. Glarewell t8 Emberwright, 53 s in step 4, reads 62. **Floor:** no cell under 60% of the best class; the lowest are the Wrackline t15 Lumen, 32 of 48, and the Smeltery t10 Emberwright, 37 of 48. The Wrackline t15 Lumen's named foe also takes 49 s against 45. CI `fight-budget` green in all 12 places on #1754 | 4 |
| P7 | pass | Again: at most 82 draws of 96 (the Flue, run here: its nightly job hung fetching the code and was cut off after 30 minutes); the other 11 places at most 79 in the art nightly of 25 Dec | |
| P8 | pass | Unchanged since batch 14; two fights before the boss in every place since batch F, each one wakes | |
| F1 | pass | Again: `tools/fightcheck.ts`, 12 places: no red mark under 0.8 s; the 7 with no owner are gold rings, 3.5-4 s; the 7 cast bars under 0.8 s are the ones read in the morning | |
| F2 | pass | Again: same run, every hit comes from a swing, a mark or ring, a cast, a room hazard, your own overheat or your own blow sent back | |
| F3 | pass | tests/ability-sounds, foe-cast-audio and audio pass; `tools/busycheck.ts`: no must-hear cue dropped, median 8.3-9.9 dB over the rest on a phone speaker | |
| F4 | pass | Again: `endbriefshots` passes; the two ember counts on a loss are one now (step 4) | |
| F5 | pass | Again: `heroheight` 61.8 px in a corridor, inside 56-64 px. `heroband` was not re-run | |
| F6 | pass | Again: CI `never-lose` green in all seven jobs on #1743 | |
| F7 | pass | `feelcheck`, 12 places: every normal and elite kind that lived through a hit flashed, every kill broke into shards. The Andiron and Glass Double show no flash because one hit breaks them | |
| T1 | pass (was fail) | Fifth: judged against 19 Dec's build (c35590b) in turns, as step 5 set it (design call, Steve may veto). On main 48dc0ef: **+4.5% on a GitHub runner** (2.72 against 2.60 s) and -11% here (3.46 against 3.90 s), 9 loads of each; the limit is +10%. **Not a wide margin:** the last run on #1747 itself read +13.5% and went red (3.07 against 2.71 s, 18 loads each), the two before it +1.9% and +2.2%. So a single red night can be the machine; two in a row are not. The 3.5 s in seconds waits for a real phone | 5 |
| T2 | pass (was fail) | Fifth: `soakcheck` ALL PASS on a GitHub runner with step 5's last commit (#1747): 28 delves, 31 game minutes, 0 errors, frames level. The memory that read +11% that morning is the browser's compiled code for the game's own functions, which fills once; the game's data grew 1.2% over 28 delves. Data is judged from delve 4, the whole heap from delve 12, and a leak of 0.2 MB a delve put in on purpose goes red. The run before it on the same pull request was red by 1 ms of frame time, one visit against one; it compares three with three now | 5 |
| T3 | pass | Again: `lightcheck` passes in CI `never-lose (kiln)` on #1743 | |
| T4 | needs a real phone | Doesn't block the bar; stays on gates.md | |
| N1 | **fail** | **Clarity:** 6.0 in panel 5zzzzzv; no score panel until Steve says who judges it. **Keep:** three fresh veterans on step 2's build gave 5, 6, 6 (5, 6, 5 before): no change. Late chests teach skill tricks now (#1753), but 11% of won chests in hours 10 to 20 held a new one against a goal of one in four, and they run out by hour 17; about 30 more a class are needed. Two of the three were offered a trick and neither used it. The wording fixed after them has been seen by no tester. Fun was 7, 7, 7. Project files playtesters/reports/2026-12-25-batch20-2/SUMMARY.md | 2 (Keep only) |
| N2 | pass (was fail) | Fifth: the one open major, a Key's boss being hardly a danger, is closed (#1751). Read from step 2's and #1754's own careers (hours 14 to 20), as both changed Keys after step 1 measured them. Lost Keys that fell to the boss, with every trade worn / with tricks only: Bulwark 18 of 37 / 11 of 45, Cutwick 23 of 53 / 14 of 45, Lumen 26 of 52 / 16 of 51, Emberwright 32 of 50 / 14 of 32, Slagbinder 55 of 110 on #1754 (2 of 49 for all five that morning). Of the three veterans who played after the fix, a Bulwark lost twice to her ("the Kiln Mother killed me twice and I sat up") and a Cutwick lost 840 of 1155 health in 1.7 s; none called her harmless. No blocker or major in their reports. **Watch:** a Bulwark wearing every trade loses a median of 22% of a health bar to her (44% without), and Key bosses last 49 to 53 s for the Lumen and, with every trade, the Cutwick. The freeze in the second delve of a visit is on the live site (20 Dec), not on main | 1 |
| N3 | pass | Each fault in the 25 Dec SUMMARY was in batch 20 or has a reason there | |
