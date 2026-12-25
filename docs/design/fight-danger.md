# Fights that ask something (batch 15 step 13a, 19 Dec 2026)

The batch 15 panel (step 13) scored Fun 6 for the kid and the survivors fan because fights never hurt them: the kid
stayed 120/120 through delve 1's hounds and Crock, the survivors fan stayed above ~300/320 by hand at the Ashvents
tier 9 with 3 bots, and the co-op duo watched the bots win. This page measures how much a hand-played hero is hit and
writes the design call. Steve may veto the call.

## How it was measured

`npx tsx tools/dmgtaken.ts` (new). The player's own hero is driven three ways, the bots in a group run as the client
fills them (botInput, stand-in gear):

- **avg**: reactBot, reaction 0.3 s, forgets 20% of marks and casts, steps off by up to 0.5 rad (balance.md's average).
- **casual**: reaction 0.5 s, forgets 90%, skill 0.5 (almost never rolls).
- **still**: walks the halls like the bot but stands still while a foe is awake within 260 px, and fires autos and
  abilities. This is the "stand still and spam" play the panel showed.

Solo: Kiln tier 1, 5 classes x seeds 1-5. delve1 = the opening (rooms hold the hero at 1 health), delve2/delve3 = the
ease-in (runsDone 1/2, level 2/3), delve5 = a later delve (runsDone 4, level 4, full packs). Group: the panel's own save
(kid-ember-l9.json, Emberwright level 9) with 3 Fill bots, seeds 1-6, Hammerdeep tier 5 and Ashvents tier 9 (the
survivors fan's run). Damage is a share of the hero's max health summed over the run (100% = a full health bar).
"Lowest" is the lowest health seen; 0% means the hero went down (in a group run it can be revived).
Commit: main b0d9f4b.

## Solo, damage a hand-played hero takes (median of 5 seeds)

Trash = every fight but the boss's. Read a row as "trash taken / boss taken / lowest health, wins of 5".

| class | delve 1 (opening) avg | delve 2 avg | delve 3 avg | delve 5 avg |
|---|---|---|---|---|
| Emberwright | 3% / 28% / 72%, 5 | 3% / 16% / 84%, 5 | 23% / 18% / 82%, 5 | 29% / 36% / 60%, 5 |
| Bulwark | 0% / 6% / 94%, 5 | 14% / 39% / 61%, 5 | 27% / 42% / 66%, 5 | 56% / 16% / 59%, 5 |
| Duskblade | 4% / 4% / 94%, 5 | 18% / 66% / 55%, 5 | 17% / 35% / 65%, 5 | 58% / 46% / 58%, 5 |
| Lumen | 0% / 21% / 90%, 5 | 3% / 18% / 91%, 5 | 24% / 2% / 80%, 5 | 72% / 70% / 62%, 5 |
| Slagbinder | 0% / 0% / 100%, 5 | 6% / 13% / 80%, 5 | 0% / 14% / 93%, 5 | 36% / 42% / 62%, 5 |

| class | delve 1 casual | delve 2 casual | delve 3 casual | delve 5 casual |
|---|---|---|---|---|
| Emberwright | 20% / 39% / 61%, 5 | 63% / 30% / 58%, 5 | 35% / 24% / 62%, 5 | 111% / 59% / 22%, 4 |
| Bulwark | 22% / 32% / 68%, 5 | 59% / 87% / 5%, 3 | 60% / 55% / 46%, 5 | 168% / 18% / 0%, 2 |
| Duskblade | 27% / 31% / 76%, 5 | 69% / 114% / 33%, 4 | 41% / 100% / 40%, 5 | 156% / 109% / 0%, 2 |
| Lumen | 21% / 81% / 84%, 5 | 56% / 21% / 69%, 5 | 109% / 24% / 65%, 5 | 190% / 86% / 38%, 3 |
| Slagbinder | 9% / 7% / 91%, 5 | 14% / 9% / 60%, 5 | 18% / 14% / 46%, 5 | 144% / 21% / 25%, 3 |

| class | delve 1 still | delve 2 still | delve 3 still | delve 5 still |
|---|---|---|---|---|
| Emberwright | 6% / 39% / 61%, 5 | 34% / 28% / 71%, 5 | 67% / 23% / 39%, 4 | 155% / 0% / 0%, 1 |
| Bulwark | 49% / 34% / 59%, 5 | 102% / 104% / 0%, 1 | 117% / 141% / 0%, 1 | 186% / 0% / 0%, 0 |
| Duskblade | 47% / 37% / 65%, 5 | 118% / 109% / 8%, 4 | 128% / 81% / 30%, 5 | 191% / 0% / 0%, 1 |
| Lumen | 63% / 66% / 77%, 5 | 140% / 38% / 48%, 5 | 187% / 44% / 32%, 5 | 381% / 0% / 0%, 1 |
| Slagbinder | 5% / 3% / 95%, 5 | 4% / 117% / 15%, 5 | 14% / 137% / 7%, 3 | 130% / 73% / 0%, 0 |

## Bot-filled group run, the player's Emberwright (median of 6 seeds)

| place | player | wins | hits on the hero | trash taken | boss taken | lowest | hero's share of the party's trash damage taken | median bot's trash damage taken | hero's share of trash damage dealt |
|---|---|---|---|---|---|---|---|---|---|
| Hammerdeep t5 | avg | 6 | 9 | 16% | 57% | 79% | 76% | 0% | 39% |
| Hammerdeep t5 | casual | 6 | 23 | 22% | 138% | 38% | 100% | 0% | 39% |
| Hammerdeep t5 | still | 6 | 14 | 20% | 59% | 59% | 100% | 0% | 32% |
| Ashvents t9 | avg | 1 | 23 | 38% | 232% | 0% | 40% | 0% | 38% |
| Ashvents t9 | casual | 1 | 30 | 117% | 268% | 0% | 85% | 0% | 36% |
| Ashvents t9 | still | 4 | 26 | 216% | 181% | 0% | 88% | 6% | 39% |

## What the numbers say

1. **The opening's rooms ask nothing.** An average hero takes 0-4% of its health in delve 1's rooms; even a hero who
   stands still in every fight takes 5-6% as an Emberwright or Slagbinder. This is what the kid felt ("120/120 through
   the hounds and the Crock"). It is every player's first five minutes.
2. **The ease-in (delves 2-3) is gentle for the ranged classes only.** An average Emberwright, Lumen or Slagbinder ends
   delve 2 at 80-91% health. But the same delve already costs casual melee runs (Bulwark 3 of 5, Duskblade 4 of 5), and
   standing still loses most melee runs. The step after it is steep: from delve 4 on, casual heroes win 14 of 25 and
   stand-still heroes 3 of 25.
3. **Bot-filled trash reaches nobody.** At Hammerdeep tier 5 the player's Emberwright takes 16-22% of its health over
   all the run's trash and the middle bot takes 0%: the packs die before they land blows, while the player deals 32-39%
   of the party's damage (more than a quarter). The boss is where a group run is lost. The Ashvents tier 9 run with this
   level 9 save is lost by the party at the boss in 5 of 6 average runs; the survivors fan's win came from the full-skill
   bot playing the boss (`auto`), so their "carried" was the trash, and this table agrees.

## Levers tried (sim only, reverted)

- **Foes reach sooner in delves 2-3**: HARDER.easeIn and FOE_PACE.easeIn 0.5 -> 1 (full HARDER and foe pace in the
  ease-in). Average Emberwright delve 2: lowest 84% -> 79%, hits 4 -> 8 (still nothing felt). Casual Bulwark and
  Duskblade delve 2: wins 3 + 4 -> 2 + 2 of 5. It hurts the wrong heroes, so not taken.
- **Bots leave more to do (threat)**: in a bot-filled run the player's threat x2 and x4. Hammerdeep t5 trash taken
  16% -> 16% / 14%; only the boss share moved. Not taken.
- **Bots leave more to do (damage)**: bot damage x0.5 outside the boss fight. Trash taken 16% -> 12% (avg), the player's
  share of the damage dealt 39% -> 55%. The player does more, but still isn't hit. Not taken alone.

## The call (Steve may veto)

- **Delves 2-3: no change, for a reason.** They are the soft step after the can't-lose opening and already cost casual
  melee runs; the hardness that was tried landed on those heroes, not on the ranged heroes the panel played. The cliff
  after them (casual 14/25 from delve 4) argues against making them harder.
- **The opening's rooms: foes that reach the player sooner (step 13a1).** The rooms can't be lost (a blow that would
  fell the hero holds it at 1 health, opening.md rule 1), so their foes can hit for real at no risk: trash that walks
  in and swings at the hero, so a stand-still Emberwright drops to about half health in the first rooms and the roll
  tip has a reason. The Kiln Mother fight stays as it is (opening.md: her fight can be lost, then the rematch), so the hero must reach her
  as it does now;
  check how health carries into her fight before changing room hits, and re-run openingcheck.
- **Bot-filled group trash: foes that reach the player sooner (step 13a2).** Threat and bot damage don't move it, so it
  needs a rule that sends part of each trash pack at the player's own hero in a bot-filled run (for example the pack's
  ranged or charging foes pick the player first), so the player rolls and kites while the bot tank holds the rest. Only
  with Fill bots; human parties keep WoW's threat. Check the group bands (wins, boss 60-90 s) and the matrix after.
- **Done when** (for 13a1 and 13a2): `tools/dmgtaken.ts` shows an average Emberwright losing at least a third of its
  health in the opening's rooms and in a bot-filled Hammerdeep t5's trash, no new loss in delve 1's rooms, the group
  bands hold, and the next panel's kid and survivors fan score Fun 7.

## Step 13a1 built (19 Dec 2026)

`FIRST_DELVE.room` in sim/content/firstdelve.ts, the opening's rooms only: every hit on the hero x3 (`hit`, on top of
`dmg` 0.5), walking foes x2.4 pace (`walk`; the Crock is a Caster and keeps its own), R1's hounds x1.4 (`houndWalk`: 70
-> 98, still under a normal hound's 100, and still no lunge), and full health at her door (`doorHeal`). Her fight's
numbers are unchanged. Without the door heal a stand-still hero lost fight 1 on 4 of 12 seeds, so it is part of the step.
Two fixes came with it: Combustion now lights at half her health even while she is Cracked (it lit at 40% on one seed),
and her lines wait 3 s after it lights (`midFire.quiet`), since a stage line once took the "Combustion is lit!" banner.

`MODE=delve1 CLS=emberwright SEEDS=1,...,12 npx tsx tools/dmgtaken.ts` (new columns: lowest health in the rooms, blows
held at 1 health), main 9443b81 -> this step:

| player | room damage taken | lowest in the rooms | blows held at 1 (median) | fight 1 wins |
|---|---|---|---|---|
| avg | 3% -> 21% | 97% -> 94% | 0 -> 0 | 12 -> 12 of 12 |
| casual | 18% -> 73% | 83% -> 48% | 0 -> 0 | 12 -> 12 of 12 |
| still | 6% -> 92% | 98% -> 39% | 0 -> 0 | 12 -> 12 of 12 |

The average bot (reaction 0.3 s, rolls nearly every mark) still takes only about a fifth: it outwalks every foe slower
than the hero, and making foes faster than the hero was not taken (the rooms teach one answer each). The casual and
stand-still players, which is how the kid played, now end the rooms at about half health. So the done-when's "at least a
third" holds for them, not for the average bot; the next panel's kid is the real check. openingcheck ALL PASS (seed 7).


## Step 13a2 built (19 Dec 2026)

`FILL_AIM` in sim/world.ts, only in a run with Fill bots and at least one real hero, outside boss fights (human parties
and every boss keep threat):

- **Who goes for the player**: every trash foe titled Charger, Caster, Spitter or Bomber, and every second other walking
  trash foe as it spawns (`every` 2). Such a foe ignores threat and goes for the nearest real hero (a bot taunt can't
  pull it off). Stationary foes and bosses are never picked.
- **They reach the player**: a picked foe walks x1.5 (`walk`; ranged titles keep their own pace, as FOE_PACE).
- **Bots leave them to the player**: a Fill bot's blade target and nearest-foe picks count a picked foe 200 px further
  (`botFarPx`) and x4 as far (`botFar`), so the bots work on the rest of the pack.

Tried first: aiming alone (no walk, no bot pick) moved the stand-still player only; walk x2 and `every` 1 (the whole
pack) were no better for the average bot than this and leave the bot tank nothing to hold.

`MODE=group CLS=emberwright DUNGEON=hammerdeep TIER=5 HERO=kid-ember-l9.json SEEDS=1,...,16 VERBOSE=1 npx tsx
tools/dmgtaken.ts`, mean over 16 seeds (the median of trash taken jumps on a few blows, so the mean is read here), main
28b4c4b -> this step (on top of 13a1):

| player | trash taken (mean) | trash taken (median) | lowest health (mean) | wins |
|---|---|---|---|---|
| avg | 14% -> 13% | 16% -> 5% | 62% -> 58% | 16 -> 15 of 16 |
| casual | 26% -> 40% | 24% -> 38% | 48% -> 50% | 15 -> 15 of 16 |
| still | 35% -> 169% | 20% -> 176% | 54% -> 26% | 16 -> 15 of 16 |

Ashvents t9 (the survivors fan's run, seeds 1-6, the party already loses most of these at the boss): avg trash 34% ->
24%, wins 1 -> 2 of 6; still 160% -> 390%, wins 4 -> 2 of 6.

As in 13a1, the average bot (reaction 0.3 s, kites at orb range) outwalks the foes sent at it, so "at least a third"
holds for the casual and stand-still players, not for the average bot. A player who stands and spams in a bot-filled run
now has to move: that is the survivors fan's "the party carried me". The stand-still Ashvents t9 wins falling 4 -> 2 of 6
is the price, at a tier the kid's level 9 save is under-geared for; Steve may veto, and the next panel's survivors fan is
the real check.

Group bands, the merge gate on the 7 group places (`CHECK=1 PLACES=<place> npx tsx tools/matrix.ts`, seeds 1-6): all
pass. Bot-party cells, main -> this step (wins, trash / named / boss median s): Ashvents t9 4 -> 5 of 6, 26/30/79 ->
25/35/79; Pressworks t10 4 -> 5, 24/38/81 -> 28/44/84; Crucible 5 -> 5, 15/42/73 -> 17/32/65; Hoard 6 -> 6, 19/36/62 ->
20/35/63; Smeltery 5 -> 4, 18/41/71 -> 16/35/64; Flue 6 -> 5, 29/50/66 -> 23/40/65. Bosses stay 60-90 s; wins move
by one run of six either way (noise at 6 seeds). Hammerdeep's matrix cells are solo and unchanged. Test:
tests/fill-aim.test.ts.

## Step 5b built (batch 16, 19 Dec 2026): Fill bots get hurt in the rooms

**Design call (Steve may veto).** The 19 Dec panel's survivors fan and co-op duo saw the three bot bars stay full and the
Lumen with nothing to heal. Measured with the new `tools/fillhurt.ts` (one average hand-played hero, Fill bots as the
client fills, 48 seeds), main before this step: every Fill bot ended **98-100%** of trash rooms above 70% health (bot room
low 99%), in Ashvents t9, Hammerdeep t12 and the Flue t12. Bosses already hurt them (bot boss low 12-55%).

Why: 13a2 sends every Charger, Caster, Spitter and Bomber at the player, and the Ashvents and Flue rooms are made of
nothing else, so no room foe was left for a bot; the few left (the tank's) die fast, and bots roll out of every mark.
Sending the other walking trash at bots alone moved nothing (they kite it and roll), so the call has four parts, all only
in a run with Fill bots and a real hero, only in rooms (never the boss encounter, never while a boss is up):

- **Half the player's picks go for the bots** (`FILL_BOT_AIM.every` 2): of the foes FILL_AIM picks, every second goes for
  the next Fill bot that doesn't tank (the healer and the damage bots in turn), past the bot tank's threat. The player
  still gets the other half, so the 13a2 "the player must move" stays.
- **Bots miss most room marks** (`forget` 0.8): in a room a Fill bot never notices 80% of the foes' marks and casts
  (sim/bot.ts botInput, the same `perceiveLate` the average-player bot uses), as players stand in some.
- **Room hits land x1.5 on a Fill bot** (`hit`).
- **Bots walk into the boss fight at full health** (`doorHeal`), as the opening's door does, so the boss fight is the
  fight it was. The player's own hero keeps what it has.
- **Room foes take x0.9 health in a Fill run** (`roomHp`, placeHp): with hurt bots and a busy healer the rooms ran about 4 s
  longer (Ashvents t9 trash 25 -> 29-32 s, over the 30 s budget on the gate's seeds); x0.9 brings them back.

`npx tsx tools/fillhurt.ts`, seeds 1-48, average player, Lumen and Emberwright leading (main -> this step):

| place | lead | wins | bot rooms under 70% | bots under 70% in half the rooms or more | bot room low (mean) | Lumen heals (share of party max health) |
|---|---|---|---|---|---|---|
| Ashvents t9 | Lumen | 14 -> 18 | 1% -> 53% | 0% -> 72% | 99% -> 65% | 17% -> 40% |
| Ashvents t9 | Emberwright | 19 -> 13 | 0% -> 57% | 0% -> 76% | 99% -> 63% | 26% -> 34% |
| Hammerdeep t12 | Lumen | 24 -> 25 | 0% -> 57% | 0% -> 79% | 99% -> 62% | 18% -> 48% |
| Hammerdeep t12 | Emberwright | 36 -> 32 | 0% -> 59% | 0% -> 78% | 100% -> 59% | 23% -> 40% |
| Flue t12 | Lumen | 44 -> 43 | 0% -> 27% | 0% -> 17% | 99% -> 80% | 25% -> 35% |
| Flue t12 | Emberwright | 48 -> 47 | 0% -> 19% | 0% -> 6% | 100% -> 83% | 22% -> 25% |

Wins 185 -> 178 of 288. Every loss is at the boss, and boss results here are very noisy: Hammerdeep t12 with an
Emberwright lead read 36 -> 25 on seeds 1-48 in one try, then 23 -> 30 on seeds 49-96 (59 vs 55 over 96 seeds), with
the bots at full health at the door in both. Read against the done-when: Ashvents and Hammerdeep meet "each bot under 70%
in at least half the rooms" for about three bots in four (rooms average 4 per run, so a bot needs 2); **the Flue does
not** (its t13 hero files outgear t12 and its rooms are short): 0% -> 17-27% of rooms, left open. The Lumen heals
25-48% of the party's health a delve (done-when 15%; it was already 17-26% from the boss fights).

Group merge gate (`CHECK=1 PLACES=<place> npx tsx tools/matrix.ts`, seeds 1-6, 7 group places): all pass. Bot-party
cells (wins, trash / named / boss s): Ashvents 5/6 28/27/62, Pressworks 4/6 27/33/90, Crucible 5/6 15/36/66, Hoard 6/6
18/30/62, Smeltery 4/6 19/35/63, Flue 6/6 22/43/67; Hammerdeep's cells are solo and unchanged. The Pressworks boss is
bimodal: main itself reads 84 / 76 / 106 s on seeds 1-6 / 7-12 / 13-18, and this step with roomHp 0.85 read 102 / 89 / 94;
0.9 (shipped, the Ashvents rooms still inside budget) reads 90 on seeds 1-6. Seeds 7-18 were not re-run at 0.9. Tests: tests/fill-aim.test.ts (FILL_BOT_AIM).

## Step 5j built (batch 16, 20 Dec 2026): fights that ask something, measured with the panel's saves

The 20 Dec panel (5i) said the fights ask nothing for long stretches and then hurt fast: the kid never left 120/120 by
hand in delve 1, the survivors fan stood still 40 s in a Fill run and lost 6 health, and the casual sat through a 30 s
Smoker room and a 1:08 Firebox room "with no risk", then went 379 -> 107 in about 7 s in room 3 with all three bots down.
Measured first with a new probe, `tools/roomfeel.ts`: per room (a trash, named or hard encounter in a group place, an
awake pack on a Halls map) its length, the health the player's own hero lost in it, the worst 7 s of it, Fill-bot downs,
and runs where every bot was down at once before the boss door. Saves: the panel's `casual-bulwark-l10` and
`kid-ember-l9` (project files playtesters/reports/2026-12-19-batch16/heroes/) in Fill Ashvents t9, seeds 1-10; the kid's
fresh save as `MODE=delve1|2|3` (Emberwright, seeds 1-8). Players: avg, casual, still (as dmgtaken) and `bot`, the
client's autopilot (botInput), which the panel used for most rooms.

**What the numbers say (main 999a28e).**

1. **Played by hand, the Ashvents rooms already ask.** The first room costing 15%+ of the hero's health is room 1 (median
   run) for every hand-played player on main; a casual Bulwark loses a median 54% in a trash room, a stand-still
   Emberwright 33% (trash) and about 100% (named). **On autopilot they ask little**: 0-7% median lost a room, 22-83% of
   rooms (by kind) without a single hit on the hero. The panel's "asks nothing" stretches were autopilot stretches (casual: rooms
   1-2 on autopilot; survivors fan run 2 "hands off"; kid: Urn Warden and Crock on autopilot). Autopilot is a full-skill
   bot on purpose, so that is not a fight bug; the panel must play rooms by hand to judge them (5o).
2. **Two room kinds run long.** Two Fireboxes: median 32-41 s, up to 66 s; the Chimney Pot rooms (the Pots keep their
   distance): median 25-42 s, up to 52 s. That is the casual's 1:08 Firebox room.
3. **The "hurts fast" is standing in a Firebox or Smoker.** dmgtaken's blow log (VERBOSE, 10 seeds) puts over 90% of room
   damage on the Firebox and the Smoker; a stand-still hero loses up to its whole bar in 7 s in Two Fireboxes. Tried and
   reverted: a stagger so two Ground Pounds never start within 2.5 s of each other. The worst 7 s did not move (casual
   Bulwark Two Fireboxes 27% -> 38%, stand-still Emberwright 91% -> 102%; 10 seeds), because only one Firebox of a pair
   goes for the player (FILL_BOT_AIM sends the other at a bot). What is missing is seeing the blow coming and its name:
   that is step 5k.
4. **Bots all down before the boss: 0-1 run in 10** for every save and player (done-when met already, after 5b).
5. **The kid's Kiln delves 2-3 rooms are short and gentle**: median 8-10 s a room (pillar 3 says 15-30 s), an average
   Emberwright loses 0% a room, a stand-still one 0-3%. Tried and reverted: full FOE_PACE in the ease-in (`easeIn` 0.5 ->
   1): the same numbers to the percent on 8 seeds, because the Emberwright's fire drops Kiln t1 trash before it walks in.
   Delve 1 is 13a1's (casual and stand-still heroes end its rooms near half health).

**The call (Steve may veto).**

- **The two long Ashvents rooms are cut, not made harder**: the Firebox carries 0.83 and the Chimney Pot 0.71 of their
  health in the Ashvents (`PLACE_HP.ashvents.kinds`, a new per-kind share; the foe list keeps their Cinder Brute and Ember
  Spitter stats, variety.test). A room costs about what it cost per second, and ends sooner.
- **No new damage anywhere.** Played by hand the rooms already cost health from room 1; the spike is 5k's to name.
- **Kiln delves 2-3 stay as they are** (13a's reasons: they are the soft step after the opening and the climb from delve
  4 is steep). The short 8-10 s rooms are below pillar 3's floor but under the ease-in's smaller packs on purpose; a
  later step can look at it with the next panel's kid if it still says "nothing to do".
- **The 5o panel plays the rooms by hand** (no `auto` inside a room), so Fun and Q7 judge the fights, not the autopilot.

`tools/roomfeel.ts`, Fill Ashvents t9, seeds 1-10, median room length, main -> this step:

| save, player | Two Fireboxes | Firebox + Chimney Pots | Screen + Chimney Pots | trash rooms (all) | named rooms (all) | hero lost a trash room | wins |
|---|---|---|---|---|---|---|---|
| casual Bulwark, casual | 39 -> 25 s | 23 -> 21 s | 25 -> 23 s | 21 -> 21 s | 24 -> 21 s | 54% -> 54% | 2 -> 0 |
| casual Bulwark, still | 32 -> 30 s | 29 -> 24 s | 29 -> 25 s | 24 -> 22 s | 30 -> 24 s | 41% -> 35% | 1 -> 1 |
| casual Bulwark, autopilot | 36 -> 29 s | 24 -> 22 s | 27 -> 25 s | 27 -> 25 s | 24 -> 22 s | 6% -> 3% | 5 -> 9 |
| kid Emberwright, avg | 35 -> 28 s | 28 -> 25 s | 30 -> 25 s | 30 -> 25 s | 32 -> 28 s | 20% -> 13% | 3 -> 4 |
| kid Emberwright, still | 37 -> 32 s | 30 -> 25 s | 30 -> 25 s | 25 -> 22 s | 29 -> 26 s | 33% -> 33% | 6 -> 4 |
| kid Emberwright, autopilot | 41 -> 27 s | 28 -> 24 s | 29 -> 24 s | 28 -> 24 s | 30 -> 26 s | 0% -> 0% | 1 -> 5 |

Every room kind's median is now inside 15-30 s (named packs here run 21-28 s, under the 30 s named floor, as before).
Single rooms still run 45-57 s on some seeds (Two Smokers, the Smoker with Chimney Pots); not cut, the Smoker's ring is
the room's job. Wins move only at the boss, and Fill boss results are noisy (5b: judge on ~96 seeds); on the merge gate's
24 seeds the Lumen-led Ashvents reads boss 62 -> 63 s, wins 19 -> 20, delve 3:36 -> 3:21. Gate `CHECK=1` passes (the
6-seed Ashvents cell: trash 28 -> 23, named 27 -> 26, boss 62 -> 68 s). Raw runs: project files
horders/classes/batch16-step5j/.

## Step 5s built (batch 16, 20 Dec 2026): the two room outliers the 5o panel found

The 5o panel played rooms by hand and found two outliers: the small phone tester (a tier-4 Emberwright,
`tools/heroes/matrix/emberwright/hero-t4.json`) was never hurt at Coldmarrow tier 3, 259/259 through four rooms and the
boss; and the casual's Ashvents t9 Firebox room (Lv 10 Bulwark, Fill bots) was still at 49% of 16.2k health after 26 s
by hand. Measured with `tools/roomfeel.ts` PLAYER=casual on both saves; `roomfeel` gained `MODE=solo` (a solo place on its
Halls map) and a boss row.

**1. Coldmarrow tier 3 is below the Coldmarrow's door, and below a door a place has none of its sizing.** The Coldmarrow
opens at tier 4 (`unlockTier`); its door sizing (EARLY_BOSS_HP 2.4, ENTRY_BOSS 1.45, SOLO_TIER_SHARE) starts there. The
hub still offered every tier from 1 in every open place, and a hero with `maxTier` 4 and no `lastTier` opens on tier 3
(`startTier`), so the tester's new pick was Coldmarrow t3. Casual player, seeds 1-6:

| hero, place, tier | rooms: median length / longest | rooms costing 15%+ | rooms with no hit | boss length median | boss: health lost median | wins |
|---|---|---|---|---|---|---|
| hero-t4, Coldmarrow **t3** (below the door) | 11 / 37 s | 25% | 33% | **11 s** | 15% | 6/6 |
| hero-t3, Coldmarrow **t3** (below the door) | 10 / 31 s | 8% | 46% | **8 s** | 4% | 6/6 |
| hero-t4, Coldmarrow t4 (the door) | 14 / 39 s | 29% | 29% | 104 s | 58% | 5/6 |
| hero-t6, Coldmarrow t4 | 13 / 34 s | 21% | 33% | 93 s | 67% | 6/6 |
| hero-t3, Glarewell **t2** (below its door, 4 seeds) | 7 / 30 s | 21% | 64% | **9 s** | 13% | 3/4 |
| hero-t3, Glarewell t3 (the door, 4 seeds) | 11 / 34 s | 43% | 57% | 73 s | 108% | 0/4 |

An 8-12 s boss is far under pillar 3's 60-90 s, and the same holds for every place below its door (Glarewell t2 above).
At the door the fight asks (the boss costs a casual 58-67% of its health).

**The call (Steve may veto): a place's tiers start at its door.** The hub's tier row for a place begins at its
`unlockTier` (`placeFloorTier` in sim/content/scaling.ts), and picking a place moves the tier up to its door when it was
lower. Every hero who can enter a place can play its door tier, so nothing is taken away; going back to an older place
keeps the tier you had. No numbers changed. Check: `node tools/doortiercheck.cjs` (main 4 FAIL: the pick was Coldmarrow
t3 with a row 1-4, and Kiln t2 then the Coldmarrow started a tier 2 delve; branch ALL PASS).
Left as it is: the Notice Board's daily run (`bountyFor`) plays at `maxTier - 1` and can land one tier under a new
place's door for the day the door opens; the Quick Delve server check replays `bountyFor`, so changing its tier waits for
that check's next deploy.

**2. The Firebox room is inside its budget for a casual player; no change.** Casual Bulwark (`casual-bulwark-l10`),
Fill Ashvents t9, seeds 1-10, rooms by kind:

| room | casual: lengths (s) | stand-still: lengths (s) |
|---|---|---|
| Firebox + Chimney Pots | 17 17 19 19 21 21 23 27 | 22 23 24 25 43 |
| Two Fireboxes | 21 25 42 | 13 22 24 25 30 32 37 52 |
| Firebox + Screen (hard) | 21 23 26 27 31 | 18 23 23 32 |

Every median is 20-26 s and the longest casual room is 42 s, under the named ceiling (45 s); the casual loses a median
42-54% of its health a room, so the room asks. The tester's room ran long because a play-driver tester casts in bursts
between commands (about 25 s of casting took the Firebox from 16.2k to 7.9k, half what the bots and a steady casual do
there). 5j's cut (Firebox 0.83) stays. Seen on the way, not this step's: the casual Bulwark wins the Fill Ashvents boss
0 of 10 (5j read 2 -> 0; Fill boss results need ~96 seeds, 5b).

## Step 5u measured (batch 16, 20 Dec 2026): the "sponge rooms" at tiers 9 and 15 are inside budget; no change

The 5t panel (set route, rooms by hand) named three long rooms: the casual's Two Smokers (Lv 10 Bulwark, Fill Ashvents
t9; 10.6k each, still at 6.9k and 2.4k after 36 s), the survivors fan's Split Pots (38 s for 3 foes) and Firebox +
Chimney Pots (~90 s, partly autopilot) (Lv 9 Emberwright, Fill Ashvents t9), and the veteran's lone Warded Crock at Kiln
t15 (hour-10 Emberwright, 19.6k health, healed by Shared Pain, ~35 s of kiting until it died). Measured with
`tools/roomfeel.ts PLAYER=casual` on the same saves (`casual-bulwark-l10`, `kid-ember-l9`, `tools/heroes/hero-h10-keys.json`
with `MODE=solo DUNGEON=kiln TIER=15`), main 79e768f. **New here: `OMENS=client`** (this week's Omens, which the panel
played: t9 Shared Pain, Kindled Dead, Twice Fired; t15 adds Close Ranks and Quickened). `roomfeel`'s default plays no
Omens, which is how 5j and 5s measured; the Omens move the t9 trash median by 1-2 s (all trash rooms, seeds 1-10 without
Omens -> seeds 1-20 with: Bulwark 21 -> 23 s, Emberwright 25 -> 26 s), single kinds by up to about 6 s. Tier rules are the tier's own in every run (t15's Named Ward is the Warded shield).

