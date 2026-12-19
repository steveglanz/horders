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
