# The Kiln Mother, remade (1.0 Checkpoint 3)

*Design, 27 Nov 2026. Pillars 2 (read it, answer it) and 3 (short, fair, always pays). Roadmap Checkpoint 3: "Kiln Mother remade: 60 to 90 s, phases of 20 to 30 s, melee answers, visible enrage, about 25 taunts." Starts from the 25 Nov three-stage fight (BOSSV2, /mnt/project-files/horders/design/bosses/kiln-mother-v2.md). The first delve keeps its own short fight (docs/design/opening.md); nothing here changes it except the move's name.*

## Why it changes

At average skill she died in 25 s (Emberwright, tier 1 median) to 61 s (Cutwick, tier 3), so most players never saw her third stage and nobody saw Boil-over (playtest panel cp2-kiln, issue 3). Her stage 1 was 8 s long. Three of her moves had no answer for a melee hero: her touch hurt every 0.6 s, Kiln Draw pulled you into fire that landed on her, and the rings rolled out of her body with no warning. Her stage 2 banner still said "Ember Acolytes", a phase she no longer has.

## The fight

| Stage | Health | Lasts (Ember / Cutwick, t1-3 medians) | Her moves | The answer (melee first) |
|---|---|---|---|---|
| 1. The duel | 100% to 60% | 18-20 s / 26-28 s | **Swipe**: 120° red cone, reach 220, every 6 s, shown 1.2 s (0.96 s on a Halls run). **Eggs**: 2 every 14 s on her far side, hatch 3 Ashlings at 6 s | Stand at her side or behind. Walk over an egg to stamp it |
| 2. Into the kiln | she can't be hit | 22-25 s both | The heat: every 9 s the cool quarter steps clockwise; the other three burn 4% max hp every 0.5 s after a 2.5 s warning. **One bellows at a time**, in the quarter that just turned cool (3 in all) | Stand in the cool quarter. Break each bellows as it appears. All 3 broken: she falls out stunned for 8 s and takes double damage |
| 3. The last fire | 60% to 0 | 20 s / 28-35 s | **Swipe** on a hero within 150 of her, else a **Lob** (red circle at your feet, 1.3 s, 26), every 4 s (3.2 s under 30%). Her **signature** every 12 s, one of three by seed. **Kiln Brand**: a gold circle at her side every 14 s (30 to everyone if empty). **Old Tricks** (her other version's signature) on alternate signatures | See the signature table |

Her signatures (one per run, rolled from the seed, so a second run can differ):

| Signature | What it is | Melee answer |
|---|---|---|
| **Kiln Ripple** (was Molten Cataclysm) | A 1 s wind-up, then 2 rings of fire roll out a second apart, each with two 60° gaps, 30 a ring | Stand in a gap, or roll through the ring |
| **Kiln Draw** | A 2.2 s inhale that pulls everyone in, then fire out of her door-mouth over the half of the floor in front of her | Get behind her: the pull keeps you in reach |
| **Turning Fire** | 4 cones of fire poured round her, one after another | Follow the fire round her, into ground it already burned |

**She never hurts by touch.** Every blow of hers is a red mark first.

**Boil-over** is unchanged from Checkpoint 2: at 90 s she boils over, says her line and hits 20% harder every 10 s. With the new length, 5-25% of won fights reach it (grid below), so players now see it. The plate counts down its last 30 s. The boss glow is still the visuals team's job.

### Rules checked

- **Phases of 20 to 30 s:** every stage median is 17-29 s for both classes.
- **Melee answers (vision section 6 item 6):** every move above has a spot within melee reach or can be rolled through. Cones show for at least 0.96 s; the Ripple's wind-up is 1 s.
- **One new mechanic a stage:** eggs, then the kiln, then her signature. The old random triad of basic attacks (circles, a long cone, Ashling rings) is one basic attack now, and the Ashlings come only from eggs.
- **Stage 2 is timed by the kiln, not by damage.** The bellows used to come all at once, so a ranged class broke them in 13 s and a melee one in 19 s. One at a time, the stage is about 3 heat steps for every class, which closes the class gap in fight length.

## Taunts (25, plus Boil-over's)

In sim/content/kilnmother.ts. Each moment says one line, once a fight, picked from the run's seed (no run-rng draws, so bot balance is the same with or without them). The Court's voice (world.md): 12 words or fewer, no exclamation marks. A test checks length, banned words and repeats. They show in the one-line banner as "The Kiln Mother", 2.5 s after a stage starts so the stage banner is read first. **Steve can veto any line.**

| Moment | Lines |
|---|---|
| She is met | Back again, little thief? You still smell of my kiln. / Wipe your feet. I only just swept these ashes. / Every pot in here is mine. So is every ember. / A thief from Wick. I thought you'd all gone cold. |
| Stage 2 | Mind the pots. I fired every one of them. / Into the kiln. Let's see how you like the heat. / Stand still, dear. The heat does the rest. |
| First egg hatches | There. A fresh batch, straight from the kiln. / You let them hatch. They'll want feeding. |
| First egg stamped | Those were my eggs, little thief. / Clumsy. I'll fire another dozen tonight. |
| All bellows broken | My bellows. Do you know how old those were? / Put me back. Put me back this instant. |
| Out on her own | Done hiding? So am I. |
| Stage 3 (first signature) | Enough. I'll fire you myself. / You've done it. I'm hot under the lid. / All right. The last of my fire, then. |
| Hero under 30% | Cracking already? Poor glaze. / You're cooling, little thief. I can tell. |
| Old Tricks | I know an older trick than that. |
| Hero falls | Into the kiln with you. Everything comes out harder. / Leave the embers, dear. By the door. / Come back better fired, dear. |
| She falls | Take it, then. I can always make more than you can carry. / Take your ember. I'll be warm again by morning. |
| Boil-over (CP2) | You've stayed too long, little thief. |

The hero-falls line is sent as a `bossSay` event as the run ends; the end screen (engineering) can show it with the felling blow.

## The name

"Molten Cataclysm" is a WoW expansion name (rename-map.md section 2). It becomes **Kiln Ripple** everywhere players see it, including the first delve's interruptible cast. Searched 27 Nov: no Kiln Ripple on Wowhead or as a game ability; WoW has "Ring of Fire" and "Fire Ring", so "Firing Rings" was dropped. The code id stays `cataclysm`.

## Numbers (sim/world.ts)

| What | Was | Now |
|---|---|---|
| Health share at tiers 1/2/3 (`KILN_BOSS_HP`, on top of tier scaling) | 0.65 / 1 / 1 | 1.7 / 1.6 / 1.3 (CP4: 2.3 / 2.0 / 1.5, see below) |
| Stage 2 at (`stage2At`) | 65% | 60% |
| Heat step (`heatEvery`) | 6 s | 9 s |
| Bellows | 3 at once | `bellowsN` 3, one per heat step |
| Swipe damage | 30 | 24 |
| Ring damage, warning | 40, none | 30, `ringWarn` 1 s |
| Stage 3 basic attacks | 3 kinds, every 3.2 / 2.4 s | Swipe (within `swipeNear` 150) or Lob 26, every 4 / 3.2 s (`stage3Pace`) |
| Kiln Brand | 150 from the hero, 40 if empty | `brandOff` 100 from her, `brandMiss` 30 |
| Kiln Draw fire | circle r150 on her | `frontReach` 330 cone, `frontArc` 180° |
| Touch damage | 25 every 0.6 s | none |

## Measured

Tool: `HALLS=1 TIER=t CLS=c SEEDS=1..20 REACT=0.3 FORGET=0.2 STEPERR=0.5 npx tsx tools/kmfight.ts` (new: prints each stage's length, the boss's damage by source and what felled the hero). Average skill, Halls on, no hero file, main 60ee8b5 plus this change.

| Class | Tier | Before: wins, boss median (range) | After: wins, boss median (range) | Stages after (s) | Won fights past 90 s |
|---|---|---|---|---|---|
| Emberwright | 1 | 20/20, 25 s (20-50) | 20/20, 57 s (41-102) | 17/22/20 | 1 |
| Emberwright | 2 | 20/20, 35 s (23-79) | 20/20, 63 s (41-99) | 18/23/20 | 2 |
| Emberwright | 3 | 17/20, 47 s (25-101) | 18/20, 62 s (41-99) | 18/23/20 | 3 |
| Cutwick | 1 | 20/20, 35 s (25-42) | 20/20, 77 s (56-86) | 24/23/29 | 0 |
| Cutwick | 2 | 20/20, 55 s (43-70) | 20/20, 79 s (71-93) | 26/24/29 | 1 |
| Cutwick | 3 | 20/20, 61 s (38-77) | 20/20, 81 s (56-95) | 26/25/28 | 4 |

Tier 1 is 1.7, not 2.0, because of the fight-budget gate (tools/matrix.ts, Kiln t1, seeds 1-6). At 2.0 the Lumen took 98 s, over the 90 s ceiling. At 1.7 the gate reads Emberwright 51, Cutwick 79, Bulwark 78, Lumen 86 and Slagbinder 39 s. The cost is the Emberwright at tier 1, which sits at a 57 s median, just under 60 (floors aren't gated). Cutwick is inside 60-90 s at every tier. The Emberwright is inside at tiers 2-3 and 3 s short at tier 1. Wins are the same or better. Closing the class gap (Emberwright and Slagbinder fast, Lumen and Bulwark slow) is the classes team's Checkpoint 4 work. The other three classes (10 seeds, tiers 1 and 3, a flag only): Bulwark 10/10 and 9/10 at 92-95 s, Lumen 10/10 at 93-102 s, Slagbinder 10/10 at 40-42 s. Those are Checkpoint 4 work (classes: every class kills her in 60-90 s), and the Slagbinder's 7-8 s third stage says its burst in the stun window is the outlier.

**CP4 class balance (29 Nov 2026).** By CP4 the solo boss scales (`SOLO_BOSS`, PRs #913 and #916) had moved every class, and the old flags above (Bulwark and Lumen 92-102 s, Slagbinder 40-42 s) no longer held. On main, average skill, tools/matrix.ts setup, seeds 1-20, the median kill at tiers 1/2/3 was Emberwright 39/42/44, Cutwick 50/58/61, Bulwark 50/54/71, Lumen 62/64/68 and Slagbinder 52/55/66 s, all 20/20 wins. `KILN_BOSS_HP` is now 2.3 / 2.0 / 1.5 and `KILN_SOLO` cuts a solo Emberwright's hits on her to 0.6 (tiers 1-3 only). The same grid now reads Emberwright 66/68/66, Cutwick 63/66/70, Bulwark 67/66/74, Lumen 79/77/75 and Slagbinder 64/64/70 s, still 20/20 everywhere. A class-wide Emberwright cut (`SOLO_BOSS` 0.6) was tried first and pushed the Glass Heir to 107 s (Glarewell 7, 17/20), so the cut is hers alone.

## Not done here

- The boss glow at Boil-over and art for the new Kiln Draw cone (visuals). The client draws it as a normal red cone today.
- The end screen showing her hero-falls line (engineering, with the felling blow).
- The first delve's coach lines still say "Cataclysm" (sim/content/firstdelve.ts); the opening build (docs/design/opening.md, engineering) rewrites them.

## Crack and Fury (epic bosses, PR 1, 11 Dec 2026)

Steve, 11 Dec, after playing: the hero is so much faster that circling her is easy, hits barely do anything, she has about one attack, and nothing changes as she loses health. Plan: design Doc "Boss fights that feel epic" (https://claude.ai/artifact/QqdwRx9m49KtxVpin1pTxg). This is its first step, on the Kiln Mother only (`BOSS_FURY` in sim/world.ts).

- **Walk:** 96 (was 30, 75% of the slowest hero's 128), +5% each Fury step, capped at 128 even at Boil-over. Her walk into the kiln keeps its own pace.
- **Crack** at 80%, 60%, 40% and 20%: she reels for 2 s (no walk, no new attack, no stun, so she still turns), and hits on her count double. The extra from the double is capped at 10% of her bar per hit, because a Cutwick's Execution crit already takes 13-38% of her bar and doubled it took 75%. In the remade fight, the 60% step is her walk into the kiln and has no Crack.
- **Fury** after each Crack: she says the step's name, her basic-attack timers drop 10%, and she gets one new move. At 80%, 2 clay Hounds join her and she says a new line. At 60%, the stage 2 she already has (the opening's stage 2 moved from 50% to 60% to line up). At 40%, Hot Lid: each Swipe comes with a second cone beside it that lands 0.5 s later. At 20%, Last Firing: a red lob at your feet every 3 s, plus a new line.
- **Health:** x1.1 (remade fight) and x1.12 (opening), so the fights stay as long as they were.
- **Lines** (Steve can veto): "You've chipped my glaze. Hounds, fetch me that thief." / "Now I am cross. Up, my little dogs." / "Last firing, dear. Everything in here comes out hard." / "If I go out, I'll go out hot."

Measured with tools/kmfight.ts, 20 seeds, average skill (main d4e67b9, then this change). Opening: 20/20, median 58 s, then 20/20, 59 s (novice 20/20, 56 s). Kiln t1 Emberwright: 19/20, 64 s, then 20/20, 63 s. Kiln t1 Cutwick: 20/20, 54 s, then 20/20, 54 s. The fight-budget gate (CHECK=1 tools/matrix.ts) passes. The tutorial that you lose comes in step 2, so the opening still has its 1-hp floor.

## Hits that land (epic bosses, step 3, 11 Dec 2026)

Every boss, not only the Kiln Mother (`AUTO_BEAT` in sim/world.ts). The Doc asked for autos on bosses to fire 3x less often for 3x the damage. Built a little differently, on purpose: the fire rate stays, and a hero's auto hits on a boss are banked, so every 3rd one lands the whole bank as one hit, with one number and one flash. Slowing the fire rate would also have cut Heat, Resolve, light motes and every per-hit proc on bosses to a third, which moves each class's balance. Banking keeps all of those per hit.

- A bank older than 1 s lands on its own (a hero who stops hitting doesn't lose it), and a bank that would kill lands at once.
- Pressed abilities, burns and silent splash never bank, and nothing changes on trash, elites or rares.
- A Crack's double and its cap still apply to each hit before it goes into the bank.

Measured with a small probe (the boss's auto hit numbers as % of its bar, average skill, 10 seeds, no gear; main cb8c856, then this change). Median auto number: opening Ember 0.19% -> 0.56%; Kiln t1 Ember 0.12 -> 0.36, Cutwick 1.04 -> 2.78, Bulwark 1.48 -> 2.96; Foundry t4 Ember 0.05 -> 0.22, Cutwick 0.35 -> 1.08, Bulwark 0.46 -> 0.68. Fight length moved by 0-3 s in every cell, and wins by at most 1 of 10. The fight-budget gate (CHECK=1 tools/matrix.ts) passes.

## The bellows in the open (batch 16 step 5zzzzi, 23 Dec 2026)

Both veterans of the 5zzzzg panel: as she goes into the kiln, the bellows to break was cut by the screen's edge or stood behind the buttons, and it looked like an unfinished, see-through box.

- **The call:** move the camera, not the fight. In the kiln stage she can't be hurt, so the camera makes room for the live bellows instead of for her (`GameScene.bossInView`, `WATCH.bellowsReach`). Your hero stays at least 40 px from the side. Nothing in the sim changed, so no fight number moved.
- **Where it can't fit** (you stand across the room from it, or on a small phone), its gold chevron waits at the edge of the clear view and points at it (`edgeMark` in client/kilnhint.ts). The green arrow at your feet still points to the green quarter. Before, the chevron hid.
- **The prop:** two pear-shaped oak boards, folded leather, brass studs, an iron nozzle and a pull handle on a low stand, in a dark line (`bellowsParts`, `fightBellows` in client/hd2d/hallsthemes.ts). It is one mesh, as before, and only this fight draws it: the Kiln's rooms have their own dressing, not the hall props.
- **Why it looked see-through:** a steady pale glow on the material lifted its darkest parts to pink. It glows now only when hit.

Check: `npm run build && node tools/bellows5zzzzi.cjs <out>` (`KINDS=spots,play`, `VIEWS=3d,2d`, `SIZES=`, `DIST=` split it up; the two kinds run side by side). It stands the bellows in each quarter with your hero in 5 places, then lets the autopilot play the stage.

| In the open, or pointed at (of 20 places, 3D) | Main | Now |
|---|---|---|
| 430x932 | 13 | 20 (18 in the open) |
| 320x568 | 10 | 20 (15 in the open) |
| Most draw calls, 430 / 320 | 51 / 49 | 51 / 49 |

Pictures: docs/art/kiln-bellows/ (main left, now right, for each pair). Left for 5zzzzh: at 320x568 "Stand in the green!" still lies across the middle of the view, over the bellows when it is level with your hero. The testers have not seen this yet; 5zzzzm asks them.