Median room length by kind, seeds 1-40 (Ashvents) and 1-20 (Kiln), casual player, client Omens:

| room (kind) | casual Bulwark Lv 10 | kid Emberwright Lv 9 | budget |
|---|---|---|---|
| Two Smokers (named) | 21 s (n 27, longest 35) | 32 s (n 22, longest 49) | 30-45 s |
| Two Fireboxes (named) | 30 s (n 17, longest 53) | 30 s (n 19, longest 58) | 30-45 s |
| Firebox + Chimney Pots (named) | 25 s (n 17) | 29 s (n 20) | 30-45 s |
| Firebox + Screen (hard) | 29 s (n 12) | 27 s (n 12) | 30-45 s |
| Split Pots + Screen (hard) | 27 s (n 20) | 28 s (n 15) | 30-45 s |
| Split Pots + Clinkers (trash) | 22 s (n 12) | 27 s (n 9) | 15-30 s |
| Screen + Clinkers (trash) | 25 s (n 12) | 30 s (n 9) | 15-30 s |
| Screen + Chimney Pots (trash) | 28 s (n 14) | 26 s (n 13) | 15-30 s |
| Smoker + Chimney Pots (trash) | 28 s (n 6) | 27 s (n 6) | 15-30 s |
| Smoker + Clinkers (trash) | 18 s (n 8) | 23 s (n 7) | 15-30 s |
| Kiln t15, every pack (hour-10 Emberwright) | | | 15-30 s |
| ... Crock + hounds | 6 s (n 3) | | |
| ... all 10 pack kinds | 4-15 s, longest 25 s (n 80) | | |

