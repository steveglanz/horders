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
| S3 | Every button does something you can see within one tap: opens, closes, changes a number, or says why not ("Sealed", "Not on sale yet") | step 5 taps each button once and records what changed; dead button = fail |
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
| F1 | Every hit, cast and swing is shown before it lands: a tell in the reserved colour and shape, at least 0.8 s (`MIN_WARNING_SEC`), the danger ring when it will hit you | tests/style.test.ts (warning floor); step 6 by hand per boss, including that every red mark has an owner or a named cause (`Telegraph.cause`, PR #930) |
| F2 | Nothing hurts by touch: a foe swings or casts (Steve, 28 Nov) | tests/melee-answers.test.ts; step 6 notes any hit with no swing shown |
| F3 | Every hit, cast and swing is heard: no attack falls back to a generic sound, and each lands under the music on a phone speaker | tests/ability-sounds.test.ts, tests/foe-cast-audio.test.ts, tests/audio.test.ts pass; `tools/busycheck.ts` must-hear margins |
| F4 | Every death is explained: the loss screen names the blow that killed you and shows something kept | tests/hurtrecap.test.ts, tests/best-try.test.ts; `tools/endbriefshots.cjs` loss shot; `tools/firsthour.cjs` never sees an empty loss screen |
| F5 | Your hero is big and clear: at least 85 px tall at 390x844 (client/camera.ts `HERO_MIN_PX`) and never under the action bar | `tools/heroheight.cjs`, `tools/heroband.cjs` |
| F6 | Every boss can be beaten in melee range and every class has an answer to every move | melee-answers.md; `tools/neverlose.cjs` (every launch boss killed in 3D) green in CI |
| F7 | Hits feel solid: flash, knockback and shatter on every foe kind (client/feel.ts) | step 6 shots or a short clip per place |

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

Filled by batch 14 step 8 after step 7 and its fixes. Until then every line reads "not scored". Last scored: never.

| Section | Lines | Pass | Fail | Not scored |
|---|---|---|---|---|
| 1 Every screen | S1-S7 | | | 7 |
| 2 Every word | W1-W4 | | | 4 |
| 3 Every place (x12) | P1-P8 | | | 8 |
| 4 Every fight | F1-F7 | | | 7 |
| 5 Steady to play | T1-T3 (T4 needs a real phone) | | | 3 |
| 6 The panel | N1-N3 | | | 3 |
