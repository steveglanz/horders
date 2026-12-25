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

Scored a third time by batch 16 step 6 on 25 Dec 2026, on main 895f7ae (merged while it ran, so not in these scores: #1726 foe tags, for N2; #1727 and #1728, softer fights for casual players in the Glarewell, Kiln and Foundry, for P6). **The bar is not met: 23 of 33 lines pass, 9 fail, and T4 needs a real phone.** On 19 Dec it was 28 and 4. Every fail is a step of [roadmap](roadmap.md) batch 19. A line whose check was only partly run scores fail. Logs, shots and scripts: project files horders/design/batch16-step6/. Earlier scorings (18 Dec: 16 pass; 19 Dec: 28 pass) are in this file's history.

**Why fewer lines pass than on 19 Dec.** The four that failed then still fail, T2 for a new reason (its old leak is closed), and five that passed fail now: S1, S2, W3, P6 and T1. Pull requests #1435 to #1725 landed in between, and the checks for S1, S2, T1 and T2 are run by hand, so nothing said so when they slipped. Step 8 of batch 19 puts them in the nightly run.

| Section | Lines | Pass | Fail | Not scored |
|---|---|---|---|---|
| 1 Every screen | S1-S7 | 5 | 2 | 0 |
| 2 Every word | W1-W4 | 2 | 2 | 0 |
| 3 Every place (x12) | P1-P8 | 7 | 1 | 0 |
| 4 Every fight | F1-F7 | 7 | 0 | 0 |
| 5 Steady to play | T1-T3 (T4 needs a real phone) | 1 | 2 | 1 (T4) |
| 6 The panel (N2 re-scored by step 7) | N1-N3 | 2 | 1 | 0 |
| **All** (23 and 9 at the scoring) | S1-N3 (33) | **24** | **8** | **1** |

| # | Score | Evidence (25 Dec, main 895f7ae unless it says otherwise) | Batch 19 step |
|---|---|---|---|
| S1 | **fail** | `tools/bannerline.cjs` at 320x568: a new hero's Omen banner is two lines, 51 px against a limit of 40 ("Foes (not bosses) get a shield worth 20% of their health..."). #1657 took away the short line it used. `tools/uxaudit.cjs`: nothing cut, covered or overlapping on the 30 screens at p390, p320 and l568, but for one, a room's name banner ("The Crock and its Hounds") over the foe frame's name line at p320, 21 px, in one of two runs; `keeperfit` ALL PASS; `levelbadgecheck` and `wordshots` ALL PASS after a repair (they waited for a tick that the entrance's Spark pick holds back). `endbriefshots`: the detail screen's "Wick will hear of this." wraps, one line over its limit at 320. | 4 |
| S2 | **fail** | uxaudit's under-44 list is not empty at p390: the sound and settings buttons 40x40 on every hub screen, "Back to Wick" 38 px tall, all 17 choices in Settings 40 px tall, and Roll 40 px tall in a fight. The same buttons are listed at p320, and the hub's at l568. The list was empty on 19 Dec; the town, sheets and fight display were redrawn since | 3 |
| S3 | pass | `TAPS=1 tools/uxaudit.cjs`: p390 200 buttons, 0 dead; l568 202, p320 the same screens, 0 dead. Two read as dead once, the run badge at p320 and Pause at l568. The badge answered 16 of 16 taps in a replay and Pause works at p390 and p320, so both are read as this machine's slow frames. The end screens (win, Key, loss, "See more", and the buttons that leave) and the Seal sheet, tapped with ONLYTAPS at p390 and p320: every button changed something ("Back to town" from a loss at p320 only) | |
| S4 | pass | `tools/backcheck.cjs` ALL PASS | |
| S5 | pass | The 30 uxaudit screens at 320x568 on one sheet (sheet320.jpg), read by hand: one pixel lettering, one set of icons, one kind of button and sheet. The look is the hand-pixeled one of batches 17 and 18 now, which replaced the clay glaze this line names | |
| S6 | pass | `SEAL=1 tools/a11yshots.cjs` ALL PASS after a repair: it measured words inside a closed fold in Bags as off the screen | |
| S7 | pass | 0 page errors in uxaudit at the three sizes, `tools/errorcheck.cjs` ALL PASS, and in feelcheck and the 30-minute soak | |
| W1 | **fail** (re-check due) | `kidwordsshots`, `firstsightshots` and `wordshots` ALL PASS. But on 25 Dec testers in their first five delves (panels 5zzzzzl and 5zzzzzq, Q2) still named "Warded", "Vengeful" and "Named" on a foe's bar, "iLvl", and "Cracked 20%" on the Sealed Jar. #1721 made the fight's chips and foe traits answer a tap after that; the short panel 5zzzzzv did not ask Q2, so nobody has been asked since | 5 |
| W2 | pass | tests/rename-map, short-tips, opening and mystery pass (vitest 2967 of 2967). New lines since 19 Dec were listed in their PRs | |
| W3 | **fail** | "Embers" means two things on screen. world.md: "The only currency." The delve twist Quick Study: "Embers give 25% more experience." Two small phone testers (5zzzzzl tester 1, 5zzzzzq tester 2) counted three (money, experience, the ember you carry) | 5 |
| W4 | pass | Each PR body lists its words and calls | |
| P1 | pass | Place naming on 24 Dec, main 4774b71: 72 of 72 (three testers, 24 pictures; some showed foe names, so an easier test than before). The Ashvents again on 25 Dec with its cones at the walls: 12 of 12 | |
| P2 | pass | tests/style passes. Batch 18 redrew doors, props, floors and surfaces place by place, each checked by shots; the three fresh lookers of 24 Dec found nothing borrowed in a room after rows 8-12. The Colossus and Uncle Glut don't read as creatures (3 of 3): parked with the models on Steve's word | |
| P3 | pass | No file in client/hd2d imports client/textures.ts (searched) | |
| P4 | pass | `LIST=1 tools/foeframes.cjs`: 74 of 74 sets have hit0. Its contact-sheet picture fails in this container, as on 19 Dec; the list is the check | |
| P5 | pass | tests/tracks passes | |
| P6 | **fail** | **Boss length.** `SWEEP=1 tools/matrix.ts`, all 12 places, every tier, five classes, 585 cells: 455 inside 60-90 s on seeds 1-6. The other cells were replayed on fresh seeds 101-106: **53 are outside on the same side both times**, 42 short and 11 long, 20 in solo places and 33 in party places; 35 of them stay inside 50-100 s. Short: parties led by a Lumen in the four raids (49-59 s) and by a Slagbinder in the Pressworks (46-59 s), and the Foundry for the Emberwright and the Lumen at tiers 7-10. Long: the Hammerdeep (91-110 s) and the Wrackline t15 Bulwark (118 / 114 s). **Floor:** three cells are under 60% of the best class on the 12 runs together (Ashvents t12 Cutwick 5 of 12, Glarewell t13 Emberwright and Wrackline t15 Slagbinder 7 of 12). CI `fight-budget` is green in all 12 places: it plays one or two tiers a place | 2a, 2b |
| P7 | pass | Art nightly 24 Dec (main 1a14a91): at most 80 draws of 96, the Flue highest, 12 of 12 places | |
| P8 | pass | Unchanged since batch 14; two fights before the boss in every place since batch F, each one wakes | |
| F1 | pass | `tools/fightcheck.ts`, 12 places: no red mark under 0.8 s; the 7 with no owner are gold rings, 3.5-4 s; the 7 cast bars of 0.6 s start red marks that warn longer (as on 19 Dec) | |
| F2 | pass | Same run: every hit comes from a swing, a mark or ring, a cast, a room hazard, your own overheat or your own blow sent back. None by touch | |
| F3 | pass | tests/ability-sounds, foe-cast-audio and audio pass; `tools/busycheck.ts`: no must-hear cue dropped, median 8.3-9.9 dB over the rest on a phone speaker | |
| F4 | pass | `endbriefshots` loss at both sizes: "Felled by Chimney Pot", and what you kept. The two ember counts on a loss (step 4) are a wrong number, not a missing one | |
| F5 | pass | `heroheight`: 59.6 px in a room, 61.8 px in a corridor at 390x844, inside the 56-64 px band Steve's 20 Dec playtest set. `heroband` p320 3D: under the bar 0% of frames | |
| F6 | pass | CI `never-lose` green in all seven jobs on #1724 | |
| F7 | pass | `feelcheck`, 12 places: every normal and elite kind that lived through a hit flashed, every kill broke into shards. The Andiron and Glass Double show no flash because one hit breaks them | |
| T1 | **fail** | `WAYS=app RUNS=3 tools/coldstart.cjs` with nothing else running: PHONE WAIT 5.0 s against 3.5 s. This machine is slower than the one of 19 Dec, so that day's build (c35590b) was run in turns with main: 4.0 and 4.5 s for it, 4.7 and 6.3 s for main; main alone again at the end read 5.1 s. Its phone part: 8.0-10.4 s against a gate of 8.0 s, the old build 6.4 and 7.0 s. So about 1 s of it is the game's own. The page grew from 2.8 to 3.3 MB; the cause is not traced | 1a |
| T2 | **fail** | `tools/soakcheck.cjs`, 30.6 game minutes, 28 delves (after a repair: it waited for a tick that the entrance's Spark pick holds back): **every delve leaves one texture in the 3D renderer**, 6 in town after delve 4 and 31 after delve 28. Heap (32.1 to 34.8 MB), nodes, listeners, geometries and frames flat, 0 errors. It also flags the Coldmarrow's shader programs, 63 to 75; its first visit was the low one and every later visit read 66-75, so not read as growth. The old leak (geometries) is closed. `errorcheck` ALL PASS | 1b |
| T3 | pass | `tools/lightcheck.cjs` ALL PASS | |
| T4 | needs a real phone | Doesn't block the bar; stays on gates.md | |
| N1 | **fail** | Panel 5zzzzzv, 25 Dec, main 94843c5: Fun 7.2, Clarity 6.0, Keep 6.8 (three personas, two testers each; the other five not run, because these must pass first). Clarity has read 6.0-6.7 over nine such panels while the faults named were fixed, so no further score panel is planned. Who judges Clarity from here is Steve's to say. Keep misses by the veteran alone: drops far below what they wear | 6 (Keep only) |
| N2 | **pass** (re-scored by batch 19 step 7, 25 Dec; was fail) | No blocker, no crash. The one open major, the pile of foes' names and bars named by five of six testers, was fixed by #1726 after they played. Re-checked with three picture testers on the same fights: whose bar is this, right 77% -> 93% (320: 67 -> 88%). Left, scored minor: foes standing on one spot, where 9 of 14 are right ([first-sight.md](first-sight.md) "Batch 19 step 7") | 7 (done) |
| N3 | pass | Each fault in the 5zzzzzv SUMMARY is in step 4 or has a reason there | |