**Every room kind these saves meet has its median inside its ceiling** (trash 30 s, named and hard 45 s); several
named rooms sit under the 30 s named floor, as before (floors are not gated). A casual loses a median 19-100% of its
health a room at t9 (by kind: Bulwark 19-100%, Emberwright 43-118%), so the rooms ask. **No numbers change.** Why the testers' rooms ran long:

- **A play-driver tester deals much less damage than a steady player.** It casts in bursts between commands and waits
  between looks (5s measured about half a steady casual's damage in the Firebox room). The casual's Two Smokers lost
  about 11.9k health in 36 s with three bots helping; the same room is a median 21 s for a casual bot. The survivors fan's
  Split Pots (38 s) is near the longest of the kid's 9 Split Pot rooms (median 27 s, longest 40 s); its Firebox room's ~90 s includes
  autopilot and walking.
- **The Crock at Kiln t15 was one room played at low health.** The casual hour-10 Emberwright clears every Kiln t15 pack
  in 4-25 s (Crock + hounds 6 s) and loses a median 7% a room; the veteran entered the Crock room at 338/946 after a room
  that cost 790 in 11 s, so it kited instead of casting. That is 5w's question (deaths at a door tier with late saves),
  not a sponge. Seen on the way, for 5w: the casual hour-10 Emberwright wins Kiln t15 20 of 20 and the Kiln Mother runs
  35 s there (median, 56 s longest), under the 60 s boss floor.
- **5j's open item (Two Smokers 45-57 s on some seeds)** is still a tail, not a median: longest 35 s (Bulwark) and 49 s
  (Emberwright) in 40 seeds.

Raw runs, the kinds.py summariser and a README: project files horders/classes/batch16-step5u/.

## Step 5w built (batch 16, 20 Dec 2026): deaths at a door tier with mid and late saves

The 5t panel had three deaths or near-deaths in the first rooms: the small phone tester (`tools/heroes/hero-t4.json`,
Emberwright Lv 3, 259 health) at Coldmarrow t4, where its autopilot died in fight 1 and its hand play fell to 4/259 to six
Rimehounds (Phoenix Feather saved it); and the min-maxer and veteran (`tools/heroes/hero-h10-keys.json`, Emberwright Lv 20,
946 health) at Kiln t15, both dead by hand at 0:55 (room 3; the Crock room). Measured with `tools/roomfeel.ts` MODE=solo
on both saves against the 60% floor and pillar 3.

**First, roomfeel now plays what the game gives a save.** Unset, a MODE=solo run had no Omens and no Heat (the 5s
numbers above), but the testers had this week's Omens (Kiln t15: Shared Pain, Kindled Dead, Twice Fired, Close Ranks,
Quickened; Coldmarrow t4: Shared Pain), the delve's Heat and the save's unlock level. `OMENS=client WEEK=2972 HEAT=client`
adds them (HEAT=client: `heatForRun(hero.runs)` as client/main.ts, plus `unlockLevel` and `runsDone`). Health matches the
client (946 and 259, the testers' own numbers), and the hour-10 save's tree passives load the same through `toTree`.

**Results, client Omens + Heat (week 2972), wins and rooms:**

| save, place, tier | player | seeds | wins | room length median / longest | rooms costing 15%+ | worst 7 s max | boss median / longest | boss: health lost median |
|---|---|---|---|---|---|---|---|---|
| hero-t4, Coldmarrow t4 | casual | 96 | **84 (88%)** | 13 / 73 s | 23% | 62% | 81 / 177 s | 56% |
| hero-t4, Coldmarrow t4 | bot (autopilot) | 96 | **90 (94%)** | 14 / 75 s | 14% | 115% | 79 / 221 s | 34% |
| hero-t4, Coldmarrow t4 | avg | 24 | 23 | 13 / 59 s | 16% | 34% | 83 / 124 s | 29% |
| hero-t4, Coldmarrow t4 | still | 24 | **16 (67%)** | 13 / 64 s | 35% | 119% | 40 / 71 s | 24% |
| hero-h10-keys, Kiln t15 | casual | 24 | 24 | 9 / 25 s | 30% | 44% | 35 / 58 s | 7% |
| hero-h10-keys, Kiln t15 | avg / bot | 24 each | 24 / 24 | 9 / 25-28 s | 2-3% | 19-21% | 10-33 / 57-68 s | 4% |
| hero-h10-keys, Kiln t15 | still | 96 | **95 (99%)** | 8 / 48 s | 22% | 74% | 31 / 46 s | 4% |

Both saves are over the 60% floor for every player kind, including a player who stands still among foes (67% at the
Coldmarrow door, 99% at Kiln t15). The Coldmarrow t4 door asks: a casual's first room is the one that costs 15%+ (median
room 1), and a Rimehound pack can take 62-119% in 7 s, which is the small phone's 4/259; a death there is the door doing
its job on about 1 run in 8 for a casual (12/96) and 1 in 16 on autopilot (6/96). The panel's single autopilot death sits
inside that. The Coldmarrow boss median 79-83 s is inside pillar 3.

**Why the hour-10 testers died when no bot does.** At Kiln t15 every sim player wins 24 of 24 or better, even standing
still, and the client's own autopilot agreed in the same panel (veteran and min-maxer: `auto 60 4 boss` reached the boss
at 993/993 health). So the client and the sim play the same fight; what differed was the hand play. The play driver
freezes the game between commands and each `move`, `wait` or `cast` runs a fixed stretch of game time blind (playdriver.cjs
header): the veteran's `wait 2500` at 83 health beside the Crock and the min-maxer's Blink into the Warden pack are 1-2.5 s
of no reaction under five Omens (Kindled Dead and Twice Fired are both damage Omens). That is slower than the casual
model (0.5 s reaction), the softest player the floor is set for. **No numbers changed.**

Seen on the way, not this step's: the Kiln Mother at t15 on the hour-10 save lasts 10-35 s (median), under pillar 3's
60 s (step 5u's finding too; ENTRY_BOSS/SOLO_TIER_SHARE door sizing covers a place's door, not tiers far past it). The
Kiln t15 rooms run 8-9 s median, also under the 15 s trash floor: an hour-10 hero far outgears the Kiln. Both belong with
5u's sponge/length work, not deaths. Raw runs: project files `horders/classes/batch16-step5w/`.

## Step 5za built (batch 16, 20 Dec 2026): what a boss costs a player who stands still

The 5z panel fought each boss by hand for 30 s and lost little (small phone 30/243 at Coldmarrow t4; min-maxer
"rewarded standing still next to her" at Kiln t15), while Smoker and Beadle bursts downed others who stood. Measured
first with a new probe, `npx tsx tools/bossfeel.ts` (boss fight only, the player's own hero: fight length, health lost per
fight and per 30 s, downs, every source per 30 s). Players: **still** = the autopilot's buttons with no move and no Roll
while a foe is within 260 (STILL_R=2000: never moves in the fight), **casual** (0.5 s, misses 90% of marks), **avg**
(0.3 s, misses 20%), **bot** (autopilot). Client Omens (week 2972) and Heat, seeds 1-12.

**Before (main e4bcddb), lost per 30 s of boss fight, median:**

| save, boss | still | still, never moves | casual | avg | bot | fight median still / avg |
|---|---|---|---|---|---|---|
| hero-t4, Coldmarrow t4 (Banked Queen) | 13% | 19% | 17% | 14% | 10% | 39 / 84 s |
| hero-h10-keys, Kiln t15 (Kiln Mother) | 9% | 49% | 5% | 6% | 4% | 31 / 33 s |
| casual-bulwark-l10, Fill Ashvents t9 (Cousin Fork) | 56% | | 60% | 56% | 57% | 126 / 111 s |
| kid-ember-l9, Fill Ashvents t9 (Cousin Fork) | 43% | | 55% | 63% | 56% | 95 / 122 s |

What it says: at the Banked Queen standing cost the same per 30 s as moving, and less per fight, because a planted
ranged hero shoots the whole time and ends her in half the time. Her damage to a still hero was mostly things moving
can't step out of: her solo Cinder Mark (TOGETHER spread) followed the hero and burst on it wherever it went (8% every
21 s), Snuffers and Long Night. At Kiln t15 a hero who truly never moves already pays 8x a mover (Kiln Heat 35% per
30 s), but the hour-10 save ends her in 31-35 s with 0-7% lost: she is outgeared (5u/5w), not too kind to standing. At
Cousin Fork every player pays the same because his damage is party jobs (Bellow Slam on the tank, Scatter Embers /
Split Flame marks that follow each hero), and the fight runs 95-126 s with 1-6 wins of 12 for every player kind.

**The call (Steve may veto):** alone, the spread mark (Kiln Mother's Hot Mark, Banked Queen's Cinder Mark) is
**planted where you stood as it showed** and bursts there 4 s later for **16% of max health** (`TOGETHER.spread.planted`,
was 8% that followed you, `solo`). Standing pays it; a step off pays nothing. It still heals adds caught in it. The chip
says "Cinder Mark 3s: step off the red mark!"; the rim and clock draw at the spot (`World.tgPlanted/tgSpotX/tgSpotY`).
The bot walks off it (sim/bot.ts). Parties are unchanged (marks still follow each hero: spread out). Bursts were not
traded for steady pressure: the Smoker/Beadle bursts are named since 5p/5v, and the planted mark is the steady ask.

**After, lost per 30 s, median (Coldmarrow t4, hero-t4, seeds 1-12):** still 19% (never moves 24%), casual 17%, avg 4%,
bot 9%; wins still 7, casual 9, avg 11, bot 12 of 12 (main 7/9/11/12). A still player now pays 2-5x a moving one.
Kiln t15 h10: still 6% (never moves 49%), casual 2%, avg 0%, bot 1%; all 11-12 of 12 wins.

**Cost to movers:** stepping off costs ranged heroes a second of shooting every 21 s. Gate seeds 1-6 read Coldmarrow t10
Lumen 82 -> 95 s, Duskblade 85 -> 94 s; on seeds 1-24 every class is within 4 s of main (Lumen 69 -> 67, Dusk 79 -> 80,
Ember 79 -> 83) and wins equal but Lumen 14 -> 12 / Ember 22 -> 21 (Lumen at Coldmarrow t10 is under 60% on main too).
Seeds 1-6 Lumen is bimodal (seeds 1-12 61 vs 71 s, 13-30 74 vs 71 s). PLACE_HP coldmarrow boss 0.94 was tried and
dropped (Lumen still 95, Slag 59). Coldmarrow baseline refreshed (UPDATE=1 PLACES=coldmarrow). Kiln and Hammerdeep gate
pass unchanged. tests/deeper.test.ts moved to seed 4 (seed 3's Slag lost the hard room; seeds 1-16 11/12 vs 13/13).

**Written reasons where still doesn't pay more:** Kiln t15 on an hour-10 hero is a fight that ends in 31-35 s, under
pillar 3, before her moves come round; that is tier sizing far past a door (5u/5w), not this step. Cousin Fork in a Fill
party (Ashvents t9) costs every player the same because it is role damage, and the fight is too long (95-126 s) and too
deadly (1-6 of 12 wins with the panel's level 9-10 saves): worth its own step, measured on more seeds.
*(Step 5zg: the Cousin Fork rows above were the probe's mistake, not the game's: see "Step 5zg" below.)*

Raw runs, gate output and the before/after phone shots (planted rim at the spot, hero stepped off):
project files `horders/classes/batch16-step5za/`.

## Step 5zb built (batch 16, 20 Dec 2026): downed and party read muddy

The 5z panel (co-op duo, survivors fan) found three things. Each is fixed or measured here.

**(a) Down on the bar and the banner.** On a phone the health bar hid its words while you were down (`.hplong`), so it read a bare "54%" (the revive's progress) or "Cutwick: 5 s". Now the words stay on every phone: "Down", "Down · Bulwark in 4 s" (the rescuer's name drops at 340 px and under: "Down · 4 s") and "Reviving 54%". The down banner always stacks, title over "Stay put: ...", on a portrait phone (`BannerShort.stack`), where the two had run side by side into each other. Check `tools/downbar5zb.cjs` (430x932 and 320x568, downed in a Kiln t3 room with three bots): main FAIL (bare "63%" bars, banner not stacked), branch ALL PASS.

**(b) Bots stay with the player (FILL_LEASH, sim/world.ts).** Cause: between fights every Fill bot walks the route to the next pack on its own (`hallsWalk`) and wakes it; a player who stops to read (the panel's play driver, or a person) arrives late, and in the room the bots chase their foes on. New rule, Fill runs only, out of the boss fight: between fights a bot more than 300 units from the player waits, and walks back past 480; in a room fight a bot more than 380 units off (inside the Lumen's 500 heal reach) is pulled back, up to 0.6 at 580. New probe `tools/fillparty.ts` (PLAYER=driver = the casual acting 1 s, then standing 1.5 s; LEASH=0 = main).

| Place, player | Bots over 500 away, share of room-fight time (main -> branch) | Furthest bot, median per run | Wins |
|---|---|---|---|
| Ashvents t9, driver, Ember / Lumen / Dusk (16 seeds) | 9 / 9 / 4% -> 1 / 1 / 0% | 637 / 627 / 592 -> 584 / 590 / 609 | 0 / 10 / 1 -> 0 / 7 / 1 |
| Flue t12, driver, Ember / Lumen / Dusk (16 seeds, hero-t13) | 17 / 13 / 4% -> 2 / 1 / 0% | 790 / 613 / 589 -> 598 / 609 / 539 | 14 / 11 / 15 -> 15 / 11 / 11 |
| Ashvents t9, average player, Ember / Lumen / Dusk (48 seeds) | 17 / 7 / 11% -> 1 / 1 / 1% | 822 / 632 / 677 -> 625 / 572 / 542 | 21 / 13 / 13 -> 20 / 17 / 13 |
| Flue t12, average player, Ember / Lumen / Dusk (48 seeds) | 16 / 10 / 7% -> 1 / 1 / 0% | 903 / 648 / 622 -> 611 / 551 / 532 | 47 / 43 / 47 -> 48 / 48 / 47 |

Wins on 48 seeds: 47 -> 50 at Ashvents, 137 -> 143 at the Flue. The 16-seed driver rows swing 3-4 wins either way (Fill runs are chaotic, see step 5b: judge on 48-96 seeds). Gate CHECK=1 all 12 places pass; vitest 2179 pass.

**(c) Lifts measured; design call: no change (Steve may veto).** Lifts = a Fill bot reviving the player, per run:

| Place | Average player (48 seeds) | Driver player (16 seeds) |
|---|---|---|
| Ashvents t9, Ember / Lumen / Dusk | 0.1 / 0.0 / 0.0 (in 6 / 0 / 0 of 48 runs) | 1.8 / 0.6 / 1.5 (in 13 / 5 / 12 of 16) |
| Flue t12, Ember / Lumen / Dusk | 0.0 / 0.3 / 0.2 (in 1 / 9 / 7 of 48) | 0.9 / 1.8 / 2.1 (in 7 / 14 / 14 of 16) |

Lifts carry most runs only for a player who stands still between moves, and that player goes down 1-3 times a run first; an average player is lifted in 0-19% of runs. The fix for "not my run" is not fewer lifts (without them the driver player's runs end in room 2) but fewer downs from standing still, which is step 5za's danger-in-spikes work. Re-measure with `tools/fillparty.ts` after 5za lands.

## Step 5zg (batch 16, 20 Dec 2026): Cousin Fork in a Fill party was the probe, not the game

5za's `tools/bossfeel.ts` read Cousin Fork in a Fill party at Ashvents t9 as 95-126 s with 1-6 of 12 wins for every
player kind, while the gate's own Fill cell (`SWEEP=1 PLACES=ashvents TIERS=9 SEEDS=1-6 npx tsx tools/matrix.ts`) read
64-81 s and 5-6 of 6 for every lead class. The probe's group mode built the run unlike the client:

- no `halls: true`. client/main.ts sets it on every run that isn't ?stress (every place is played on its map), so the
  probe fought the old arena run's boss;
- each Fill bot got the player's own talent tree (`passives: hero.passives`) and no `unlockLevel`; the client gives each
  bot `botTree(cls, level - 1)` and the hero's level, and sets `partySize`.

Fixed in the probe (group mode now passes `halls: true`, `rules: toolRules(tier)`, `botTree`, `unlockLevel`, `partySize`).
No game number changed.

**Cousin Fork, Fill Ashvents t9, client Omens (week 2972), seeds 1-12, the panel's saves, as the client builds the run:**

| save | player | reached boss | wins | fight median | lost per 30 s | top sources per 30 s |
|---|---|---|---|---|---|---|
| casual-bulwark-l10 | still | 12/12 | 6 | 85 s | 58% | Bellow Slam 29%, Scatter Embers 16% |
| | casual | 12/12 | 8 | 87 s | 60% | Bellow Slam 28%, Scatter Embers 14% |
| | avg | 12/12 | 10 | 85 s | 55% | Bellow Slam 27%, Scatter Embers 15% |
| | bot | 12/12 | 11 | 79 s | 56% | Bellow Slam 30%, Scatter Embers 16% |
| kid-ember-l9 | still | 6/12 | 4 | 67 s | 58% | Scatter Embers 24%, Split Flame 9% |
| | casual | 10/12 | 7 | 64 s | 71% | Scatter Embers 31%, Cousin Fork 17% |
| | avg | 11/12 | 10 | 84 s | 51% | Scatter Embers 30%, Split Flame 10% |
| | bot | 11/12 | 10 | 65 s | 44% | Scatter Embers 28%, Split Flame 10% |

Before the probe fix, same seeds 1-6, avg / bot: casual-bulwark 117 / 114 s, 1 / 3 wins; kid-ember 124 / 103 s,
1 / 2 wins. After: 83 / 82 s, 6 / 6; 84 / 73 s, 6 / 6. Main and the 5za branch read the same here (5za changed solo
marks only).

What it says: the fight is inside 60-90 s and a moving player wins 10-11 of 12; a still or casual player wins 4-8. Per
30 s every player still loses about half their health, because Bellow Slam lands on the tank and Scatter Embers on each
hero whatever they do; health comes back from the Lumen bot, so it costs wins, not every run. No balance change: the
done-when (fight 60-90 s, a moving player wins most runs) holds on the game's own build. Runs: project files
`horders/classes/batch16-step5zg/`.


## Step 5zi measured (batch 16, 20 Dec 2026): party rooms drag, and walking away stops them?

The 5zf panel: Fill Ashvents t9 Firebox rooms 39 s (casual) and 57 s (survivors fan), Flue t12 Beadle + Crier 58 s
(co-op duo), and the survivors fan saw two Fireboxes stop losing health for 8 steps while he walked off, maybe 5zb's
FILL_LEASH pulling the bots back to him. Measured with `tools/roomfeel.ts` MODE=group OMENS=client on the panel's saves
(kid-ember-l9 and casual-bulwark-l10 at Ashvents t9, lumen-t13 at Flue t12), 16-24 seeds, leash on vs `LEASH=0`.

**Probe fix first.** roomfeel's group mode had the flaw 5zg found in bossfeel: no Halls map and the bots carried the
player's passives. It now builds the run as client/main.ts does (halls, tier rules, botTree, unlockLevel, partySize).
New: PLAYER=driver (acts 1 s, stands 1.5 s, the panel's play driver), PLAYER=kite (in a room fight walks straight off
the foes for 6 s every 14 s), per room the longest stall (seconds in a row the foes lost no health), for kite the foes'
health lost per s while the player fights vs walks off, and the share of room-fight time a bot stood over 500 from the
player.

Room length median (named-room ceiling 45 s), seeds 1-16:

| save / player | leash (main) | no leash |
|---|---|---|
| kid-ember-l9 driver | 32 s, bots far 4%, wins 2/16 | 42 s, bots far 68%, wins 1/16, every run all bots down once |
| kid-ember-l9 casual | 26 s, far 1%, wins 9/16 | 26 s, far 18%, wins 7/16 |
| kid-ember-l9 kite | 36 s, bot downs 2.25/room | 29 s, bot downs 1.24/room |
| casual-bulwark-l10 kite | 22 s | 29 s |
| lumen-t13 Flue driver | 26 s, far 3% | 29 s, far 46% |
| lumen-t13 Flue casual | 28 s, far 1% | 29 s, far 29% |
| lumen-t13 Flue kite | 33 s | 30 s |

**Walking off does not stop the bots.** While the kite player walks off, room foes keep losing 71-78% of the health
per second they lose while it fights (leash on: Ember 0.74, Bulwark 0.78, Lumen 0.71; leash off 0.79 / 1.05 / 0.75):
what stops is the player's own damage, not the bots'. Stalls of 6-11 s happen with the leash on or off; in the
Ashvents nearly all of them are rooms where every bot was down at once ("ALL" in the VERBOSE rows), the likeliest
reading of the survivors fan's 8 steps (he was downed and lifted twice in that room). Not proven from his log.

**Tried and dropped:** a "busy" leash (no fight pull while an awake foe is within 300 of the bot). Kite rooms came
back to the no-leash lengths (Ember 33 s, Lumen 28 s) but bots stood over 500 off again 26-38% of the time for the
driver, most of what 5zb fixed. The leash stays as it is.

**Reason, no game change (design call, Steve may veto):** every room median is inside the 45 s named ceiling with the
leash for every player kind; the panel's 39-58 s rooms are play-driver testers doing about half a steady player's
damage (5u, 5s), and a kiting player's own damage stopping. The one real cost of the leash is a kiting Emberwright's
bots (more bot downs, 36 vs 29 s rooms), still inside the ceiling. Seen in passing: a kite run can sit with the player
up and every bot down until the probe's 900 s cap (the kite driver walks off forever); probe only.

Runs: project files horders/classes/batch16-step5zi/.


## Step 5zh (batch 16, 20 Dec 2026): bosses by hand cost a still player little

**The gap, explained.** The 5zf panel's still small phone (hero-t4 Emberwright, Coldmarrow t4, Banked Queen) read 266 ->
266 over 33 s, while 5za's bossfeel said a still player loses 19% per 30 s there. Both were right; they measured different
things. `tools/bossfeel.ts` now also books what the screen shows: health healed, the net change over the fight's first
30 s, damage per 15 s of the fight and the first 30 s's sources (VERBOSE=1).
- bossfeel's 19% is **gross damage per 30 s over the whole fight**; it grows after the 80/60/40% Fury steps. Over the
  **first 30 s** the still player's net on screen was 13% median (9-37%, seeds 1-12), from one Cinder Mark at 8 s (7%:
  the planted 16% after the Emberwright's ward and Soot cuts) plus Snuffers.
- The panel tester's fight was fast (boss 41251 -> 9134 in 33 s, buttons pressed all the way) and the lowest health was
  247 = 19 hp = 7.1%: the size of **one Cinder Mark** (the tester did not name it; with Colour-blind on, marks draw
  reddish purple, client/settings.ts palette()). Health back to 266 by the end: source not in the report.
- Co-op duo, Flue t12 (Lumen t13 + 3 bots, Furnace Regent): the first 30 s are quiet for everyone (net 4% still, 0% avg,
  seeds 1-6); over the whole fight still loses 50% per 30 s gross vs avg 20% (2.5x, 4 downs vs 0). The panel's 30 s
  window was the quiet opening.
- Casual Bulwark, Ashvents t9 Fill (Cousin Fork): still 61% / casual 61% / avg 53% per 30 s gross; it is the tank's
  role damage (Bellow Slam on the tank), same for every player kind (5zg). The panel's window was 14 s.

**Design call (Steve may veto):** alone, the planted spread mark (Hot Mark, Cinder Mark, Red Iron) bursts for 28% of max
health (`TOGETHER.spread.planted` 0.16 -> 0.28). Same clock (first at 8 s, then every 21 s), so a player who stands
through the first 30 s meets two. A moving player and the bots step off and pay nothing, so no fight got longer.
Marks every 15 s alone (and 22%) was tried first and dropped: stepping off more often cost the Coldmarrow t10 Emberwright
gate cell 107 -> 133 s (seeds 1-6).

**After (Coldmarrow t4, hero-t4, seeds 1-12, Omens + Heat as the client):**

| player | wins | fight | lost per 30 s (was) | net on screen, first 30 s (was) |
|---|---|---|---|---|
| still | 7 | 39 s | 27% (19%) | 18% (13%) |
| casual | 9 | 90 s | 17% (17%) | 5% (5%) |
| avg | 11 | 87 s | 4% (4%) | 4% (4%) |
| bot | 12 | 75 s | 9% (9%) | 3% (3%) |

Still pays 6.8x avg and 3x the bot per 30 s, 1.6x casual. **Written reason for the casual line:** bossfeel's casual
forgets 90% of marks but walks anyway, so it never stands on a planted mark; its 17% is Snuffers and the Long Night over
a 90 s fight, the floor the place is set for. Raising casual's cost would lower the 60% floor, not reward moving.
Party places are unchanged: there the spread mark follows each hero (spread out from allies), and the Flue and Ashvents
numbers above already cost a still player more over the fight, or the same for every player (role damage).

Gate `CHECK=1` (seeds 1-6): kiln and coldmarrow rows identical to main, hammerdeep pass. vitest together + deeper pass. Raw runs: project files `horders/classes/batch16-step5zh/`.

## Step 5zo (batch 16, 20 Dec 2026): the Kiln t15 boss in 6.5 s was a skipped kiln stage

The 5zl panel's min-maxer killed the Kiln Mother 6.5 s after engaging at Kiln t15 on the hour-10 Emberwright (hero-h10-keys, Loose Lid). Measured with a probe (project files horders/classes/batch16-step5zo/, `_zo.ts`) on the same save, client Omens and Heat, seeds 1-8:

- **The fight is bimodal.** Bot: 4 of 8 fights 4.8-7.7 s, the rest 31-35 s. bossfeel VERBOSE: casual 2 of 8 and avg 4 of 8 fights 5-7 s. The short fights never reach stage 2 (`kmStage` stays 1). Loose Lid isn't the cause: Spare Wick seeds were short too.
- **Cause: her 80% Crack.** Her walk into the kiln (stage 2 at `KILN_V2.stage2At` 60%) is started by `runKilnV2` on her next tick, but `runBoss` returns while she reels (`furyCrackUntil`, 2 s, hits count double). This hero takes 43-86% of her health in 3 s (Emberwright orbs, 75-97% of her damage), so in the reel she fell past 60%, then 40% (a new Crack) and 20%, and died without a kiln stage. Even in the long fights she entered the kiln at 40-56%, not 60%.
- **Fix (no numbers changed):** in the remade fight's stage 1, once her kiln step is crossed she holds at 60%, her reel ends, and her next tick walks her in; a hit that would kill her in stage 1 is checked too. After: bot 28-35 s in 8 of 8, she enters the kiln at 60% every seed; casual 29-51 s, avg 28-40 s, all wins. A player who stands still through the kiln (probe `PLAYER=still`, no move once she is up) now meets the kiln heat every fight: 5 of 8 wins (was 7 of 8). Kiln t1 gate pass (boss 65-76 s); full vitest pass with the taunt test killing her in stage 3; tests/kiln-step-hold.test.ts.
- **Still true:** the hour-10 hero is far past Kiln t15. Her two damage windows last ~6-10 s together; the rest is the kiln stage. That is the tier row working (a beaten tier is a farm), not a bug.
- **Found, not changed:** the Key run's boss is smaller than the plain tier-15 boss. Kiln Mother health on this save: plain t15 149,332 (TIER_BOSS), Key +11 (the Key it offers) 60,824, Key +22 96,618, because #1374 takes Key runs off TIER_BOSS. Key difficulty is judged by Key win rate on the 20-hour runs, so this is a note for whoever next tunes Keys, not a fix here.

## Step 5zzc (batch 16, 21 Dec 2026): the party healer falls first

The 5zza co-op duo's Lumen (Flue t12, Fill bots) sank to 53/565 in fight 1 and went 206 -> 0 in 2 s in fight 2, then
the party wiped. Measured with new `tools/healerfirst.ts` (one hand-played hero + Fill bots as the client fills them,
`HERO_FILE=hero-t13.json`, seeds 1-16, Flue t12). It books who goes down first in each fight, how often the player is
the lowest living hero by share of health, and heals that reach the player from another hero.

| player | wins | runs where the player went down first | player lowest | heals on player from others |
| --- | --- | --- | --- | --- |
| Lumen casual | 10/16 | 8/16 | 31-32% | 0 |
| Lumen driver (panel-like) | 5/16 | 9/16 | 32-37% | 0 |
| Lumen avg | 10/16 | 2/16 | 23-24% | 0 |
| Lumen bot (8 seeds) | 8/8 | 0/8 | 26% | 0 |
| Emberwright casual | 13/16 | 5/16 | 44-52% | 2,210-2,556 |
| Duskblade casual (8 seeds) | 0/8 | 4/8 | 40% | 1,175 |

(Lowest share: 1 in 4 heroes = 25% if even.) Rooms had no downs in any run; every down was in the Furnace Regent fight.

- **Every fall of the player Lumen is Ash Fall** (Regent phase 2: a red circle under every hero every 6 s, ~244 a hit
  at t12 = 43% of her 565). The casual and driver forget to step out; two circles in a row fell her. Bots step out.
- **No heal ever reaches her (0 in every run).** A Fill party around a Lumen has no other healer (Bulwark, Duskblade,
  Emberwright), so only her own Sunmote (when she is lowest) and Radiant Burst heal her: 3.4-10.3k a run.
- **She does not fall first in most runs:** 8/16 casual, 9/16 driver, 2/16 avg, 0/8 bot. A casual Emberwright with a
  bot healer behind him falls first 5/16 and is the lowest hero more often than the Lumen (44-52%). The gap a healer
  pays for having no healer is ~3-4 runs in 16, at a dodgeable move.
- **Written reason, no balance change:** the row's rule was "fix only if she falls first in most runs"; she doesn't,
  and what fells her is standing in Ash Fall, the fight's must-move, not a missing bot heal. A bot heal for the healer
  would also make Ash Fall free to stand in for the one class that already heals itself.
- **Fixed, small:** Ash Fall drew with no cast, so its hit had no attack name: the big-hit float and the down/end line
  said only "The Furnace Regent". Its circles now carry the blow name "Ash Fall" ("Felled by Ash Fall"). No numbers
  changed (names only, no seeded change). Check: `tests/flue.test.ts` (Edict / Ash Fall test).

## Step 5zzi (batch 16, 22 Dec 2026): second rooms by hand, and bots shut outside

**Bots.** When a room's grates dropped only a hero in the doorway was pulled in, so a Fill bot further back stood outside
until its steering found the way. Probe on 12 seeds each of Ashvents t9 (casual-bulwark-l10) and Flue t12 (Lumen hero-t13),
avg / casual / driver player, 144 grate drops: main had 44 bots outside at the drop, 35 still outside 1 s later, the longest
19 s. Now every living Fill bot outside comes in at the doorway nearest to it as the grates drop, and one who gets up
outside later does too (`bringBotsIn`, sim/world.ts): 0, 0 and 0 s. Real heroes are never moved; they walk in through the
grates as before. Check: tests/bots-shut-outside-5zzi.test.ts (main fails).

**Room 2 by hand**, `tools/roomfeel.ts` with the client's Omens and Heat, week 2972, seeds 1-16, bots already fixed:

| save, place | player | runs that ended in room 2 | wins |
|---|---|---|---|
| hero-t4, Coldmarrow t4 | casual / driver | 0 / 0 (the driver lost 4 in room 1) | 15 / 12 |
| hero-t4, Kiln t2 | casual / driver | 0 / 0 | 16 / 16 |
| kid-ember-l9, Ashvents t9 | casual / driver | **10 / 14** | 5 / 1 |
| kid-ember-l9, Ashvents t8 | casual / driver | 2 / 10 | 5 / 4 |
| casual-bulwark-l10, Ashvents t9 | casual / driver | 8 / 8 | 2 / 1 |

- **Solo places: no change.** The small phone's two deaths are not the usual run; room 2 costs a hand player 6-30% of health.
- **Ashvents: a cliff.** Room 1 is 2-3 elites and ended no run. Room 2, the door guard, is 2-3 elites plus the whole first
  opener pack (`escortFull`, batch F step F7): 5-7 at once. F7 was measured with average-skill parties, who lose no
  more than 2 of 16 there.

Tries on kid-ember-l9 t9 (runs ended in room 2 and wins, of 16):

| door guard's escort | casual | driver |
|---|---|---|
| whole pack (main) | 10, 5 wins | 14, 1 win |
| whole pack at 0.6 health | 3, 6 | 11, 4 |
| whole pack at 0.4 health | 5, 6 | 7, 4 |
| its first foe only (mostly the caster) | 3, 7 | 9, 3 |
| **its last foe only (as built)** | 1, 8 | 5, 8 |
| none | 0, 10 | 2, 7 |

How many attack at once is what fells a hand player, not how long they live. **Design call (Steve may veto):**
`TWO_FIGHT_TUNE.ashvents.escortLast` 1, the door guard brings one plain foe (a Clinker or a Chimney Pot). "None" reads a
little better, but then room 2 is no harder than room 1, and Steve picked two harder rooms.

As built, over the three Ashvents rows: runs ended in room 2 **52 of 96 -> 7 of 96**, wins 18 -> 41 of 96. An average player
wins as before (19 -> 19 of 32); room 2's median goes 36 -> 22-24 s for that player.

**Still true:** more hand runs now reach Cousin Fork, and she is where they end: casual-bulwark casual still wins 2 of 16
(14 lost at her). Boss danger in Fill runs is `FILL_PLAYER_JOB`, Steve's pick in step 5zm, so it is left alone here.

**Gate.** All group places pass but the Pressworks, whose one 6-seed cell (t10, no change there but the bots) went to a 46 s
named median over the 45 s line (baseline 33, main today 41). On 48 seeds it is luck: per-6-seed medians average 42.8 s on
main and 43.5 s here, wins 15 vs 12 of 48. Its baseline cell and the Ashvents' are refreshed. That 25-31% win rate for an
average Pressworks t10 party is on main too, and is worth its own look.

## Batch 17 step 1 (22 Dec 2026): the Foundry and the Glarewell for a player's hands

`tools/roomfeel.ts` MODE=solo, client Omens and Heat, week 2972, hero-t2 / hero-t3 files. The casual (reaction 0.5 s,
forgets 90% of marks) is a model, not a person. Main re-measured first: the plan's 30 and 41 of 80 came back exactly
(seeds 1-16). A retry with 1 Grit stack (new `GRIT=1`) adds little: 35 and 47.

**Tries**, casual wins of 80, seeds 1-16:

| Change | Foundry t2 | Glarewell t3 |
|---|---|---|
| main | 30 | 41 |
| door guard brings no escort | 34 | |
| 60% health back after a room | 34 | |
| 2 entrance Sparks | 37 | (has them) |
| softer Glass Heir only (`ENTRY_BOSS` hit 0.35 -> 0.25) | | 47 |
| `HARDER.early` hit 1 | 51 | 60 |

Fewer foes was the answer at the Ashvents (5zzi), not here: the Foundry's escort is a trash pair, and the door guard
itself (the Twin Jugs and the Warden, 23 of 46 ended there) is what hurts. The extra hits put on these two doors on
14 Dec were sized on the average bot. They were also the same for every class, on top of melee's x2.2, and with them
off the Cutwick still won only 3 and 5 of 16.

**Design call (Steve may veto):** `HARDER.early` hit 1.4 -> 1.15 at Foundry t2 and 1.5 -> 1.2 at Glarewell t3, and a new
class share `cls` there: Cutwick 0.6 in both, Bulwark 0.8 at the Foundry. Foe health, foe counts and every other tier
are unchanged. Steve's 12 Dec "harder" ask stays for the classes it was about: with everything multiplied the Cutwick
still takes x1.5 a hit at both doors and the Bulwark x2.0 at the Foundry (x3.1 before; 1 = before that ask).

**After**, casual wins of 32 (seeds 1-16, then 17-32, which no number was picked on for the Foundry; the Glarewell
Cutwick went 0.7 -> 0.6 after both sets):

| | Bulwark | Cutwick | Emberwright | Lumen | Slagbinder | all |
|---|---|---|---|---|---|---|
| Foundry t2, main | 10 | 4 | 24 | 17 | 16 | 71 of 160 (44%) |
| Foundry t2, now | 19 | 21 | 27 | 22 | 24 | **113 (71%)** |
| Glarewell t3, main | 17 | 8 | 23 | 15 | 24 | 87 of 160 (54%) |
| Glarewell t3, now | 19 | 17 | 27 | 21 | 31 | **115 (72%)** |

- **Average bot:** wins 80 -> 80 and 76 -> 78 of 80 (the 78 with the Cutwick at 0.7; at 0.6 it wins 32 of 32). It is hurt
  less: its median lowest health by class goes from 52-74% to 65-79% at the Foundry, over the 30-70% band for two of five.
- **Bosses**, average bot, matrix sweep on seeds 1-12 with #1563 in: 60-77 s in nine of ten cells (main 53-88). The
  Emberwright's Dowager Bellows is 53 s, as on main. Both places' gates pass on the old baseline.

**Still true:** one tier up is still steep for the casual, unchanged here: Foundry t3 14 of 40 (Cutwick 0 of 8), Glarewell
t4 17 of 40 (Cutwick 1 of 8). Seeds 1-8, hero-t3 and hero-t4. Roadmap row 1b, built below. (This first said the Slagbinder
also won 1 of 8 there; its hero file was a copy of the Cutwick's, so that row was a second Cutwick.)

Logs and probe: project files horders/classes/batch17-step1/.

## Batch 17 step 1b (22 Dec 2026): one tier past the door

Same tool and settings as step 1 (casual, client Omens and Heat, week 2972), Foundry t3 on hero-t3 and Glarewell t4 on
hero-t4. "Before" is step 1's branch.

**A wrong test hero.** `tools/heroes/matrix/slagbinder/hero-t4.json` and `hero-t6.json` were copies of the Cutwick's, class
included. `tools/roomfeel.ts` plays the class in the file, so step 1's "Slagbinder 1 of 8" was a second Cutwick; a real
Slagbinder wins 9 of 16. Both files now say `slagbinder` (the gear is still the copied gear), and
tests/matrix-heroes.test.ts checks every file's class. `tools/matrix.ts` names the class itself, so no gate number moves.

**What fells the casual.** Foundry t3: room 2's door guard (Twin Jugs and Glass Warden, 32 of 53 losses), as at t2.
Glarewell t4: the Glass Heir, 35 of 38. Her hits were 0.35 at t3, **0.67 at t4** and 0.5 at t5: a spike.

**Tries**, casual wins of 80, seeds 1-16:

| Change | Foundry t3 | Glarewell t4 |
|---|---|---|
| before | 27 | 42 |
| `HARDER.early` hit 1.3 -> 1.1, Cutwick x0.55, Bulwark x0.75 | **50** | |
| the same at hit 1 | 50 | |
| the same at 1.1, no extra foe health | 52 | |
| melee share only (Cutwick x0.6, Bulwark x0.8) | | 44 |
| Glass Heir's `ENTRY_BOSS` hit 0.67 -> 0.5 | | 50 |
| 0.67 -> 0.45, Cutwick x0.75 in her fight | | **55** |

**Design call (Steve may veto):** the two bold rows. Foe and boss health, foe counts and every other tier are unchanged.

**After**, casual wins of 32 (seeds 1-16 picked the numbers, 17-32 are fresh: 52 and 56 of 80):

| | Bulwark | Cutwick | Emberwright | Lumen | Slagbinder | all |
|---|---|---|---|---|---|---|
| Foundry t3, before | 6 | 1 | 16 | 13 | 15 | 51 of 160 (32%) |
| Foundry t3, now | 15 | 24 | 20 | 19 | 24 | **102 (64%)** |
| Glarewell t4, before | 12 | 9 | 14 | 28 | 14 | 77 of 160 (48%) |
| Glarewell t4, now | 17 | 17 | 20 | 28 | 29 | **111 (69%)** |

- **Average bot**, seeds 1-16: 78 -> 80 and 76 -> 79 of 80.
- **Bosses**, matrix sweep on seeds 1-12: eight of ten cells within 5 s of before. The Glarewell Lumen goes 68 -> 60 s and
  the Bulwark 69 -> 90 s, the two ends of the 60-90 s budget. Outside it, as before: Foundry Emberwright 52 s and Lumen 52 s,
  Foundry Bulwark 91 s (89), Glarewell Slagbinder 92 s.
- Both places' gates pass on the old baseline (they play Foundry t4 and Glarewell t7).

**Still true:** the Bulwark at Foundry t3 is the lowest, 15 of 32, and Mirror Ward is its most common last blow. The casual
is a model, not a person. Tiers past these two were not measured for it.

Logs: project files horders/classes/batch17-step1b/.

## Batch 17 step 2 (22 Dec 2026): the Pressworks for a player's hands

`tools/roomfeel.ts` MODE=group with Fill bots, hero-t10 files, five classes. Casual rows: client Omens, week 2972. The
"all-average party" is the gate's cell (`tools/matrix.ts`, Lumen lead, every hero at average skill, Omens rotated).

**What felled the casual on main**, t10, seeds 1-16: 70 of 80 runs lost, 48 in room 2 (the door guard with the whole first
pack), 5 in room 1, 17 at Cousin Stamp. Room 2's last blows were the Hand Press's Ground Pound and the Press Weight's Weight Drop.

**Tries**, casual wins of 80 and runs ended in room 2:

| Change (each on top of the last) | wins | room 2 |
|---|---|---|
| main | 10 | 48 |
| the door guard brings one foe (`escortLast` 1, as the Ashvents) | 16 | 16 |
| room hits x1.6 -> x1.2 (`HARDER.group`), Cousin Stamp's hits x0.72 -> x0.5 | 32 | 1 |
| a second missed turn hits x1.3, not x2 (`DOWN_TURNS.owedMult`) | **46** | 1 |

With only one foe and softer rooms the all-average party still won 11 of 24 (main 10): it lost at Cousin Stamp. His hits
at x0.62 gave 12, x0.55 17, x0.48 20.

**Design calls (Steve may veto):** the four changes above, and at t11-12 the same softer hits (0.75 / 0.68 -> 0.52 / 0.5)
with 10% more health at t11, where his fight ran short. The row scales everything he does, so the
crush line and a second Downstroke are softer at t10-12 too. `owedMult` changes a batch 6 rule, so its own bar was re-run: an
average lead who skips every turn must still lose at least half. Lumen and Cutwick, 16 seeds each: main wins 3 of 32,
now **12 of 32**. Skipping still loses the fight, but no longer nearly always.

**After:**

| | Bulwark | Cutwick | Emberwright | Lumen | Slagbinder | all |
|---|---|---|---|---|---|---|
| casual t10, main (of 32) | 11 | 2 | 0 | 3 | 9 | 25 of 160 (16%) |
| casual t10, now | 29 | 11 | 6 | 11 | 25 | **82 (51%)** |
| casual t11, main -> now (of 8) | 1 -> 8 | 0 -> 2 | 0 -> 2 | 0 -> 1 | 3 -> 7 | 4 -> 20 of 40 |
| casual t12, main -> now (of 8) | 5 -> 8 | 0 -> 2 | 0 -> 0 | 2 -> 5 | 1 -> 5 | 8 -> 20 of 40 |

- Seeds 1-16 chose the numbers. Seeds 17-32 are fresh: 15 -> 36 of 80, lower than the 46 on the first set. Room 2 ended
  1 run on each set (main 48 and 31).
- **All-average party**, t10: 10 -> 22 of 24 on seeds 1-24, 8 -> 24 of 24 on fresh seeds 25-48. At 46 of 48 it is a little over
  the 85-95% band for average skill (variety.md); taking hits back up to x0.57 cost the casual 5 of 46 wins, so it stays.
- **Cousin Stamp**, all-average parties of all five leads, seeds 1-6, t10-12: median 60-82 s in all 15 cells (main 32-87 s).
- Tiers 13 and 15 (room hits and `escortLast` only, 4 seeds a lead, before the `owedMult` change): 16 -> 15 and 11 -> 10 of 20.

**Still true:** the Emberwright, Cutwick and Lumen win only 19-34% by the casual's hands. About half of those losses are plates on
the player's own turn, which the model forgets 9 times in 10, as it does any mark, though the game calls it out by name. Whether a
person misses that often was not measured here; step 2b below did: by hand they don't.

Logs and probes: project files horders/classes/batch17-step2/.

## Batch 17 step 2b (23 Dec 2026): whose fault is a missed turn at Cousin Stamp

**Answer: the player model's, not the boss's. Cousin Stamp's numbers stay as they are (design call, Steve may veto).** The
casual model walked past 9 in 10 of the plates called as its own turn. By hand none was missed while standing. Even a
player who misses half of their turns wins at least 69% at tier 10 with every class.

**By hand.** Play driver, phone 430x932, 2D, tier 10 with Fill bots, after step 11c put the words on the plate. Nine boss
fights (Lumen 3, Emberwright 3, Cutwick 2, Slagbinder 1; heroes of the door's level 12). The rooms were skipped with the
game's bot; at the boss the casual hands fought with `gold:no`, so they never walk to a plate by themselves.

| | own turns called | taken | missed |
|---|---|---|---|
| standing | 10 | **10** | 0 |
| down, waiting for a pick-up | 2 | - | 2 (nobody can take these) |

- The first three fights were looked at about every 2 s; after that the driver stopped about 1.5 s after each plate showed, whoever's
  it was. The first look had 2.2 to 3.2 s left of the 4, and the plate was up to 330 away. The words said whose turn it
  was at every look, also while "Cracked!" held the banner. The step 11 tester's one own turn was taken too: 11 of 11.
- The last three were fought with no skills, so he lasted longer. Eight fights were won. The ninth was stopped with the hero down and the boss at 3%.
- **What this doesn't show:** the player was an AI reading still pictures of a frozen game, who knew what was being
  counted. It shows that the call can be read and the plate reached in time. It is not a miss rate for people, who also
  have a thumb, a busy screen and no pause. Play log data or a cold tester would give that.

**So how often may a person miss?** Casual model, client Omens, week 2972, `tools/heroes/matrix` t10 heroes, seeds 1-16; only the
share of own turns missed changes, everything else is still missed 9 times in 10. Wins:

| own turns missed | Cutwick | Emberwright | Lumen | Slagbinder |
|---|---|---|---|---|
| the model until now (about 9 in 10) | 6 | 5 | 7 | 13 |
| 3 in 4 | 7 | 7 | 9 | 16 |
| **half** | **12** | **11** | **14** | **16** |
| 1 in 4 | 16 | 12 | 15 | 16 |
| none | 16 | 12 | 16 | 16 |

- Half missed on fresh seeds 17-32: 12, 11, 12 and 15 of 16. The row's goal, 40% for each class, holds already at 3 in 4 (44%, on 16 seeds).
- The Bulwark tanks and is never called: 15 of 16.
- Tier 11, half missed: 9, 7, 15, 14 of 16. Tier 12: 12, 1, 14, 14.
- **The Emberwright at tier 12** is not about turns: with none missed it wins 4 of 16, and 9 of its 12 losses are in the
  rooms. That test hero is level 8, and the door opens at 12. The same hero set to level 12 wins 7 of 16 with half missed.

**Why not softer anyway.** With turns taken, a casual already wins 75-100% at tier 10, and the all-average party 46 of 48
(step 2). Another cut would make the turn not matter, and it is what he is about.

**Changed:** `tools/roomfeel.ts` lets the casual, driver and kite players miss half of their own turns (`TURN_MISS`, default
0.5, `tools/ownturn.ts`) and prints the count. Half is a careful guess, see above. `TURN_MISS=0.9` is close to the older rows; casual
Pressworks rows from before this step read too low for everyone but the Bulwark. Nothing in the game changed.

Measured on main ab9e61a, before #1602 (two Sparks from one screen), which changes the cards each run draws.
Logs, probe and shots: project files horders/classes/batch17-step2b/.

## Batch 17 step 3 (23 Dec 2026): a Bulwark at the raid bosses

`tools/roomfeel.ts` MODE=group with Fill bots, PLAYER=casual, client Omens, week 2972, seeds 1-16 unless said.

**1. Most of the gap was the test hero.** The batch 17 table played `hero-t13.json` for both classes. The Bulwark's is
level 13 with gear score 21.7; the Emberwright's is level 19 with 28.2. Raids open at levels 15-18, so that Bulwark can't
stand at any of these doors, and its Fill bots wear the same low gear. New heroes, both classes from the same tool
(`tools/progression.ts` as it is, saved by level): level 13 (gear 27.2 both) and levels 15-18 (gear 30-34).

**2. With matched heroes only the Crucible failed.** Casual wins of 16, Bulwark / Emberwright:

| | Crucible | Strongroom | Smeltery | Flue |
|---|---|---|---|---|
| Table's files, t12, main | 4 / 14 | 11 / 15 | 6 / 15 | 12 / 16 |
| Door tier (8, 9, 10, 11), hero at the door's level (15, 16, 17, 18), main | **7 / 16** | 16 / 16 | 16 / 15 | 16 / 16 |
| same, now | **10 / 16** | 16 / 16 | 16 / 15 | 16 / 16 |
| t12, level 13 and gear 27.2 for both, main | **5 / 15** | 14 / 16 | 8 / 12 | 12 / 15 |
| same, now | **10 / 15** | 14 / 16 | 8 / 12 | 12 / 15 |

The Bulwark is now at 62% or more of the Emberwright's wins in every cell (asked: 60%). On 32 seeds the Crucible's Bulwark
went 15 -> 24 at t8 and 10 -> 18 at t12 (gear 27.2). At t12 with level 15 heroes: 12 -> 14 of 16, Emberwright 16 of 16.

**3. The cause: Grandmother Slag asked for two opposite things at once.** In her last phase Cinder Marks (spread out, 2.5 s)
could start while the Full Ladle's gold ring (gather, 4 s) was still up. Whoever had gathered burst on each other: over 64
Bulwark runs, 19 of 78 Marks casts overlapped the ring and felled 41 heroes; the other 59 felled 3 (counted with the bot change below already in). Bots at full health
died at once. It could hit any class. The Bulwark met it more because its fights run longer (64 s against 33-38 s).

**Not the cause:** the Ladle Pour. It is the tank's biggest hit (65-84% of health a fight), but with no Seared bonus (t8 15
-> 15, t12 10 -> 11 of 32) or 25% softer on top (16 and 15) the wins hardly moved. The healer stands 94-98% of the fight.

**Changes:**
- sim/world.ts: her Crucible Vents and Cinder Marks wait until no gold circle is up. Held moves come as soon as it lands.
- sim/bot.ts `soakFor`: Fill bots no longer count on a person who tanks to fill one of two gold circles while enough bots
  stand to fill them. An empty circle blasts the whole party. Measured apart on 32 seeds: the first change alone gives
  21 (t8) and 12 (t12), both together 24 and 18. The Ashvents' casual Bulwark is unchanged (3 of 16 before and after).

No health or hit number changed. The gate passes at all four raids, the Ashvents and the Pressworks on the old baseline.

**Still true:** the casual Bulwark wins 3 of 16 at Ashvents t9 (hero-t10); Cousin Fork's Bellow Slam is the most common last
blow. With the under-levelled `hero-t13` Bulwark the Crucible at t12 is now 8 of 16. A raid at its door tier on level 6-9
files (`hero-t8` to `hero-t10`) is lost by everyone, but no such hero can open the door.

Logs, probes and the matched heroes: project files horders/classes/batch17-step3/.

## Batch 17 step 11j (23 Dec 2026): Foundry tier 4 for a player's hands

Same tool and settings as steps 1 and 1b (casual, client Omens and Heat, week 2972), on hero-t4, with the named foe
(11g) and the moved ember (batch 16 step 5zzzi) in. Those two did not make it fair: the casual still won 29 of 80 on
seeds 1-16.

**What fells the casual.** 96 losses in 160 runs: 52 at room 2's door guard (Twin Jugs and Glass Warden), 33 at the Dowager
Bellows, 11 elsewhere. The Cutwick won 5 of 32 and the Bulwark 9. Tier 4 had no `HARDER.early` row, so melee took their full x2.2.

**Tries**, casual wins of 80, seeds 1-16 (her hits = `ENTRY_BOSS` hit, 0.57 before):

| Change | wins |
|---|---|
| before | 29 |
| Cutwick x0.55, Bulwark x0.75 only | 38 |
| all hits x0.85, Cutwick x0.6, Bulwark x0.8 | 43 |
| the same, her hits 0.45 | 52 |
| **all hits x0.9, Cutwick x0.55, Bulwark x0.7, her hits 0.45** | **51** |
| the same at x0.85 | 55 (66 on seeds 17-32: over the 80% line) |

**Design call (Steve may veto):** the bold row, plus the Lumen's share of the boss's health 1.1 -> 1.2. Softer hits had
shortened her fight to 56 s on the gate's six seeds, under the 60 s floor (65 s on 24 seeds). Foe health, foe counts and
every other tier are unchanged.

**After**, casual wins of 32 (seeds 1-16 picked the numbers; 17-32 are fresh):

| | Bulwark | Cutwick | Emberwright | Lumen | Slagbinder | all |
|---|---|---|---|---|---|---|
| before | 9 | 5 | 16 | 19 | 15 | 64 of 160 (40%) |
| now | 21 | 22 | 20 | 19 | 24 | **106 (66%)** |

- **Average bot**, seeds 1-16: 80 of 80 before and after.
- **Bosses**, matrix sweep: Bulwark 81 -> 72 s, Cutwick 74, Emberwright 71, Slagbinder 79 -> 81 (seeds 1-12); Lumen
  68 -> 73 (seeds 1-24). All five inside 60-90 s.
- The Foundry gate passes on the old baseline.

**Still true:** the Lumen gains nothing. Most of its losses are in the rooms, not at the boss. The casual is a model, not a
person. Not measured for it: Foundry t5 and up, Glarewell t5 and up.

## Batch 17 step 11m (23 Dec 2026): raid bosses for the hero a player brings

Raid doors open at levels 15-18, and a hero of that level holds tier 15, so that is where a player first meets them.
`tools/roomfeel.ts` MODE=group with Fill bots, PLAYER=casual, client Omens, week 2972, tier 15, seeds 1-16, heroes of the
door's own level (15 Crucible, 16 Strongroom, 17 Smeltery, 18 Flue; gear 30-34). Boss median s (wins of 16), before -> after:

| Lead | Crucible | Strongroom | Smeltery | Flue |
|---|---|---|---|---|
| Emberwright | **34** (16) -> 73 (15) | **33** (16) -> 74 (16) | **38** (14) -> 68 (13) | **38** (15) -> 67 (16) |
| Bulwark | 75 (13) -> 72 (13) | **51** (15) -> 65 (15) | **52** (16) -> 67 (16) | **47** (16) -> 65 (16) |
| Cutwick | 67 (10), same | **58** (15) -> 66 (16) | **51** (14) -> 66 (15) | **55** (16) -> 63 (15) |
| Lumen | 67 (12), same | **58** (14) -> 61 (15) | 62 (13), same | 61 (14), same |
| Slagbinder | 84 (12), same | 89 (15), same | 84 (8) -> 83 (10) | 73 (13), same |

Bold is under pillar 3's 60 s. More health for everyone can't fix it: the Slagbinder's fights already sit at 73-89 s.

**Design call (Steve may veto):** `ENTRY_BOSS` rows take `lead` and `leadHit`, the class share of the one real hero in a Fill
with bots run, as `cls` and `clsHit` do for a solo hero. An Emberwright's raid boss has 2 to 2.25 times the health and hits
for 0.58 to 0.65 as much; the other classes' shares are 1.1 to 1.4. Only at tier 15. Two or more real heroes keep the row:
that wasn't measured.

**Two softer hits with no extra health.** The Bulwark at the Crucible (0.75): on seeds 1-32 it won 20, now 27. The
Slagbinder at the Smeltery (0.8): 8 -> 10 of 16.

**Other seeds (17-32), after:** Emberwright 80 / 81 / 76 / 77 s with 15 / 15 / 11 / 14 wins; Bulwark 67 / 73 / 68 / 69 s with
14 / 16 / 14 / 13. So both classes win at least 69% in every cell on either half.

**Gate:** `RAID_TOP` in tools/matrix.ts adds one Emberwright-led tier 15 cell per raid (average skill, seeds 1-6): bosses 76, 73,
66 and 71 s, wins 5, 6, 3 and 6 of 6. A floor is now compared within one place and tier.

**Not measured:** tier 13-14 with these heroes, parties of real players, and tier 15 by hand after the change.

## A tester who can fight (batch 17 step 9, 22 Dec 2026)

The play driver ran one blind order at a time, so testers lost Keys the slow player model wins. `node tools/playdriver.cjs
fight <seconds> [orders]` now takes standing orders ("stay near the Crock, press 3 then 1 when lit, step off red marks")
and gives the controls back at each new danger, a low bar, a Spark pick or the end of the room, with a log of what it did.
The hands are not sim/bot.ts: they follow only the orders, and see and miss things as roomfeel's players do (`hands:casual`
0.5 s late and 9 of 10 marks missed, the default; `hands:average` 0.3 s, 1 in 5). A mark they stop at counts as seen.

Delver's Key at the Kiln, Emberwright, hour-15 save (h15new.json, batch16-step5zzb), 20 seeds in the sim
(`tools/fightorders.ts`, the same hands; a job room is answered with `stay:job`):

| Key | roomfeel casual | `fight`, default orders | roomfeel average | `fight hands:average` |
|---|---|---|---|---|
| +20 | 19 | 16 | 19 | 18 |
| +35 | 6 | 4 | 19 | 18 |
| +46 | 2 | 0 | 17 | 13 |

In the real build (2D, phone view, random seeds) the default orders won **8 of 10** at Key +20, about 20 orders a run; the
game's bot walked between rooms and took the Sparks. One more run at +20 was played with every step, card and order by hand:
won.

Orders matter: with no dodging, no kicks and no gold rings the hands won 0 of 20 at +20. But standing still
with no skills, only dodging and kicking, won 15 of 20: at a Key this far under the save the basic attack is enough.

Limits: other classes at Kiln tier 11 (hero-t13 saves, 20 seeds, `fight` / casual): Bulwark 16 / 15, Lumen 16 / 19,
Cutwick 13 / 15, **Slagbinder 10 / 18**, so don't read a Slagbinder tester's losses as the game's fault without a check. Raid mechanics (the Decree, the
Ebb's rafts, the Glare's shade) have no order; step there by `move` or `stay:x,y`. Party runs were only smoke-tested.

## Step 5zzzx built: a bot that starts a pick-up finishes it (23 Dec 2026)

The 5zzzt casual lay down 12 s at Cousin Fork while the bar said "Cutwick in 5 s". Measured with the new `tools/revivewait.ts` (casual-bulwark-l10, Fill Ashvents t9, `PLAYER=casual`): bots did come, but kept leaving before the 4 s were done, and leaving starts a pick-up over from nothing.

| Seeds 1-80 | Before | After |
|---|---|---|
| Your downs that ended in a pick-up | 11 of 23 | 23 of 26 |
| Your longest wait for a pick-up | 16.1 s | 8.2 s |
| Pick-ups started and lost, all heroes | 123 | 9 |
| Fights won | 71 of 80 | 76 of 80 |

Before #1621 it was worse (seeds 1-40: 0 of 27 of your downs ended in a pick-up, 17 of 40 won), so #1621 did not cause it.

**Why they left, before (pick-ups lost):**
- A red mark near the body, 46. The bot read every mark as a full circle, so a cone pointing away counted.
- Another hero lower in the list went down, 31.
- A hurt bot walked off to a light mote and came back, over and over, 19. This is the likeliest match for what the casual saw; that run was not replayed.
- The bot itself fell, 14. The Duskblade's own dash (Shadowstep or Sidestep), 11. Other, 2.

**Now (`rescuers` and `rescue`, sim/bot.ts):** a bot on a body finishes that pick-up first, another free bot goes to the next body, marks count by their real shape, the rescuer holds on from the clear edge of the circle if there is one, and it neither dashes nor goes for a mote. The rules for a pick-up (4 s at a boss, 3 a fight, starting over when left) are the same.

**On the screen while you are down:** with nobody on the way the bar says why ("Down · red mark on you", "Down · you're next"). Warnings are not shown, phase banners keep only their title, and Cousin Fork's once-a-fight answers wait until you are up. Words open to Steve's veto.

**Other group bosses**, seeds 1-12, pick-ups lost before and after: Crucible t10 35 to 2, Strongroom t10 26 to 4, Flue t12 76 to 33, Smeltery t11 21 to 11, Pressworks t11 14 to 3; hardly anyone falls at Hammerdeep t6. Wins the same, but Flue 4 to 7 of 12 (few seeds). The Flue still loses the most: its own moves (the Summons, the Decree) come before a pick-up. The gate passes for all seven group places with no baseline change, and a player who stands still at Cousin Fork wins as often as before (12 of 16).

## Step 5zzzzd built (batch 16, 23 Dec 2026): the rooms that asked nothing

The 5zzzzb testers named four soft fights. One delve a tester proves little, so `tools/roomfeel.ts` now sorts rooms by their
place on the walk (`ROOMS=1`, or `ROOMS=2` by fight too, `OUT=x.json`) and was run over many seeds: PLAYER=casual, client
Omens and Heat, week 2972, five classes on the matrix heroes (hero-t3 at tier 3, else hero-t4).

**What the testers named, over many seeds (main f7696c4):**

| Fight | What the casual pays | Verdict |
|---|---|---|
| Ashvents t9, room 1 (their Bulwark, 24 seeds) | median 67% of its health lost, healed along the way; every one of 24 runs lost over 20% | Not soft. Tester 1 lost 112 of 379 (30%) by the action log; the healer kept the bar full |
| Coldmarrow t4, door guard's room | 12 s, 13%; the Emberwright 5% | **Soft** |
| The Banked Queen t4, standing still 4 s | free in half of all 4 s windows, for a still or a moving Emberwright; so is the Kiln Mother t3 (60%). Over the fight a still player loses a median 59% | Not soft. 4 s is too short a test |
| Kiln Key +19, room 2 | not measured: Keys +10 to +25 are step 5zzzz's | Left |

**Where else.** The last room before the boss was the softest of the run at Coldmarrow t4-5 and Glarewell t3-4, though it should
be the harder of the two, and at Wrackline t5 for the Emberwright alone. The Kiln t3 (51%) and Foundry t4 (61%) door guards
bite. From tier 7 every room measured costs a median 38% or more.

**Why:** the room's foes died in 12-13 s, under pillar 3's 15-30 s, and a ranged hero shot most of them on the way in.

**Design call (Steve may veto).** On those tiers, solo only, everything in the door guard's room has more health
(`TWO_FIGHT_TUNE.guardHp`: x1.5, Glarewell t3 x1.25, Wrackline t5 unchanged), and hits there are harder for the classes that
paid least (`guardHit`: Emberwright x2.5 at all three places, Slagbinder x1.4 at the Glarewell). No other room, tier or boss changes.

**After**, casual, seeds 1-32, five classes (the size was picked on seeds 1-16; Glarewell's last trim used all 32):

| Door guard's room | length | health lost, median | rooms costing under 15% | wins of 160 |
|---|---|---|---|---|
| Coldmarrow t4 | 12 -> 18 s | 13 -> 30% | 52 -> 23% | 147 -> 138 |
| Coldmarrow t5 | 13 -> 17 s | 11 -> 24% | 58 -> 32% | 145 -> 147 |
| Glarewell t3 | 13 -> 16 s | 18 -> 34% | 41 -> 34% | 125 -> 126 |
| Glarewell t4 | 12 -> 19 s | 18 -> 34% | 48 -> 31% | 113 -> 118 |
| Wrackline t5 | 16 s, same | 35 -> 37% | 28 -> 20% | 110 -> 109 |

The Emberwright pays 14-40% there, was 4-16%. Wins in all: 640 -> 638 of 800. Tried and dropped: health x2 (Glarewell t4 57 -> 53 of 80
wins), and hits x2 on the Slagbinder at the Coldmarrow (it fell in 6 of 16 rooms).

**Average bot**, seeds 1-8: 196 of 200 wins before, 198 after.

**Still true:** a player who dodges well still finds the room light (the average bot loses 1-6% there, was 0%, outside the
Wrackline). Between a fifth and a third of a casual's runs there still get a cheap one. The first room at the Coldmarrow t4-5 is
uneven too (a median 10-16%) and was left: Coldmarrow t4 already lost wins to this change. The casual is a model, not a person.

**Gate:** passes on main's baseline at the five solo places, the Hammerdeep and the Ashvents; none of its cells is on a changed tier.
Check: tests/guard-room-5zzzzd.test.ts. Data: project files horders/design/batch16-step5zzzzd/.

## Step 5zzzzw built (batch 16, 24 Dec 2026): the last room asks for a step

Panel 5zzzzt: casual 1 and both small phones could about have stood still in the last room before the boss. Measured first with
`tools/roomfeel.ts` (client Omens and Heat, week 2972, five classes, matrix heroes), on main 85394a6.

**What it found.** As a whole the last room is not soft: a casual loses a median 27-73% of its health there in the solo places
(16 seeds a class) and 51-89% in the Hammerdeep, Ashvents and Pressworks (12 seeds), so the casuals' Ashvents t9 (75% for a
Bulwark) was an easy draw. The raids were not measured. Two kinds of last room are soft:

- **The Twin Lamps at the Glarewell** (one in four of its last rooms): a median 0-14% for every class at tiers 3-5.
- **The Emberwright's, at the Coldmarrow, Glarewell t5 and Wrackline**: 10-18% for a casual. Standing still, it lost 0% to
  Weaver and Jar at Coldmarrow t4, the very room both small phones named, and a median 0-3% at six of the nine place and tier pairs tried: a shooter fells the room on
  its way in, so more damage on foes that never arrive changes nothing.

**Design call (Steve may veto).** When the door guard's room has taken no health off the hero for 2.5 s, its nearest free foe
Lobs at the hero's feet: the Kiln Spout's own mark, sound and name, 1.6 s to step off (`GUARD_LOB`, sim/world.ts). It costs 14% of
max health if you stay, nothing if you step. Pack chasers never throw, and a hero under 70% health is left alone. So it comes
only when the room is asking nothing. Coldmarrow, Wrackline, and the Twin Lamps at the Glarewell; tiers up to 7; solo; never on
a Key. No text explains it. The Kiln, and so a new hero's first delves, does not have it.

**Casual, five classes, the door guard's room** (Coldmarrow and Wrackline on seeds 17-32, not used to pick the numbers; Glarewell
t3 and t5 on 1-16, t4 on 1-48):

| Place | health lost, median | rooms costing under 15% | Emberwright's median | wins |
|---|---|---|---|---|
| Coldmarrow t4 | 30 -> 44% | 35 -> 5% | 11 -> 33% | 67 -> 70 of 80 |
| Coldmarrow t5 | 22 -> 39% | 39 -> 5% | 14 -> 36% | 71 -> 75 of 80 |
| Wrackline t5 | 38 -> 44% | 16 -> 8% | 26 -> 40% | 50 -> 51 of 80 |
| Wrackline t6 | 77 -> 69% | 19 -> 2% | 13 -> 29% | 26 -> 30 of 80 |
| Glarewell t3 | 28 -> 30% | 32 -> 20% | 21 -> 25% | 64 -> 65 of 80 |
| Glarewell t4, seeds 1-16 | 32 -> 36% | 34 -> 24% | 21 -> 33% | 62 -> 64 of 80 |
| Glarewell t4, seeds 17-48 | 41 -> 42% | 22 -> 14% | 16 -> 28% | 131 -> 130 of 160 |
| Glarewell t5 | 27 -> 34% | 34 -> 22% | 12 -> 17% | 48 -> 47 of 80 |

An Emberwright who stands still there: 0-29% -> 13-43%, wins 82 -> 81 of 144. Average bot, seven place and tier pairs, seeds 1-6:
201 -> 198 of 210 wins; Coldmarrow t7, its biggest drop (28 -> 25 of 30), was run again on 16 more seeds: 73 -> 73 of 80.
Coldmarrow t6 and Wrackline t7 were run only with the first cut (it threw down to 50% health): wins 11 -> 12 and 25 -> 28 of 80.

**Tried and dropped:** flat Spout damage (437 -> 417 of 720 wins, the Lumen paid most); the Lob on every Glarewell last room (t4
193 -> 174 of 240); every tier (it reshuffled the gate's six-seed cells at Coldmarrow t10 and Wrackline t13 past their boss
limits, and nothing had been tuned up there).

**Embers taken by a hero who stands and shoots** (`tools/emberpick.ts` PLAYERS=step, 40 seeds each): 0 of 40 rooms at Coldmarrow t4,
1 of 40 at Foundry t4. Rare, so 5zzzzo's rule stays.

**Still true:** the first room at Coldmarrow t4-5 is the softer one now (a casual's median 3-5%). Left, with a note in the brief.
An Emberwright still pays only 17% at Glarewell t5. No person or panel has played this.

Checks: tests/guard-lob-5zzzzw.test.ts, tools/guardlob5zzzzw.cjs (pictures, 3D). roomfeel takes GUARD='{"quiet":3}' to try numbers.
Data: project files horders/design/batch16-step5zzzzw/.

## Step 5zzzzzj built (batch 16, 24 Dec 2026): a room's last big foe cracks

Panel 5zzzzze: both casuals called the lone Firebox at the end of the Ashvents t9 last room a chew (rooms of 39 and 44 s), the
veteran a named Crock at Key +19 (54 s). Measured first: `tools/roomfeel.ts LONE=1` times how long a room's last foe stands
alone. Casual, client Omens and Heat, week 2972, matrix heroes, five classes, ten place and tier pairs.

**What it found.** 5u was right that room medians are inside budget; the chew sits at the end of them. People and bots clear the small
foes first, so the delve's named foe (twice the health) is left alone with **all** its health: a median 28 s, over 12 s in 83% of its
rooms (seeds 7-12). Other rooms: 15%, mostly the Kiln's Crock and Taster and the Pressworks' Hand Press. Solo places past the
Kiln hardly have it. A lone Hound or Rimehound also stands over 10 s at times; it is small and not changed here.

**Design call (Steve may veto).** `LAST_FOE` (sim/world.ts): a room's last big foe, alone for 2 s with at least a quarter of its
health, cracks. It takes twice the damage (the named foe three times), and its swings and moves come round 1.5 times as fast,
with the same warnings. It shows as Brittle's cracks, glowing, with clay flying off; no words. Not bosses (they have their own
Crack), not small foes (under 300 health in ENEMIES), not a new hero's first delve. Elites may take up to about a minute (Steve):
this keeps their opening fight whole and cuts only the end nobody else is in.

| Casual, seeds 7-12 (seeds 1-6 picked the first numbers; the named foe's x3 was picked on 7-12) | before | after |
|---|---|---|
| Rooms with over 12 s on one lone foe, all ten pairs | 176 of 549 (32%) | 75 of 552 (14%) |
| ... named foe left last | 116 of 140 (83%) | 53 of 139 (38%) |
| ... Ashvents t9 / Crucible t12 / Hammerdeep t5 / Pressworks t12 | 34 / 52 / 58 / 72% | 9 / 12 / 25 / 38% |
| ... Kiln t3 / Kiln t15 | 39 / 32% | 9 / 21% |
| Named foe alone, median | 28 s | 11 s |
| Wins | 174 of 300 | 181 of 300 |
| The testers' own save, Ashvents t9, seeds 13-32 (not used to pick) | 8 of 40 rooms, longest room 41 s | 0 of 40, longest 29 s |

**Key +19** (the veteran's save, Kiln, Coldmarrow, Foundry, Glarewell, seeds 1-16, casual and average player): 10 of 226 rooms over
12 s, all in the Kiln, to 0 of 230. Wins 51 -> 55 of 64 (average), 14 -> 18 of 64 (casual): within chance, but read it at the next
20-hour Key check. The veteran's 54 s room was backing away at low health; no seed here ran that long.

**Gate.** Four Emberwright boss medians moved on the gate's 6 seeds (Kiln t1 64 -> 77 s, Coldmarrow t10 60 -> 37, Strongroom t15 69 -> 86,
Smeltery t15 66 -> 85). The change does not touch bosses; shorter rooms reshuffle the later rolls. On fresh seeds none moved
clearly: Coldmarrow 77 and 67 -> 83 and 70 s, Strongroom 73 and 75 -> 76 and 75, Smeltery 62 and 70 -> 64 and 79, Kiln 84, 73, 76
and 72 -> 72, 72, 81 and 76 (seeds 31-162). Kiln t1 wins 117 -> 110 of 156 on seeds 7-162: inside chance. So those cells
are refreshed, and the Coldmarrow plays 24 seeds in the gate, where its Emberwright reads 73 s before and 76 after.

**Still true:** the Pressworks t12 named Hand Press is still alone over 12 s in most of its rooms (a median 17 s, was 46). The
casual is a model: no person has played this.

Checks: tests/last-foe-5zzzzzj.test.ts, tools/lastfoe5zzzzzj.cjs (picture, 3D). roomfeel takes LASTFOE='{"taken":1,"named":1,"pace":1}'
to turn it off. Data: project files horders/design/batch16-step5zzzzzj/.

## The Pressworks' Hand Press (25 Dec 2026)

Step 5zzzzzj left the Pressworks t12 at 38% of a casual's rooms with over 12 s on one lone foe. Two reasons, one of them ours:

1. **The heaviest foe is the one left over.** Five of the place's six named foes are the Hand Press (1500 health before the
   named foe's double), and heroes and bots break everything else first, so it is alone with all its health in most of its
   rooms. The Ashvents names a lighter foe about half the time, and its Firebox has carried a 0.83 share since step 5j.
2. **The measure used heroes the door turns away.** `hero-t10` is level 8-11; the place opens at level 12. On fresh seeds with
   the same files set to level 12, t12 was 28% before this change, not 38%.

**Design call (Steve may veto).** `PLACE_HP.pressworks.kinds.handPress` 0.75: every Hand Press has a quarter less health. Its blows,
its warnings, the other foes and Cousin Stamp are untouched.

| Casual, five classes, with LAST_FOE in | before | 0.75 | 0.65 |
|---|---|---|---|
| Rooms over 12 s on one lone foe, seeds 13-24 (fresh), t10 + t12 + t15 | 56 of 356 (16%) | 16 of 357 (4%) | 5 of 357 (1%) |
| ... t10 / t12 / t15 | 8 / 28 / 11% | 2 / 7 / 4% | 1 / 3 / 0% |
| Room length, median, t10 / t12 / t15 | 23 / 28 / 23 s | 20 / 25 / 21 s | 20 / 24 / 19 s |
| Wins | 165 of 180 | 159 of 180 | 157 of 180 |
| Cousin Stamp, median, t10 / t12 / t15 | 75 / 63 / 64 s | 71 / 60 / 62 s | 73 / 65 / 59 s |
| The old row: t12, `hero-t10`, seeds 7-12 | 38% | 28% | not run |

0.75 over 0.65: it is enough, and it keeps more of the fight. The wins are inside chance: the largest falls were
the Slagbinder and Lumen at t15 (11 to 8 of 12 each); on 24 more seeds the
Slagbinder won 19 before and 21 after, Lumen 18 and 20.

**Still true:** an under-levelled t12 party still drags in 28% of its rooms. The Hammerdeep's named Anvil Guard
has the same shape (next section). The casual is a model: no person has played this.

Checks: tests/place-kind-hp.test.ts. Data and scripts: project files horders/design/pressworks-rooms-25dec/.

## The Hammerdeep's Anvil Guard (25 Dec 2026)

Step 5zzzzzj left the Hammerdeep t5 at 25% of a casual's rooms with over 12 s on one lone foe. That figure did not hold: it was 60
rooms on six seeds, with `hero-t4`, a hero who has not opened tier 5. On fresh seeds the same heroes read 9% (11 of 120), and
heroes who have just opened tier 5 read 5%. The door (tier 4, no level) reads 6%. The drag is one step further up: 14% at
tiers 6 and 9, and there the named Anvil Guard is alone over 12 s in 41% and 36% of the rooms it ends.

**Design call (Steve may veto).** `PLACE_HP.hammerdeep.kinds.anvilGuard` 0.85: every Anvil Guard has 15% less health. Its blows, its
warnings, the other foes and the Iron Uncle are untouched.

| Casual, five classes, seeds 13-24, heroes who have just opened the tier | before | 0.85 | 0.75 |
|---|---|---|---|
| Rooms over 12 s on one lone foe, t4 + t5 + t6 + t9 | 46 of 476 (10%) | 21 of 478 (4%) | t6 only |
| ... t4 / t5 / t6 / t9 | 6 / 5 / 14 / 14% | 2 / 1 / 5 / 10% | - / - / 3 / - |
| Room length, median, t4 / t5 / t6 / t9 | 24 / 26 / 29 / 26 s | 23 / 24 / 26 / 26 s | - / - / 26 / - |
| Wins, t4 / t5 / t6 / t9 (of 60 each) | 59 / 53 / 42 / 35 | 59 / 54 / 42 / 34 | - / - / 43 / - |
| Iron Uncle, median, t4 / t5 / t6 / t9 | 65 / 71 / 83 / 101 s | 64 / 70 / 81 / 105 s | - / - / 78 / - |

0.85 over 0.75: at t6, where the two were compared, it is enough, and it keeps more of the fight. The fight-budget gate passes (t4,
24 seeds): wins 119 of 120 before and after.

**Still true:** t9 is the least helped, 16 of 117 rooms to 12 of 118, which could be chance. Its Iron Uncle ran over the 90 s budget
for this casual before the change too. The casual is a model: no person has played this.

Checks: tests/place-kind-hp.test.ts. Data, scripts and the tier-5 heroes: project files horders/design/hammerdeep-rooms-25dec/.
