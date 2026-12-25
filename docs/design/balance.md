# Balance targets and numbers

All numbers come from the autopilot (`sim/bot.ts`), which plays worse than a good person and better than a new one. Re-run the commands below and update the tables when a change touches combat, loot or pacing.

## Targets

| What | Target | Why |
|------|--------|-----|
| Delve length | 3 to 6 minutes | Phone sessions; "one more run" |
| Opener fight | 15 to 40 s | Warm-up, teaches one mechanic |
| Named or hard fight | 30 to 70 s | Long enough to see every mechanic twice |
| Boss fight | 45 to 120 s | Raid-boss feel without dragging |
| Tier 1 win rate, good bot | 70% or more | A skilled player shouldn't lose on day one. noviceAid (tiers 1 to 3) is meant to lift this, so there is no upper bound (changed 21 Nov 2026) |
| Tier 1 win rate, novice reference | No band for now (changed 23 Nov 2026) | The old `LAG=0.3 SKILL=0.5` reference overstated melee difficulty. reactBot can't be tuned into 40 to 65% for most classes (below), so until real player data exists, novice runs are only used to compare classes and changes, never as a target |
| Tier climb | Win rate settles near 40 to 50% at the hero's "wall" tier | Always a tier that pushes back |
| Hero level 20 | About 40 to 60 runs | From the original plan |
| Forge | Worn gear trails the Forge cap by 2 to 4 levels; over 10 days the Forge is worth about 1 tier against hoarding; embers don't pile up (changed 21 Nov 2026 from "about 1 upgrade per run", see economy.md) | A sink that feels like steady progress, not a power spike |
| New class vs Emberwright | Within ±10 points of tier 1 win rate | Roles differ, power doesn't |

## Latest numbers (20 Nov 2026, main at 1a0e83c plus this PR)

**Single delves, tier 1, fresh hero** (`npx vite-node tools/balance.ts`, `SEEDS=...`, `SKILL=...`)

| Bot | Seeds | Wins |
|-----|-------|------|
| Good (skill 1) | 1 to 8 | 7 of 8 |
| Good (skill 1) | 11 to 20 | 9 of 10 |
| Weak (skill 0.5) | 1 to 10 | 8 of 10 |

Fight lengths over seeds 1 to 12, good bot: openers 13 to 39 s, named and hard fights 25 to 78 s, boss 19 to 98 s (seeds 1 to 8), whole delve 157 to 264 s.

**Reading:** tier 1 is easier than the target, especially for the weak bot (8 of 10 against a 40 to 60% target). Openers sit on target. Not changed in this PR, because the class-system PR changes combat next; retune tier 1 after it merges.

**50 runs in a row with hero progress carried** (`npx vite-node tools/progression.ts`; `FORGE=0` turns off salvage and the Forge)

| | Run 10 | Run 20 | Run 30 | Run 40 | Run 50 | Wins |
|---|---|---|---|---|---|---|
| No Forge: hero level / gear score / tier | 7 / 12 / T8 | 11 / 18 / T12 | 14 / 22 / T11 | 17 / 25 / T13 | 19 / 28 / T14 | 20 of 50 |
| With Forge: hero level / gear score / tier | 7 / 12 / T7 | 11 / 18 / T9 | 14 / 22 / T11 | 16 / 25 / T12 | 18 / 29 / T13 | 21 of 50 |

With the Forge the bot made 60 upgrades in 50 runs (1.2 per run), and its ember balance stayed between 2 and 24, so nothing piles up. Gear score ends one point higher. The tier column is noisy because the runs diverge once loot differs.

**Reading:** hero pacing is on target (level 18 to 19 by run 50). Tiers climb one per win up to about tier 8, then the bot hits a wall around tier 11 to 13 and wins about 40% there, which matches the target. The wall exists only because numbers scale, which is what Omens (roadmap R3) fix.

## Omens (20 Nov 2026, on the classes branch c04aaf3)

Each Omen forced on at tier 1, 24 seeds, good bot (`OMENS=<id> SEEDS=$(seq -s, 1 24) npx vite-node tools/balance.ts`). Target: each Omen costs a few wins or a clear chunk of health, and none is a run-ender on its own.

| Omens | Emberwright wins | Health left on wins | Duskblade wins |
|-------|------------------|---------------------|----------------|
| none | 20 of 24 | 94 | 7 of 24 |
| Kindled Dead | 20 | 84 | 5 |
| Shared Pain | 18 | 63 | 5 |
| Quickened | 20 | 65 | 4 |
| Warded | 18 | 76 | 1 |
| Volatile Ground | 21 | 82 | 4 |
| Volatile Ground + Warded + Shared Pain | 17 | 78 | 3 |

Tuning history: Volatile Ground started at 24 damage every 12 s with a 1.5 s warning and cut wins to 12 of 24, mostly by landing during boss soak circles. It now never erupts while a soak circle is up, and it hits for 16 every 15 s with a 1.8 s warning. Kindled Dead started at 22 damage in a 75 radius and did nothing, so it's now 35 in a 90 radius.

**Duskblade** loses far more than the Emberwright even with no Omens (7 of 24 against 20 of 24). That's for the skills team; it's been flagged to them. Warded hurts it most (1 of 24), so check again once its kit is tuned.

50-run progression with Omens (`tools/progression.ts`; `NO_OMENS=1` to compare; `WEEK=n` picks the rotation):

| | Run 10 | Run 30 | Run 50 | Wins | Wall tier |
|---|---|---|---|---|---|
| No Omens | T7, hero 7 | T11, hero 14 | T13, hero 18 | 21 of 50 | about 12 to 13 |
| Week 0 (Kindled Dead, Warded, Quickened) | T6, hero 7 | T9, hero 13 | T11, hero 17 | 21 of 50 | about 11 |
| Week 2901 (Quickened, Shared Pain, Kindled Dead) | T8, hero 7 | T12, hero 14 | T13, hero 18 | 20 of 50 | about 12 to 13 |

**Reading:** the wall tier moves by about one or two depending on the week, which is the weekly variety we want, and total wins hold steady. Hero pacing is unchanged.

## Forks (20 Nov 2026, on the classes branch plus Omens)

`BOT_PATH=steady|named npx vite-node tools/paths.ts` runs 24 tier 1 delves with no Omens.

| Path policy | Wins | Average delve | Items picked up | Average rarity (0 Common to 4 Mythic) | Epic or better |
|-------------|------|---------------|-----------------|----------------------------------------|----------------|
| Always steady | 20 of 24 | 211 s | 164 | 1.46 | 23 |
| Named when offered | 19 of 24 | 225 s | 177 | 1.58 | 34 |

**Reading:** the named path costs about one win in 24 and 14 seconds, and pays about 50% more Epics. That's the trade we want: worth it for a confident player, not mandatory. Shrines show up in roughly two of every three forks that have no named option left, which is mostly the third fork. The bot only takes a shrine below 60% health, which it rarely is after the 30% heal, so shrine numbers need human playtests.

## Drowned Foundry (20 Nov 2026)

`npx vite-node tools/foundry.ts` runs 24 tier 1 delves with a fresh hero and no Omens. `DUNGEON=kiln` and `SKILL=0.5` are optional.

| Bot | Kiln Depths | Drowned Foundry | Foundry boss fight |
|-----|-------------|-----------------|--------------------|
| Good (skill 1) | 19 to 20 of 24 | 18 to 19 of 24 | 58 to 59 s average |
| Weak (skill 0.5) | 22 of 24 | 17 of 24 | 71 s average |

**Reading:** the Foundry is about 20 points harder than the Kiln for the weak bot and about the same for the good bot. The new fights punish sloppy play (missed Quenches, never kiting) more than they punish raw power, which is the intent. The good bot kites Maelra over a vent every time her Temper reaches 2, so her average Temper stays near 1. Humans will likely carry more stacks, so watch this in playtests. The weak bot doing better than the good bot in the Kiln is noise from forks and drafts over 24 seeds.

## Grit (20 Nov 2026)

50-run progression, autopilot, Kiln (`tools/progression.ts`, `NO_GRIT=1` for off). Ran twice, same results both times.

| Week | Grit | Wins | Longest losing streak | Final tier |
|------|------|------|----------------------|-----------|
| 0 | off | 21 | 6 | 13 |
| 0 | on | 20 | 4 | 12 |
| 2901 | off | 19 | 6 | 12 |
| 2901 | on | 20 | 5 | 13 |

Grit shortens the worst losing streak by 1 to 2 runs without changing total wins or how far the hero climbs. That fits the goal: it gets you past a wall, it doesn't carry you. The target is a longest streak of 4 or fewer, so week 2901 is still one over. Next lever if playtests agree: 4 stacks, not a bigger per-stack bonus.

Party health scaling (×1, 1.775, 2.5, 3.175) doesn't change solo, so it has no solo numbers yet. It needs co-op playtests.

## Daily bounty (20 Nov 2026)

Autopilot with no gear, 30 days in a row (days 20400 to 20429), `tools/bounty.ts`. Normal delves use the same bot and 12 seeds (`tools/balance.ts`).

| Hero's best tier | Bounty tier | Bounty wins | Avg time | Health left on wins | Normal delve at that tier |
|---|---|---|---|---|---|
| 2 | 1 | 20/30 | 137 s | 54% | 10/12 |
| 5 | 4 | 10/30 | 225 s | 46% | 6/12 |

Without the 2-level head start it was 17/30 and 1/30, because the hero reached the hard fights underleveled. With the head start, a bounty plays a little harder than a normal delve at the same tier, which is about right for a run you take one tier below your best. Real heroes have gear, which this bot doesn't, so they'll win more. Volatile Ground was the hardest twist at tier 4 (0 of 6), so watch it once players arrive. Runs take 2 to 4 minutes, which suits a quick daily.

## Foundry sustain: vent heal (20 Nov 2026)

The skills team found that Maelra is a long fight with no healing at all, so the Lumen (the only class that heals itself) won 54 of 60 there while the others trailed. The encounter fix: boiling off her Temper in a steam vent now heals the hero 4% of max health per stack (up to 5 stacks, so 20%). Healing comes from playing the fight's verb, not from a free rest.

Emberwright with the autopilot, Foundry tier 1, seeds 1 to 60 (`tools/foundry.ts`): 47 wins before, 51 after. The boss fight still averages 62 to 63 s. (Duskblade reads 0 on this branch because its melee bot fixes are in PR #4. The skills team re-measures all four classes on a merge.)

## Geared reference heroes (20 Nov 2026)

Balance tools play an ungeared bot by default, which badly understates real heroes at higher tiers. `tools/progression.ts` now takes `SNAP=4,6,8`, which saves the hero (gear, passives, level) the first time each tier unlocks, to `tools/heroes/hero-t<N>.json`. `tools/foundry.ts` takes `HERO=<path>` to play with that hero. The autopilot unlocks tier 4 after 3 runs, tier 6 after 6 and tier 8 after 8.

Emberwright, seeds 1 to 40:

| Tier | Dungeon | No gear | Reference hero |
|---|---|---|---|
| 4 | Foundry | 8 | 40 |
| 6 | Foundry | 0 | 38 |
| 6 | Kiln | – | 38 |
| 8 | Foundry | – | 34 |
| 8 | Kiln | – | 35 |

With gear, the Foundry plays about as hard as the Kiln at the same tier, which was the goal. Class balance at tier 4 and above should be measured with these heroes, not ungeared.

### Which reference counts for class balance

1. **Geared tiers come first.** Use each class's own heroes (`CLS=<class> SNAP=4,6,8`), averaged over 3 progressions (`SEED_OFFSET=0,1,2`, saved as `hero-t<N>-<offset>.json`), because a single hero is noisy. Target: every class within 10 points of the others in each dungeon at tiers 4, 6 and 8.
2. **Tier 1 with no gear is the first-impression check.** Every class should win 40 to 60% with the weak bot (`SKILL=0.5`) and stay within 15 points of the others with the full bot. It must not be the bar for tuning, because players leave tier 1 within a few runs.

## Tier 1 first impression: a better novice proxy (20 Nov 2026)

`SKILL=0.5` barely weakens the autopilot, because its move direction is normalised: halving every avoidance force leaves the direction almost unchanged. So the Kiln at tier 1 read 83 to 100% even "at half skill". The bot now has a reaction time: `laggedBot(lagTicks, skill)` in `sim/bot.ts`, or `LAG=<seconds>` in `tools/balance.ts`. It acts on what it decided that long ago, moves and casts alike. A phone player's reaction time is a fair stand-in for a new player.

Kiln, tier 1, seeds 1 to 24, `SKILL=0.5`, on `stack` 750b9d5:

| Reaction time | Emberwright wins |
|---|---|
| 0 s | 22 |
| 0.3 s | 13 |
| 0.5 s | 8 |

With `LAG=0.3 SKILL=0.5` (the new novice reference): Emberwright 13, Duskblade 0, Bulwark 6, Lumen 23 out of 24.

Tier 1 itself is in range: the Emberwright is at 54% against the 40 to 60% target, so I'm leaving the fight alone. The spread between classes for slow players is the problem. The Duskblade is unplayable and the Lumen near-automatic, which goes to the skills team as forgiveness in the kits.

## Loot rarity: make Epics and Mythics feel earned (20 Nov 2026)

Steve got two Epics and a Mythic in his first delve. Before the change, every win guaranteed a boss Epic, named fights could raise a clear bag to Epic, and Mythics could drop at tier 1.

Changes: Epic weight 3.4 → 1.5 and Mythic 0.6 → 0.3. No Mythics below tier 3 (`MYTHIC_FROM_TIER`). The boss guarantees an Epic only on the first clear of a tier from tier 2 (`FIRST_CLEAR_EPIC_TIER`, `WorldOptions.firstClear`), and otherwise drops Rare or better. Clear bags top out at a guaranteed Rare. Bad-luck protection (an Epic after 10 dry runs) is unchanged.

Fresh hero, one run, seeds 1 to 40 (`tools/loot.ts`):

| | Runs with an Epic or better | Runs with a Mythic |
|---|---|---|
| Tier 1, before | 36/40 | 2/40 |
| Tier 1, after | 4/40 | 0/40 |

50-run autopilot progressions (`tools/progression.ts`, which now prints Epics, Mythics, the first Mythic run, and the longest stretch without an Epic):

| | Epics | Mythics | First Mythic | Longest stretch without an Epic | Wins | Final gear score |
|---|---|---|---|---|---|---|
| Before (2 heroes) | 54, 55 | 0, 7 | –, run 3 | 2, 2 | 18, 21 | 25, 28 |
| After (4 heroes) | 20, 19, 15, 16 | 2, 2, 2, 1 | runs 37, 16, 20, 6 | 10, 6, 9, 10 | 19, 21, 21, 18 | 27, 29, 27, 25 |

The ladder doesn't get harder: wins and gear score stay level, because a Rare at the same item level is close in power. Epics now come every 2.5 to 3 runs, and Mythics about one per 25 to 50 runs.

## The Glarewell (21 Nov 2026)

Measured with `tools/foundry.ts`, seeds 1 to 24, with the geared reference heroes (Emberwright). `DUNGEON=glarewell TIER=7 HERO=tools/heroes/hero-t6.json` and so on.

| Hero | Dungeon and tier | Wins of 24 | Boss fight |
|---|---|---|---|
| hero-t6 | Foundry, tier 7 | 21 | 115 s |
| hero-t6 | Glarewell, tier 7 | 22 | 127 to 129 s |
| hero-t8 | Kiln, tier 8 | 18 | 120 s |
| hero-t8 | Glarewell, tier 8 | 24 | 104 s |
| ungeared | Glarewell, tier 7 | 0 of 16 | – |

**Reading:** a geared hero arriving at tier 7 finds the Glarewell about as hard as the Foundry at the same tier, which was the target. Ungeared heroes can't clear it, as with the Foundry at tier 6. Most of the danger is in the Brandkeeper fights (8 to 14 Brand bursts a run) and the long boss fight. Glare hits the bot 1 to 4 times a run, so it hides most of the time. Humans will likely be hit more, so watch Glare in playtests.

**A bug found while tuning:** the first build ran the Glarewell elites' ability timers twice a tick, so the Brandkeeper branded 16 to 19 times a fight. That's fixed. The boss's clocks (enrage, phases, pillar cracks) now run every tick, even while she casts. The Lens Sweep keeps the cadence that was measured (every 1.7 s, every 1 s enraged), now written down as `GLARE.sweepEvery`. The Foundry's elites and Maelra use the same double-timer pattern. It's left alone because their tuning was measured with it, so it's a known quirk rather than a bug to fix silently.

**Kiln and Foundry unchanged:** `tools/hashcheck.ts` (4 classes, 2 dungeons, 3 seeds) prints the same output on main and on this branch.

## Kiln acolytes: Kindle casts (21 Nov 2026)

> **Rolled back the same day.** See [Kindle rolled back](#kindle-rolled-back-21-nov-2026) below.

Acolytes used to channel 0.8% of their ward's health per second with no tell. Now they cast **Kindle**: a 1.8 s interruptible cast every 6 s that heals 4.8% (the same rate if nobody Quenches). The first cast comes 2.5 s after they appear, with the second acolyte 1.5 s later. Numbers are in `ACOLYTE` in `sim/world.ts`.

The first version made novices lose more. The novice bot Quenched Kindles, and then had no Quench left for the Brute's Ground Pound. Two rules fixed that, and both are good for players too:
- Quench's auto-target treats a Kindle as the least urgent cast, so it takes a Ground Pound or Cataclysm first if one is up.
- Quenching a Kindle costs only half of Quench's cooldown.

Novice proxy (`tools/balance.ts`, LAG=0.3 SKILL=0.5, Kiln tier 1):

| Class | Seeds | main | first version | shipped |
|---|---|---|---|---|
| Emberwright | 1 to 120 | 69 | 54 | 69 |
| Duskblade | 1 to 120 | 67 | 54 | 66 |
| Bulwark | 1 to 40 | 22 | 25 | 27 |
| Lumen | 1 to 40 | 37 | 37 | 38 |

Geared hero-t4 in the Kiln at tier 4, seeds 1 to 40: 37 wins on main, 38 after.

## The Glarewell with the post-#17 heroes (21 Nov 2026)

The first Glarewell numbers above used the old reference heroes in `tools/heroes`. The skills team then found a 22-point class spread with their newer heroes (`heroes-r2`), mostly because the bot didn't hide from Glare. They fixed its shade-seeking (PR #30), and the Glare warning went to 2.6 s (PR #29).

Re-measured on main: `tools/foundry.ts`, tier 7, three hero-t6 heroes per class from the skills team's `heroes-r2`, seeds 1 to 40. Each cell is the average wins out of 40.

| Class | Glarewell, tier 7 | Foundry, tier 7 |
|---|---|---|
| Bulwark | 33.0 | 23.3 |
| Lumen | 32.7 | 21.3 |
| Emberwright | 30.7 | 27.3 |
| Duskblade | 26.3 | 28.3 |

**Reading:** the class spread in the Glarewell is 6.7 points, inside our 10-point bar. At tier 7 it plays a little easier than the Foundry at the same tier, which suits the dungeon you've just unlocked. No retune for now. The Bulwark gets Glared most (23% before the 2.6 s warning) because it has no movement skill, so keep an eye on it in playtests. The Foundry's own tier 7 spread is 7 points (Lumen 21.3, Duskblade 28.3). That belongs to the skills team's matrix, not to this change.

## Alchemy: potions (21 Nov 2026)

`POTION=<id>` in `tools/balance.ts` and `tools/foundry.ts` brews that potion for every run. With no potion, `tools/hashcheck.ts` prints the same output as main.

Novice proxy (LAG=0.3 SKILL=0.5), Kiln tier 1, seeds 1 to 60, wins out of 60:

| Potion | Emberwright | Duskblade |
|---|---|---|
| none | 35 | 32 |
| Rising Draught (25%) | 47 | 49 |
| Stillwater Tonic (40% faster) | 43 | 39 |
| Kindling Brew | 30 | 45 |

Geared Emberwright (`heroes-r2` hero-t6-0), Glarewell tier 7, seeds 1 to 40: none 32, Rising Draught (measured at 20%) 38, Kindling Brew 36, Stillwater Tonic (at 30% faster) 29.

**Reading:** Rising Draught is the strongest by far, worth 12 to 17 novice wins in 60, so it costs the most. A 40% version measured 51 of 60 for the Emberwright, which made losing nearly impossible, so it was cut to 25%. Stillwater and Kindling are modest, and seed noise is large (Kindling reads −5 for one class and +13 for the other), so treat them as small helps rather than precise numbers. Watch whether players buy Rising Draught every run once embers pile up. If they do, raise its cost or make it once a day.

### Rising Draught in groups (21 Nov 2026)
Engineering's #283 lets each hero in co-op bring their own potion. Before that, only the host's counted. Measured with `tools/group.ts` (Bulwark, Lumen, Duskblade, Emberwright, each in its heroes-r2 hero-t8-0 file), seeds 1 to 40, on #283's head. Wins out of 40:

| | No potion | Host's Rising Draught | Everyone's Rising Draught |
|---|---|---|---|
| Hammerdeep tier 8 | 25 | 40 | 40 |
| Ashvents tier 8 | 29 | 36 | 38 |
| Pressworks tier 10 | 27 | 37 | 37 |
| Crucible tier 8 | 28 | 31 | 33 |

With the Bulwark as host, one Rising Draught took the Hammerdeep from 25 to 40 of 40, because a saved tank prevents a wipe. With an Emberwright as host it went from 22 to 29, so it was always the tank's potion that mattered. With per-hero potions, every party can have the tank carry one. That pushes the group dungeons far past their 55 to 70% band and the raid past its 70% ceiling. The other potions are mild in groups: everyone on Kindling Brew won 29 in the Hammerdeep and 25 in the Crucible, and everyone on Stillwater Tonic won 24 and 27.

**Change:** Rising Draught works in **solo dungeons only** (`potionWorksIn` in sim/hero.ts, checked in `hurtPlayer`). In a group dungeon or the raid, the party's pick-ups (G6) do its job. A brewed Rising Draught isn't used up by a group run: it stays brewed for the next solo delve, and the potion sheet says "(kept for a solo delve)". Its card now says "Solo dungeons only." After the change, everyone's Rising Draught gives Hammerdeep tier 8 25 of 40 and Pressworks tier 10 27, the same as no potion. A solo Bulwark in the Kiln at tier 8 still goes from 27 to 31.

## Kindle rolled back (21 Nov 2026)

With the skills team's geared heroes (`heroes-r2` hero-t6-0, Kiln tier 6), the Kindle cast from #29 cost the Duskblade wins. Wins out of the seeds shown:

| Version | Duskblade, seeds 1 to 40 | Duskblade, seeds 41 to 120 |
|---|---|---|
| Before Kindle (channel, commit a332967) | 33 | 55 |
| Kindle cast, Quenchable (#29) | 28 | not run |
| Kindle cast that 20% of the acolyte's health in damage breaks | 25 | 52 |
| Continuous channel plus a break stun | 28 | 58 |
| Channel that heavy hits stagger | 20 (26 if it keeps circling) | not run |
| Channel, no stagger (shipped) | 33 | not run |

Emberwright 29, Bulwark 35 and Lumen 38 of 40 before Kindle; the shipped channel gives the same Emberwright and Duskblade results as before Kindle (29 and 33), as expected since the code path is the same.

**Reading:** every version that lets you stop the heal early made the Duskblade lose more, even though it lowered the boss's healing. A frozen acolyte pinning a melee hero on its touch damage explains part of it, but not all. The same pattern shows up with damage buffs (below): a faster Kiln Mother kill doesn't mean more Duskblade wins. That's worth a look by whoever owns the Kiln Mother's phases. The heal is now a steady 0.8% per second again, drawn as a pulsing beam, and the counter is to kill the acolyte.

## Verb sets (R4, 21 Nov 2026)

`SET=<id> SETN=2|3` in `tools/foundry.ts` turns the hero's head, hands and trinket into set pieces. Geared `heroes-r2` hero-t6-0, each set in its own dungeon at tier 7, wins out of 40 (seeds 1 to 40) with the full set against none:

| Set (dungeon) | Emberwright | Duskblade | Bulwark | Lumen |
|---|---|---|---|---|
| Kilnbreaker (Kiln), first tuning +6%/+10% | 17 vs 19 | 12 vs 15 | 31 vs 30 | 20 vs 19 |
| Kilnbreaker, shipped +10%/+15% | 12 vs 19 | 15 vs 15 | 29 vs 30 | 25 vs 19 |
| Tidewalker (Foundry), shipped 6% / +30% | 31 vs 27 | 31 vs 24 | 21 vs 16 | 28 vs 27 |
| Glarewarden (Glarewell) | 37 vs 32 | 29 vs 22 | 33 vs 29 | 33 vs 35 |
| Hearthkeeper (Coldmarrow, tier 10, hero-t8-0, 80 seeds halved) | 33.5 vs 28.5 | 28 vs 27 | 34 vs 30.5 | 29.5 vs 25.5 |

Duskblade with Tidewalker over 80 seeds (1 to 80): 60 with the set, 51 without. Tidewalker was trimmed from 8% / +40% because it read about +10 for the Duskblade in 40.

**Reading, with a noise warning:** at these tiers a 40-seed run moves by ±5 wins from any change in timing, so single cells aren't reliable (Kilnbreaker's Emberwright cell fell from 17 to 12 when the buff went *up*). Overall, Tidewalker and Glarewarden help by about 2 to 7 wins in 40, and Kilnbreaker's effect is inside the noise. Kilnbreaker only pays off when you land interrupts, and the bots interrupt less than a good player. Revisit with real player data before tuning it further.

## The Hammerdeep: first pass (21 Nov 2026)

`tools/group.ts` runs one bot per hero (`PARTY=bulwark,lumen,duskblade,emberwright HEROES=<heroes-r2 dir>`). heroes-r2 hero-t6-0, tier 6. The seeds differ by party because the runs were done in separate batches:

| Party | Seeds | Wins |
|---|---|---|
| Bulwark + Lumen + Duskblade + Emberwright | 1 to 36 | 15 |
| No healer (Bulwark + Emberwright + Duskblade + Emberwright) | 1 to 36 | 5 |
| No tank (Duskblade + Lumen + Duskblade + Emberwright) | 1 to 36 | 3 |
| Four damage dealers | 13 to 36 | 1 |
| Bulwark + Lumen duo | 13 to 36 | 1 |

Earlier tuning that didn't ship:
- **Sundered lasting 14 s** (longer than Anvilfall's 12 s cycle): every Anvilfall after the first was Sundered, and the tank died to the second or third.
- **Hammer Sweep at 26:** the tank took 65 per sweep on top of Anvilfall.
- **Choir at 10% +1.5%:** full party 18 of 36, but no healer 13 and no tank 13, so roles stopped mattering.

**Reading:** roles matter in the order we want. The full party is below the 60 to 75% target because the bots play their roles badly. The Bulwark doesn't save Anvil Skin for Anvilfall, and in traces the Lumen sat about 340 px from the tank and barely healed it. The skills team is fixing both bots. Retune after that, then give the duo its own pass.

## Kiln Brand placed away from the Kiln Mother: tried, not shipped (21 Nov 2026)

The skills team found melee heroes losing health to her contact hits while soaking the Kiln Brand. I dropped the Brand on the hero's far side from her (within 45°). Kiln tier 6, hero-t6-0, seeds 1 to 80, main against the change:

| Class | Main | Brand away |
|---|---|---|
| Emberwright | 60 | 65 |
| Duskblade | 60 | 61 |
| Bulwark | 71 | 77 |
| Lumen | 75 | 74 |

The Duskblade, the class it was meant to help, didn't move, and the Bulwark gained the most, which widens the Kiln class spread. So it's not shipped. The Duskblade's Kiln losses need another cause.

## The Hammerdeep retuned for the new group bots (21 Nov 2026)

The skills team's PR #54 fixes two bots: the Bulwark now saves Anvil Skin for an Anvilfall aimed at it, and the co-op Lumen heals the most wounded ally. With those bots and the first-pass numbers, every tier 6 full party won (24 of 24), the Bulwark + Lumen duo won 24 of 24, and a party with no tank won 15 of 24. That means the healer carried parties with no tank.

The retune:
- Anvilfall goes from 120 to 160 (before tierDamage), so a non-tank barely survives one hit.
- Ondrel's health goes from 4400 to 4800.

Choir of Iron stays at 12% + 2%.

heroes-r2 hero-t6-0, tier 6, seeds 1 to 60, wins out of 60:

| Party | Wins |
|---|---|
| Bulwark + Lumen + Duskblade + Emberwright | 40 (67%) |
| No healer (Bulwark + Duskblade + Emberwright + Duskblade) | 6 |
| No tank (Duskblade + Lumen + Emberwright + Duskblade) | 1 |
| Bulwark + Lumen duo | 15 |

The full party at other tiers (seeds 1 to 24): tier 4 with hero-t4-0 won 24 of 24, and tier 8 with hero-t8-0 won 2 of 24. A trial at Anvilfall 170 with 5600 health dropped the full party to 7 of 24.

**Reading:**
- The full party is inside the 60 to 75% target.
- With no tank or no healer, a party mostly loses, which is the point of a group dungeon.
- The duo can clear it about one run in four.
- Tier 4, where it unlocks, is a gentle first visit. Tier 8 is steep, so watch it once real parties play.

## Tier 1 table redefined, and Burnout ends stalled runs (C7, 21 Nov 2026)

QA's C7 sweep (main 8087db3) raised two points.

**1. The Kiln tier 1 win rate looked too high.** It was measured against the old rows. With the plain bot at `SKILL=0.5`, every class won 83 to 100%. That row predates the novice reference (`LAG=0.3 SKILL=0.5`, see "Tier 1 first impression"), and noviceAid lifts tiers 1 to 3 on purpose. I re-measured on the novice reference (main 15a4375, Kiln, tier 1, seeds 1 to 24, ungeared):

| Class | Wins | Avg HP left on wins |
|---|---|---|
| Emberwright | 15/24 (62%) | 59 |
| Duskblade | 15/24 (62%) | 63 |
| Bulwark | 12/24 (50%) | 102 |
| Lumen | 22/24 (92%) | 130 |

The rows are now "good bot: 70% or more" and "novice reference: 40 to 65%". Three classes are inside the range. The Lumen is above it, which stays accepted as the gentlest novice class until there is real player data (see project memory). There's no tuning change. The Emberwright's low HP on wins (59 against 63 to 130) is on the watch list for skills' C5 talents.

**2. Runs that can neither be won nor lost.** A kiting Lumen against an enraged Kiln Mother ran past 1500 s with 549 live adds. An Emberwright in a Foundry tier 8 opener left the Sluice Crawler at full health forever. The fix is **Burnout** (`BURNOUT` in `sim/world.ts`):
- Every fight has a hard limit: 240 s for a regular fight, 360 s for a boss fight (well past every boss's soft enrage).
- 30 s before the limit, the HUD warns "The fire is closing in".
- Past the limit, every hero loses 4% of max health in the first second, 8% in the next, and so on. Shields don't stop it, so the run ends within about 6 s.
- A fight never holds more than 150 live foes. Summons past that fizzle.

`tools/stallcheck.ts` runs QA's repro cases with a 3000 s cap (Lumen Kiln T6 skill 0.5 seeds 1 to 12; Emberwright Foundry T8 seeds 2, 4 and 5):
- Every run ends. The longest is 872 s, against more than 1500 s before.
- The add peak is 150, against 549 before.
- The three Foundry stalls end at 249 s.

`tools/hashcheck.ts` is identical to main, because no reference bot run reaches 210 s in one fight or 150 live foes.

**Why the Foundry opener stalled.** I traced seed 2 (`tools/stallcheck.ts` cases). The ungeared Emberwright stays 200 units from the hounds, and wears them down to 247 of 603 and lower. The Crawler's blooms land on the hero with the hounds next to it, and each burst heals the hounds back. The Crawler itself stays 350 to 500 units away at full health. That is the fight's own mechanic ("Drag the blue ring away from the hounds before it bursts") beating a bot that doesn't drag. It isn't a bug, and an ungeared hero at tier 8 isn't a real case. Burnout now ends it.


## Content QA: the newest content (C7, 21 Nov 2026)

`tools/contentcheck.ts` runs the newest content with good (skill 1) and weak (skill 0.5) bots. It flags any run that hasn't ended by 3 000 s of sim time as a soft-lock. These runs use the skills team's heroes-r2 `hero-t8-0` for every hero, seeds 1 to 12, on main 0a6b715.

| Content | Good bot wins | Weak bot wins | Longest run |
|---|---|---|---|
| Coldmarrow T10, Emberwright | 5/12 | 2/12 | 544 s |
| Coldmarrow T10, Duskblade | 10/12 | 5/12 | 497 s |
| Coldmarrow T10, Bulwark | 6/12 | 5/12 | 439 s |
| Coldmarrow T10, Lumen | 5/12 | 5/12 | 528 s |
| Crucible T8, Bulwark + Lumen + Duskblade + Emberwright | 9/12 | 4/12 | 512 s |
| Crucible T8, no healer | 0/12 | 0/12 | 332 s |

**Result:** 144 runs, none stuck. The most foes alive at once was 13, so the Burnout add cap of 150 was never close.

**Watch items:**
- Coldmarrow runs take up to 9 minutes, against the 3 to 6 minute delve target. Its boss fights are already a watch item in coldmarrow.md. The first lever is Nhevra's health.
- At tier 10 the Coldmarrow is about where its tier 9 table put it. Two class pairs are more than 15 points apart: Duskblade and Emberwright, and Duskblade and Lumen.

## L7 re-check with five classes (21 Nov 2026, main 7c75cc9)
matrix.sh, heroes-r2, 3 heroes x 40 seeds; the Slagbinder plays the Duskblade's heroes-r2 files. Bars: tier 1 Kiln within ±10 of the Emberwright, tiers 6 and 8 within ±15.

| | Foundry 6 | Foundry 8 | Kiln 6 | Kiln 8 | Kiln 1 good | Kiln 1 novice |
|---|---|---|---|---|---|---|
| Emberwright | 30.3 | 28.7 | 30.0 | 19.0 | 34 | 26 |
| Duskblade | 36.7 | 23.3 | 30.7 | 17.7 | 40 | 20 |
| Bulwark | 36.0 | 21.3 | 39.0 | 27.3 | 40 | 21 |
| Lumen | 36.0 | 32.7 | 38.7 | 30.3 | 40 | 39 |
| Slagbinder | 30.7 | 21.0 | 21.3 | 12.3 | 40 | 36 |

Every cell passes. The novice Lumen (+13) is the accepted exception, and the novice Slagbinder sits exactly at +10. Watch the Slagbinder at Kiln 6 and 8, the lowest cells. The full write-up is in the skills team's l7-lock.md.

**Main dadb0df** (after #190, the C5 round 2 deep cards, and other merges since 7c75cc9), same setup. Only the cells that moved:

| | Before | After |
|---|---|---|
| Bulwark, Foundry 6 / 8 | 36.0 / 21.3 | 35.7 / 19.3 |
| Bulwark, Kiln 6 / 8 | 39.0 / 27.3 | 37.7 / 28.0 |
| Bulwark, Kiln 1 novice | 21 | 16 |
| Lumen, Foundry 8 / Kiln 6 / Kiln 8 | 32.7 / 38.7 / 30.3 | 33.0 / 39.3 / 29.3 |
| Lumen, Foundry 6 | 36.0 | 36.0 |
| Slagbinder, Foundry 6 / Kiln 8 | 30.7 / 12.3 | 32.0 / 11.0 |
| Slagbinder, Kiln 1 novice | 36 | 35 |

Every cell still passes. The largest gaps are the Bulwark at Foundry 8 (-9.4) and the novice Bulwark at tier 1 (16 against 26, exactly the -10 bar). Seeds 1 to 40 were an unlucky sample for the novice Bulwark: over seeds 1 to 160 it wins 81/160 (20.3 per 40) against the Emberwright's 91/160 (22.8), a gap of 2.5. Tier 1 novice cells are now gated on 160 seeds.

## The novice reference after reactBot (23 Nov 2026)

The old novice reference, `laggedBot` at `LAG=0.3 SKILL=0.5`, delayed the bot's steering, which rocked melee heroes into contact (variety.md, the lagged-bot section). reactBot (#639) notices things late but steers on time. I looked for a reactBot setting that puts tier 1 in the old 40 to 65% band. Kiln, tier 1, ungeared, seeds 1 to 80, wins out of 80:

| REACT, SKILL | Emberwright | Duskblade | Bulwark | Lumen | Slagbinder |
|---|---|---|---|---|---|
| 0.3 s, 0.5 | 63 | 79 | 80 | 78 | 79 |
| 0.3 s, 0.3 | 54 | 80 | 80 | 77 | 79 |
| 0.5 s, 0.5 | 55 | 80 | 80 | 77 | 80 |
| 0.5 s, 0.3 | 50 | 80 | 77 | 80 | 80 |
| 0.7 s, 0.5 | 24 | 77 | 63 | 77 | 79 |
| 0.7 s, 0.3 | 39 | 78 | 65 | 79 | 79 |

No setting gets there. Four classes stay at 77 to 80 even with a 0.7 s reaction, and only the Emberwright falls. Skills traced the Emberwright's drop to the bot (its sideways step out of a cone is weighted 0.2 for ranged), and that's being fixed in the bot, not the class. The bot's skill setting barely weakens it, so it can't stand in for a new player's skill level. Tier 1 with the novice aid is easy for a bot that reacts late, and that is fine for a first tier.

- So the novice row has no band until real player data exists. `REACT=0.3 SKILL=0.5` stays the standard novice setting, used only to compare classes and changes.
- No aid is trimmed on these numbers (skills' reactBot aid pass, 23 Nov). The one exception is the Bulwark's wide Shield Block, which moved nothing (79 against 78 at t3).


## Spark share in winning builds (Checkpoint 4, re-measured 17 Dec 2026, batch 10 step 6)

Rule: no Spark in more than 40% of winning builds. Last measured 28 Nov (33-35% per play-changer), before Fusions, Spark and Relic Blueprints. Tool: `tools/sparkshare.ts` (the merge gate's own runs, `playRun` in tools/matrix.ts: average skill, Halls maps, rotating Omens, the six launch places at their unlock tiers, hero-file gear). It counts, per class and place, the share of winning runs whose hero holds each card at the end, and how often each card was offered and taken.

**How to read it.** The rule is read on choices between equals: the play-changers (one per delve), the Fusions and the Relics. Plain Sparks sit over 40% by construction (five cards, most taken by the end). The bot takes the first play-changer shown (BOT_CHANGE_WAIT 0) and Relics in a fixed order (BOT_RELICS), so a natural share mostly shows the bot, and 20 seeds give each play-changer only 6-7 runs (one extra win moves a share by ~6 points). Where a share was over 40%, each card was played alone on the same seeds to see if it was strength.

**Before (main dc48f32, seeds 1-20, no Blueprints).** Over 40%: Long Poker 43% (Glarewell 7), Ring of Ash 41% (Wrackline 13), Killing Rhythm 44% (Foundry 4), Whirling Dusk 41% (Hammerdeep 4), Shield Wake 47% (Wrackline 13), Haven 43% (Coldmarrow 10), each Fusion tracking its play-changer; Loose Lid 42-88% and Spare Wick up to 58% (Relics). With every Blueprint held (`BLUEPRINTS=all`, 5 play-changers each) nothing but two Relics was over 40% (Wet Clay 45% Ember Kiln, Loose Lid 44% Lumen).

**Each card alone (same seeds).**

| Cell | Play-changers alone, wins (boss median s) |
|---|---|
| Emberwright Glarewell 7, seeds 1-40 | Conflagration 21 (45), Long Poker 28 (25), Ring of Ash 27 (16) |
| Emberwright Wrackline 13, seeds 1-40 | Conflagration 28 (42), Long Poker 31 (16), Ring of Ash 31 (9) |
| Emberwright Kiln 1 / Foundry 4 / Hammerdeep 4, seeds 1-20 | Conflagration 14 / 17 / 17 (63 / 127 / 104 s), Long Poker 20 / 19 / 16, Ring of Ash 20 / 19 / 20 |
| Bulwark Wrackline 13, seeds 1-40 | Warpath 31 (44), Thornwall 22 (47), Shield Wake 36 (16) |
| Duskblade Foundry 4 / Hammerdeep 4, seeds 1-40 | Crimson Tide 33 / 33, Whirling Dusk 34 / 37, Killing Rhythm 37 / 37 |
| Lumen Coldmarrow 10, seeds 1-40 | High Noon 26, Choir of Dawn 22, Haven 22 (Haven's 43% was noise: it is the weakest alone) |
| Starter Relics, 5 classes x Kiln 1 / Glarewell 7 / Wrackline 13, seeds 1-20 | all four win within 0-3 of each other in every cell; Loose Lid only shortens the boss (by design) |

So two play-changers were weak, and the others filled their share: **Conflagration** everywhere (its target took only 50% more of the orb, so bosses ran long: Foundry 127 s) and **Thornwall** at the Wrackline. The rest were seed noise.

**Fix.** `CAPSTONES_2.conflagSelf` 0.5 -> 2 (the target takes twice the orb's damage again; card tip says so) and `CAPSTONES_2.thornReflect` 0.5 -> 0.75 (card says three quarters). Alone after: Conflagration Kiln 18/20 (boss 51 s), Foundry 16/20 (87 s), Hammerdeep 18/20 (89 s), Glarewell 14/20 seeds 1-20 (17 s); Thornwall Wrackline 30/40 (45 s), elsewhere unchanged (Kiln 17, Foundry 19, Glarewell 18, Coldmarrow 18, Hammerdeep 17 of 20). Tried and not kept: conflagSelf 1 (Kiln 17/20 but Foundry boss 119 s), 1.5 (Foundry 98 s); thornReflect 1 (29/40, no better than 0.75).

**After, seeds 1-60, the flagged cells.** Emberwright Glarewell (44/60 wins): Conflagration 30%, Long Poker 36%, Ring of Ash 34%; Wrackline (46/60): 30 / 35 / 35%. Bulwark Glarewell (55/60): Shield Wake 36%, Thornwall 33%, Warpath 31%; Wrackline (47/60): 40 / 23 / 36%. Fusions follow their play-changer. Nothing over 40%. Gate `CHECK=1` passes all six places, all classes.

**Relics.** Loose Lid stays at 65-88% because the bot takes it first whenever it is offered (2 of the 4 starters each delve); alone, every starter Relic wins alike. Kept: a bot-order reading, not a strength one. Fire Brick, last in the bot's order, is never taken by bots (equal wins alone).

**Dead Sparks (offered in 5+ runs, taken in under 5%).** All are survival cards the bot's BOT_PRIORITY ranks last: Mend in Embers (Emberwright), Thick Hide (Duskblade), Planted Heels and Ward (Bulwark), Hot Blood and Crusted Hide (Slagbinder), sometimes Kindled Ground, Long Reach, Hasted Hymn; with every Blueprint held also Cinder Skin, Counterstep, Riveted Plates, Lampglow Care, Steady Halo, Slag Scales, Wide Spatter, Deep Coat. Kept: 0% is the bot's fixed list, not what players pick. The play event log's draft rows answer it once the closed test runs.

**Watch.** Thornwall still trails at the Wrackline on seeds 41-60 (natural 23%, Shield Wake at the line, 40%). With every Blueprint held, the Emberwright at Kiln 1 won 11/20 against 19/20 without (no gear at tier 1, and Blueprint cards thin its damage picks); not checked further, since no new player holds every Blueprint at tier 1.

## Bosses 60-90 s at every solo tier (roadmap batch 13 step 2, 17 Dec 2026)

The merge gate plays one tier per place, and ENTRY_BOSS sizes bosses only near each door. At the other tiers a solo door offers (Kiln 4-15, Foundry 5-15, Glarewell 6 and 8-15, Coldmarrow 7-9 and 11-15, Wrackline 8-12 and 14-15) the bosses died in 5-55 s: 7 of 113 boss cells inside 60-90 s on the odd tiers.

**Tool:** `SWEEP=1 [TIERS=4-15] [PLACES=..] [SEEDS=1-3] npx tsx tools/matrix.ts` plays the five solo places at every tier their door offers, five classes, average skill, the nearest matrix hero file at or under the tier (hero-t4/t6/t10/t13), and prints a place x tier x class table of boss medians and wins. About 1.5 minutes per place for 12 tiers on 3 seeds (one core).

**Fix:** `TIER_BOSS` in sim/world.ts, a per-place health curve by tier with a per-class share for a solo hero (`cls`), read wherever a solo place's tier has no ENTRY_BOSS row (`tierBoss()`, through `World.entryBoss`, so the Quick Delve's boss sizing counts it). Her hits scale by 0.9 / hp (the Kiln Mother by 0.9 / sqrt(hp): her fight grows like hp^0.5-0.6, the rest like hp^1.2-1.5). Fitted in three rounds of the sweep in log-log per tier, smoothed across neighbouring tiers.

**Result (seeds 1-3):** boss cells off the ENTRY_BOSS tiers inside 60-90 s: 158 of 227 (was 7 of 113 on the odd tiers); wins on the odd tiers 296 -> 289 of 360 (Kiln 86 -> 80: Emberwright and Lumen lose a few more long fights). The misses left are mostly one class at one tier (3 seeds) and hero-file steps (the Foundry's Emberwright is slow on hero-t4/t6 and fast on hero-t10/t13, one share can't fit both). Losses at t9, t12 and t15 (0-1 of 3 for melee) are the hero files three tiers under-geared, there before this change. The gate's own tiers are unchanged.

Boss median s (wins of 3), before -> after (before measured on odd tiers only; ENTRY_BOSS tiers left out):

| Place | Tier | emberwright | duskblade | bulwark | lumen | slagbinder |
|---|---|---|---|---|---|---|
| foundry | 5 | 48 (3/3) → 104 (3/3) | 46 (3/3) → 82 (3/3) | 39 (2/3) → 71 (2/3) | 39 (3/3) → 73 (3/3) | 52 (3/3) → 62 (3/3) |
| foundry | 6 | 131 (3/3) | 74 (3/3) | 70 (2/3) | 45 (3/3) | 53 (3/3) |
| foundry | 7 | 36 (3/3) → 80 (3/3) | 36 (1/3) → 65 (1/3) | 38 (2/3) → 71 (2/3) | 33 (3/3) → 91 (3/3) | 55 (3/3) → 76 (3/3) |
| foundry | 8 | 76 (3/3) | 63 (1/3) | 75 (2/3) | 60 (3/3) | 79 (3/3) |
| foundry | 9 | 52 (3/3) → 105 (3/3) | - (0/3) → - (0/3) | - (0/3) → - (0/3) | 31 (3/3) → 64 (3/3) | 74 (3/3) → 81 (3/3) |
| foundry | 10 | 41 (3/3) | 68 (3/3) | 75 (3/3) | 82 (3/3) | 48 (3/3) |
| foundry | 11 | 15 (3/3) → 43 (3/3) | 33 (1/3) → 69 (1/3) | 28 (2/3) → 73 (2/3) | 19 (3/3) → 97 (3/3) | 42 (3/3) → 68 (3/3) |
| foundry | 12 | 89 (3/3) | - (0/3) | 97 (3/3) | 71 (3/3) | 69 (3/3) |
| foundry | 13 | 16 (3/3) → 63 (3/3) | 25 (3/3) → 64 (3/3) | 25 (2/3) → 62 (2/3) | 15 (3/3) → 66 (3/3) | 41 (3/3) → 71 (3/3) |
| foundry | 14 | 54 (3/3) | 75 (1/3) | 58 (1/3) | 107 (3/3) | 59 (3/3) |
| foundry | 15 | 11 (3/3) → 53 (3/3) | 36 (2/3) → 76 (2/3) | 25 (1/3) → 72 (1/3) | 25 (3/3) → 86 (3/3) | 54 (2/3) → 97 (2/3) |
| glarewell | 6 | 69 (2/3) | 82 (1/3) | 73 (3/3) | 73 (3/3) | 65 (3/3) |
| glarewell | 8 | 88 (2/3) | 74 (1/3) | 78 (3/3) | 59 (3/3) | 54 (3/3) |
| glarewell | 9 | 37 (2/3) → 88 (2/3) | - (0/3) → - (0/3) | 32 (1/3) → 66 (2/3) | 28 (2/3) → 49 (2/3) | 44 (3/3) → 69 (3/3) |
| glarewell | 10 | 79 (3/3) | 66 (2/3) | 61 (3/3) | 83 (3/3) | 54 (3/3) |
| glarewell | 11 | 18 (3/3) → 78 (3/3) | 49 (2/3) → 74 (2/3) | 47 (3/3) → 77 (3/3) | 22 (3/3) → 68 (3/3) | 44 (3/3) → 58 (3/3) |
| glarewell | 12 | 73 (3/3) | - (0/3) | 66 (3/3) | 82 (3/3) | 83 (3/3) |
| glarewell | 13 | 12 (3/3) → 68 (3/3) | 26 (3/3) → 72 (3/3) | 37 (3/3) → 71 (3/3) | 17 (3/3) → 79 (3/3) | 22 (3/3) → 43 (3/3) |
| glarewell | 14 | 40 (3/3) | 76 (3/3) | 73 (3/3) | 66 (3/3) | 76 (3/3) |
| glarewell | 15 | 24 (3/3) → 89 (2/3) | 35 (3/3) → 67 (3/3) | 38 (3/3) → 61 (3/3) | 33 (3/3) → 77 (3/3) | 52 (3/3) → 111 (3/3) |
| coldmarrow | 7 | 26 (3/3) → 62 (2/3) | 41 (1/3) → 62 (2/3) | 43 (3/3) → 68 (3/3) | 35 (2/3) → 50 (2/3) | 52 (3/3) → 85 (3/3) |
| coldmarrow | 8 | 60 (3/3) | 82 (3/3) | 71 (2/3) | 52 (2/3) | 50 (2/3) |
| coldmarrow | 9 | 56 (2/3) → 73 (1/3) | - (0/3) → 235 (1/3) | 20 (1/3) → 35 (1/3) | - (0/3) → - (0/3) | 51 (2/3) → 71 (2/3) |
| coldmarrow | 11 | 34 (3/3) → 70 (3/3) | 27 (3/3) → 54 (3/3) | 25 (3/3) → 72 (3/3) | 29 (2/3) → 86 (2/3) | 26 (3/3) → 55 (3/3) |
| coldmarrow | 12 | 65 (3/3) | 79 (2/3) | 79 (2/3) | 76 (3/3) | 61 (1/3) |
| coldmarrow | 13 | 13 (3/3) → 61 (3/3) | 16 (2/3) → 43 (2/3) | 35 (2/3) → 97 (2/3) | 21 (2/3) → 72 (2/3) | 26 (3/3) → 67 (3/3) |
| coldmarrow | 14 | 64 (3/3) | 63 (3/3) | 74 (2/3) | 34 (3/3) | 72 (2/3) |
| coldmarrow | 15 | 25 (3/3) → 75 (3/3) | - (0/3) → - (0/3) | - (0/3) → - (0/3) | 16 (3/3) → 64 (3/3) | 34 (2/3) → 81 (2/3) |
| wrackline | 8 | 82 (3/3) | 72 (2/3) | 73 (2/3) | 128 (2/3) | 61 (3/3) |
| wrackline | 9 | 36 (2/3) → 77 (2/3) | 78 (3/3) → 96 (3/3) | 48 (2/3) → 74 (2/3) | 77 (1/3) → 73 (1/3) | 64 (3/3) → 86 (3/3) |
| wrackline | 10 | 92 (3/3) | 61 (3/3) | 53 (3/3) | 76 (3/3) | 45 (3/3) |
| wrackline | 11 | 28 (3/3) → 71 (3/3) | 34 (2/3) → 59 (2/3) | 70 (3/3) → 95 (3/3) | 63 (2/3) → 104 (2/3) | 43 (3/3) → 69 (3/3) |
| wrackline | 12 | 92 (2/3) | 70 (1/3) | 60 (2/3) | 82 (2/3) | 93 (3/3) |
| wrackline | 14 | 64 (3/3) | 74 (3/3) | 40 (1/3) | 61 (1/3) | 79 (2/3) |
| wrackline | 15 | 10 (3/3) → 36 (2/3) | 47 (2/3) → 85 (2/3) | 43 (2/3) → 95 (2/3) | 69 (2/3) → 104 (2/3) | 54 (2/3) → 83 (2/3) |
| kiln | 4 | 68 (3/3) | 67 (3/3) | 68 (3/3) | 51 (3/3) | 73 (3/3) |
| kiln | 5 | 29 (3/3) → 70 (3/3) | 45 (3/3) → 76 (3/3) | 36 (3/3) → 72 (3/3) | 34 (3/3) → 72 (3/3) | 37 (3/3) → 63 (3/3) |
| kiln | 6 | 57 (3/3) | 64 (3/3) | 67 (3/3) | 70 (2/3) | 54 (3/3) |
| kiln | 7 | 35 (3/3) → 48 (1/3) | 37 (3/3) → 72 (3/3) | 35 (3/3) → 71 (3/3) | 36 (3/3) → 80 (2/3) | 38 (3/3) → 71 (3/3) |
| kiln | 8 | 52 (2/3) | 82 (2/3) | 45 (1/3) | 87 (2/3) | 70 (3/3) |
| kiln | 9 | 38 (3/3) → 75 (2/3) | 51 (3/3) → 76 (3/3) | 42 (1/3) → 79 (1/3) | 36 (3/3) → 68 (2/3) | 53 (3/3) → 91 (3/3) |
| kiln | 10 | 88 (3/3) | 53 (3/3) | 59 (3/3) | 48 (3/3) | 62 (3/3) |
| kiln | 11 | 34 (3/3) → 67 (3/3) | 40 (2/3) → 68 (2/3) | 38 (3/3) → 72 (3/3) | 33 (3/3) → 56 (3/3) | 46 (3/3) → 81 (3/3) |
| kiln | 12 | 44 (2/3) | 59 (1/3) | 94 (3/3) | 85 (3/3) | 72 (3/3) |
| kiln | 13 | 34 (3/3) → 127 (3/3) | 40 (3/3) → 63 (3/3) | 39 (3/3) → 75 (3/3) | 35 (3/3) → 54 (3/3) | 39 (3/3) → 56 (3/3) |
| kiln | 14 | 135 (3/3) | 83 (3/3) | 75 (2/3) | 61 (3/3) | 57 (3/3) |
| kiln | 15 | 5 (3/3) → 41 (3/3) | 42 (3/3) → 68 (3/3) | 53 (2/3) → 81 (1/3) | 35 (3/3) → 77 (3/3) | 43 (3/3) → 61 (3/3) |

**Left for step 2b:** per-class shares by hero band (Foundry Emberwright, Kiln Emberwright at t13-14), and the cells still outside 60-90 s re-checked on seeds 1-6 before tuning (3 seeds can't tell a 55 s cell from a 65 s one).

## Bosses 60-90 s at every solo tier, per gear band (roadmap batch 13 step 2b, 17 Dec 2026)

Step 2's misses re-checked on seeds 1-6 (tools/matrix.ts SWEEP=1, main 8a537c2): 164 of 235 boss cells off the ENTRY_BOSS tiers inside 60-90 s, wins 1155 of 1410. Six seeds took out much of the 3-seed noise (the Foundry Emberwright read 104-131 s at t5-6 on 3 seeds, 89-93 s on 6), but a class's fights still stepped with its hero file: the Coldmarrow Lumen 17-49 s on hero-t6 and 34-67 s on hero-t13, its Bulwark 89-124 s on hero-t13, the Kiln Slagbinder 54-62 s on every file but hero-t6.

**Fix:** `TIER_BOSS[place].band`, a class's own share per gear band on top of `cls`, keyed by the band's first tier (4 = hero-t4 gear, 6 = hero-t6, 10 = hero-t10, 13 = hero-t13), read by `tierBoss()`. One round per band from the 6-seed geometric mean (target 72 s, fight ~ hp^1.3, the Kiln Mother ~ hp^0.55), then backed off where wins fell. The Kiln's Emberwright keeps its one share: at x1.3-1.45 its t6-t11 wins fell from 6 to 3 of 6, so a longer Kiln Mother there loses (its short fights are the runs it wins).

**Result (seeds 1-6):** 188 of 235 inside 60-90 s (was 164), 33 under, 14 over; wins 1144 of 1410 (was 1155: Kiln 319 -> 315, Coldmarrow 185 -> 179, the rest flat). The misses left are single tiers inside a band (Coldmarrow Lumen t14 50 s and t15 103 s on the same share), melee at the under-geared tiers (t9/t12/t15, 1-3 of 6 wins, there before), and the Kiln Emberwright at t7/t8/t12 (46-54 s, 3 of 6 wins).

Changed cells, boss median s (wins of 6), main -> after:

| Place | Tier | emberwright | duskblade | bulwark | lumen | slagbinder |
|---|---|---|---|---|---|---|
| kiln | 4 | 75 (6/6) | 66 (6/6) | 69 (6/6) | 52 (6/6) → 68 (6/6) | 54 (6/6) → 71 (6/6) |
| kiln | 5 | 70 (5/6) | 76 (6/6) | 73 (6/6) | 74 (6/6) → 88 (5/6) | 62 (6/6) → 80 (6/6) |
| kiln | 10 | 71 (6/6) | 55 (6/6) | 58 (6/6) | 50 (6/6) → 51 (5/6) | 55 (6/6) → 57 (6/6) |
| kiln | 11 | 62 (6/6) | 71 (5/6) | 73 (6/6) | 57 (6/6) → 68 (6/6) | 58 (6/6) → 73 (6/6) |
| kiln | 12 | 46 (3/6) | 83 (3/6) | 80 (6/6) | 78 (4/6) → 89 (3/6) | 71 (6/6) → 92 (6/6) |
| kiln | 13 | 86 (6/6) | 67 (6/6) | 74 (6/6) | 64 (6/6) | 55 (6/6) → 82 (6/6) |
| kiln | 14 | 70 (6/6) | 70 (5/6) | 71 (5/6) | 60 (6/6) | 59 (6/6) → 75 (6/6) |
| kiln | 15 | 79 (6/6) | 76 (5/6) | 80 (4/6) | 74 (6/6) | 55 (6/6) → 68 (5/6) |
| foundry | 5 | 93 (6/6) → 67 (6/6) | 74 (6/6) | 97 (5/6) → 72 (5/6) | 72 (6/6) | 59 (6/6) → 71 (6/6) |
| foundry | 6 | 89 (6/6) | 74 (5/6) | 75 (5/6) → 100 (5/6) | 67 (6/6) | 56 (6/6) |
| foundry | 7 | 80 (5/6) | 65 (3/6) | 38 (3/6) → 53 (3/6) | 75 (6/6) | 70 (6/6) |
| foundry | 8 | 68 (6/6) | 66 (3/6) | 57 (4/6) → 76 (4/6) | 60 (5/6) | 68 (6/6) |
| foundry | 9 | 87 (6/6) | 85 (1/6) | 44 (1/6) → 58 (1/6) | 76 (6/6) | 77 (6/6) |
| foundry | 10 | 51 (6/6) → 59 (6/6) | 68 (6/6) | 75 (6/6) → 65 (6/6) | 86 (6/6) → 83 (6/6) | 59 (5/6) |
| foundry | 11 | 49 (6/6) → 63 (6/6) | 69 (3/6) | 84 (5/6) → 74 (5/6) | 97 (5/6) → 75 (5/6) | 68 (5/6) |
| foundry | 12 | 89 (5/6) → 113 (5/6) | 113 (1/6) | 97 (5/6) → 88 (5/6) | 68 (6/6) → 60 (6/6) | 72 (6/6) |
| foundry | 13 | 49 (6/6) → 56 (6/6) | 59 (6/6) | 62 (4/6) → 81 (4/6) | 66 (5/6) | 67 (6/6) |
| foundry | 14 | 60 (6/6) → 76 (6/6) | 72 (2/6) | 58 (3/6) → 51 (3/6) | 85 (6/6) | 58 (6/6) |
| foundry | 15 | 56 (6/6) → 53 (6/6) | 69 (5/6) | 72 (3/6) → 78 (3/6) | 90 (6/6) | 90 (4/6) |
| glarewell | 10 | 68 (5/6) | 65 (5/6) | 57 (6/6) | 70 (6/6) | 54 (6/6) → 64 (6/6) |
| glarewell | 11 | 78 (5/6) | 70 (4/6) | 64 (6/6) | 62 (6/6) | 57 (6/6) → 72 (6/6) |
| glarewell | 12 | 68 (4/6) | 75 (3/6) | 74 (6/6) | 76 (6/6) | 76 (6/6) → 90 (6/6) |
| glarewell | 13 | 73 (6/6) → 75 (6/6) | 66 (6/6) | 74 (6/6) | 66 (6/6) | 50 (6/6) |
| glarewell | 14 | 40 (6/6) → 47 (6/6) | 71 (5/6) | 68 (6/6) | 78 (5/6) | 74 (6/6) |
| glarewell | 15 | 87 (4/6) → 91 (3/6) | 70 (6/6) | 70 (6/6) | 77 (5/6) | 80 (6/6) |
| coldmarrow | 7 | 72 (5/6) | 63 (5/6) | 71 (6/6) → 89 (5/6) | 49 (4/6) → 76 (3/6) | 63 (5/6) |
| coldmarrow | 8 | 62 (6/6) | 86 (6/6) | 67 (5/6) → 93 (5/6) | 46 (3/6) → 73 (2/6) | 61 (3/6) |
| coldmarrow | 9 | 73 (1/6) | 58 (3/6) | 35 (3/6) → 38 (3/6) | 17 (1/6) → 81 (1/6) | 81 (3/6) |
| coldmarrow | 11 | 70 (5/6) | 56 (6/6) | 72 (6/6) | 42 (4/6) → 74 (4/6) | 57 (6/6) → 63 (6/6) |
| coldmarrow | 12 | 99 (5/6) | 83 (5/6) | 81 (5/6) | 62 (4/6) → 64 (3/6) | 67 (4/6) → 75 (4/6) |
| coldmarrow | 13 | 59 (6/6) → 67 (6/6) | 44 (5/6) → 56 (5/6) | 109 (5/6) → 79 (5/6) | 67 (5/6) → 66 (5/6) | 59 (6/6) → 65 (6/6) |
| coldmarrow | 14 | 52 (6/6) → 41 (5/6) | 82 (6/6) → 79 (6/6) | 89 (5/6) → 60 (5/6) | 34 (5/6) → 50 (5/6) | 66 (5/6) → 79 (4/6) |
| coldmarrow | 15 | 72 (6/6) → 89 (6/6) | 62 (3/6) → 63 (3/6) | 124 (3/6) → 89 (3/6) | 64 (5/6) → 103 (5/6) | 63 (5/6) → 70 (5/6) |
| wrackline | 8 | 94 (6/6) → 66 (6/6) | 73 (5/6) → 64 (5/6) | 89 (5/6) | 109 (4/6) → 81 (4/6) | 65 (6/6) |
| wrackline | 9 | 87 (4/6) → 68 (4/6) | 96 (5/6) → 82 (5/6) | 78 (4/6) | 85 (2/6) → 77 (2/6) | 85 (5/6) |
| wrackline | 10 | 64 (6/6) | 53 (6/6) → 65 (6/6) | 62 (6/6) | 75 (4/6) | 48 (4/6) → 54 (4/6) |
| wrackline | 11 | 71 (5/6) | 66 (5/6) → 79 (5/6) | 93 (6/6) | 58 (3/6) | 73 (6/6) → 79 (6/6) |
| wrackline | 12 | 92 (4/6) | 70 (1/6) → 72 (1/6) | 60 (4/6) | 82 (2/6) | 74 (4/6) → 87 (4/6) |
| wrackline | 14 | 66 (6/6) → 80 (6/6) | 71 (5/6) | 56 (2/6) | 61 (1/6) | 53 (4/6) |
| wrackline | 15 | 42 (4/6) → 70 (4/6) | 85 (4/6) | 95 (2/6) | 84 (3/6) | 92 (3/6) |

## Each lead's Fill party in the group places (roadmap batch 13 step 3, 18 Dec 2026)

`tools/matrix.ts SWEEP=1 PLACES=hammerdeep` (or `ashvents`, `pressworks`) now sweeps a group place too: each class leads
the party the game gives it, as the gate plays that place (the Hammerdeep with `fillClasses` heroes in their own files,
the Ashvents and the Pressworks with Fill with bots). A door that opens by level never plays a hero file under its gate
row's (the Ashvents at t7-9 plays hero-t10, not hero-t6, whose heroes are level 4-5 against its level 9 door).

`fillClasses` gives four of the five leads the same party (Bulwark, Lumen, Duskblade, Emberwright), so their cells are one
party on different seeds and are read pooled (12-24 runs). Only the Slagbinder's party differs: Bulwark, Lumen, Duskblade,
no Emberwright, which carries these fights (batch 12 step 3a). Its boss ran long at every tier but the Pressworks t14.

Boss median on wins, s (wins). Before = main 69c1976; seeds 1-6 for the Hammerdeep, 1-3 per lead elsewhere.

| Place | Tier | Emberwright party, before | after | Slagbinder party, before | after |
|---|---|---|---|---|---|
| Hammerdeep | 5 | 75 (20/24) | 75 (20/24) | **106** (3/6) | 86 (6/6) |
| Hammerdeep | 6 | 64 (18/24) | 69 (19/24) | **95** (2/6; the long fights lost) | 79 (6/6) |
| Ashvents | 7 | 67 (9/12) | 65 (8/12) | **128** (2/3) | 70 (3/3) |
| Ashvents | 9 | 64 (12/12) | 64 (11/12) | **106** (3/3) | 66 (3/3) |
| Ashvents | 11 | 58 (**6/12**) | 69 (11/12) | 84 (**1/3**) | 83 (3/3) |
| Ashvents | 13 | 53 (**5/12**) | 68 (11/12) | - (**0/3**) | 80 (3/3) |
| Pressworks | 10 | 91 (9/12) | unchanged | **115** (3/3) | 78 (3/3) |
| Pressworks | 12 | 88 (7/12) | unchanged | **117** (2/3) | 81 (3/3) |
| Pressworks | 14 | 67 (9/12) | unchanged | 66 (2/3) | unchanged |
| Pressworks | 15 | 67 (10/12) | unchanged | 99 (3/3; 46/99/151) | unchanged |

Changes (sim/world.ts `ENTRY_BOSS`): the Hammerdeep t5-6 and the Ashvents/Pressworks rows carry the `party` Emberwright
share (#1358's lever); in the Ashvents and the Pressworks t10-13 `hp` is the old row divided by that share, so a party
with an Emberwright meets exactly the old health (unit test) and the gate's Ashvents t9 and Pressworks t10 cells don't
move. The Hammerdeep t6 Emberwright party is a little longer (hp 1.75 -> 1.92, 64 -> 69 s). Cousin Fork from t10 hits
softer (1.03-1.15 -> 0.92): the bot party lost half its Ashvents fights there, every loss in his fight with him at 5-20%.
Measured t7/9/11/13 and t10/12/14/15; Ashvents t8, t10, t12, t14-16 and Pressworks t11/t13 sit between measured rows.
Gate `CHECK=1` passes on all 12 places. Not done here (step 3b): the raid rows between measured tiers (Crucible 9, the
tier 11 rows), and the Pressworks Emberwright party at t10-12 (7-9/12 wins, 88-91 s; 3 seeds per lead swing it 70-112 s).
Probe and runs: /mnt/project-files/horders/classes/batch13-step3/ (gp.ts: copy to tools/pt/, pooled per party, EB= JSON row override).

### Step 3b: the raid tiers between rows, and the Pressworks t10-12 (18 Dec 2026)

Same probe (`gp.ts`, Fill with bots, hero-t13 for the raids, hero-t10 for the Pressworks), pooled per party, seeds 1-6
per lead (raids) and 1-12 per lead (the Pressworks; 3-6 seeds there swung 15 wins in 48 by luck).

**Raid tiers between measured rows: no change.** Boss median on wins, s (wins):

| Raid | Tier | Emberwright party | Slagbinder party |
|---|---|---|---|
| Crucible | 9 | 70 (20/24) | 86 (5/6) |
| Crucible | 11 | 63 (21/24) | 81 (5/6) |
| Strongroom | 9 | 64 (24/24) | 93 (4/6) |
| Strongroom | 11 | 65 (23/24) | 85 (5/6) |
| Smeltery | 11 | 66 (15/24) | 69 (2/6) |
| Flue | 11 | 73 (22/24) | 93 (5/6) |

The two 93 s Slagbinder cells are 6 runs each; a `party` Emberwright share of 1.1 moved them to 89-90 s (re-seeded draws,
inside the noise), so the rows stay. The Smeltery's Slagbinder party at 2/6 is the hero-t13 Slagbinder file's level
(13-14; the bots take the lead's level), as batch 5 step 3 found.

**Pressworks t10-12: Cousin Stamp's hits softer.** The parties with an Emberwright lost about half their runs, every loss
in his fight (him at 0-44%). His hits were 0.85 / 1 / 1 at t10/11/12; on hero-t10 gear that is too much (t13 plays
hero-t13 and wins 12/16). Hits 0.72 / 0.75 / 0.68, and t12 10% less health (0.8 -> 0.72 for every party):

| Tier | Emberwright party, before | after | Slagbinder party, after |
|---|---|---|---|
| 10 | 91 (14/24) | 81 (34/48) | 74 (11/12) |
| 11 | 76 (12/24) | 67 (36/48) | 59 (12/12) |
| 12 | 67 (17/48) | 77 (40/48) | 70 (12/12) |

At t12 hit 0.85 alone gave 19/48 and 0.7 alone 29/48 at 81-93 s, so the health came off too. Gate `CHECK=1` (Pressworks t10,
lumen lead) passes: 4/6, boss 74 s. The Slagbinder party at t11 sits at the 60 s edge (59 s, 12 runs). Probe and runs:
/mnt/project-files/horders/classes/batch13-step3b/.


## Solo bosses after two fights before the boss (roadmap batch 13 fix step 4a, solo half, 22 Dec 2026)

**What moved them.** Foundry Emberwright, seeds 1-6, tiers 7 / 9 / 12 / 14, by commit: #1433 (dbe4efb) 88 / 66 / 73 / 62 s;
the commit before batch F step F1 (4df9c7d) 103 / 76 / 70 / 71 s; F1 (#1505, a99daca) 128 / 143 / 164 / 141 s; main e8a42c2
the same as F1. F1 made the Foundry two fights before the boss with one Spark at the entrance, so a hero meets the Dowager
Bellows at level 4, not 5, and re-fitted only tiers 2-6. The Kiln run (#1504) did the same and re-fitted only tiers 1-3:
Kiln Emberwright wins at t5 / 8 / 10 / 12 went 33 -> 10 of 48 at that commit, and at tiers 4-15 from 117 of 144 (19 Dec) to 45.

**The fix.** 75 cells of `SOLO_TIER_SHARE` (sim/world.ts). A second entrance Spark at the Foundry was tried at t7-15 and
not taken: 24 of 45 cells inside, tiers 13-14 too short. Fitted on seeds 1-12, only where both halves agree or the 12-seed
median is past 55 / 97 s. The first fit was then played on fresh seeds 13-24 with tiers 7-9 still in it: 40 of 55 cells
inside against 19 without it, wins 539 against 466 of 660.

**Tiers 7-9 play fair heroes now.** The sweep played hero-t6 there, up to three tiers behind on gear; it now plays the
hero-t7/8/9 files in the solo places too (#1559 made them for the Hammerdeep). On them the unchanged bosses were mostly too
short, not too long: 40 of 75 cells inside on 12 seeds, the Emberwright at 17-49 s outside the Kiln. Re-fitted on seeds 1-12
(35 cells; the Kiln needed none), then played on seeds 1-24: 73 of 75 inside, wins 1721 of 1800. The two left are Foundry
Lumen t9 (56 s) and Wrackline Slagbinder t9 (54 s). (Glarewell Emberwright t7 and Lumen t8 were then
eased a little, 1.45 -> 1.35 and 1.48 -> 1.4.) The Emberwright's shares there go up to 2.5, so the test's limit went
from 2 to 2.6; hits soften by the square root as before. The gate's Glarewell t7 row plays hero-t7 too, and its five
baseline cells were refreshed (Bulwark boss 57 -> 69 s, the reason the old baseline failed).

**Result**, tiers 1-6 and 10-15, 250 cells, average skill. "Before" was played on e8a42c2, "after" on 9036a193 plus this
change (Coldmarrow Emberwright t6 went to 0.94 after it); other merges in between also moved some cells this change does not touch.

| | before | after |
|---|---|---|
| Inside 60-90 s, seeds 1-6 | 188 | 220 |
| Inside 60-90 s, seeds 7-12 | 179 | 202 |
| Inside 60-90 s, 12-seed median | 196 | 228 |
| Outside 50-100 s, seeds 1-6 | 22 | 1 |
| Wins, 12 seeds | 2698 / 3000 | 2751 / 3000 |
| Kiln Emberwright wins, tiers 4-6 and 10-15 | 40 / 108 | 88 / 108 |

The 22 left on the 12-seed median run 51-59 s or 91-97 s. They were left alone because the two halves disagree or the miss
is a few seconds, inside what the seeds swing. The one cell past 50-100 s on seeds 1-6 is Coldmarrow Emberwright t6 (106 s;
72 s on seeds 7-12, 75 s on all twelve).

**The nightly plays seeds 1-6, not 1-2.** Cells outside 50-100 s in those 250 after the re-fit, by seeds played: 2 seeds 39,
3 seeds 24, 4 seeds 13, 6 seeds 1. Seeds 1-2 run long for the Lumen in every place, so two or three seeds stay red on fights
that are fine. A merge that only moves the
random rolls can still push a cell over: #1561 (loot bag pickup) did it to Glarewell Emberwright t8 and t13 (107 / 114 s on
seeds 1-6, 82 / 79 s on 24), so both were eased (2.51 -> 2.3, 1.31 -> 1.1: 69 / 65 s on 24, wins 43 -> 46 of 48). With
everything in, the nightly's own report over the five solo places (325 cells, seeds 1-6) passes: **0
outside 50-100 s**, 46 listed outside 60-90 s (one 6-seed median swings that much, see above) and 9 classes
under the 60% win floor at one tier (3 of 6 or 2 of 6 wins). **Open:** those low-win cells, on more seeds.

## Bosses 60-90 s at every solo tier, tier by tier (roadmap batch 15 step 7, 19 Dec 2026)

**Why.** The polish scorecard (P6) failed on the batch 13 tier sweep: 47 of 235 solo boss cells outside 60-90 s. Since
then the doors moved down (Foundry opens at t2, Glarewell t3, Coldmarrow t4, Wrackline t5), so `SWEEP=1` now plays 325
cells, and batch 15 steps 9a-9c changed the fights. Re-swept on main 18d9d03 (seeds 1-6): **233 of 325 inside, 92 out.**

**Noise first.** The same sweep on seeds 7-12 showed how far one 6-seed median swings: Foundry Lumen t7 57 s on seeds 1-6,
96 s on 7-12; Coldmarrow Lumen t9 207 / 117 s; Wrackline Bulwark t9 37 / 85 s. A boss cell is often bimodal (a hero who
loses half the fight's health early kites and runs long). So a cell was tuned only where BOTH halves agree: the geometric
mean of the two medians outside 62-88 s, or both halves out on the same side.

**The lever.** `SOLO_TIER_SHARE` in sim/world.ts: a solo class's share of her health at one tier, on top of the ENTRY_BOSS
or TIER_BOSS row (or alone on a tier with no row, the Kiln's 2-3); not for a party, not on a Key run. A share over 1 (a
longer fight) also softens her hits by its square root (`soloTierHit`), so the extra time costs about the same health; a
share under 1 keeps her hits. Fit: fight ~ hp^1.3 (the Kiln Mother ~ hp^0.55), target 74 s, round 1 on all 92 cells it
picked, round 2 (damped x0.7 in log) on the 18 the next sweep still flagged. Every share is 0.5-2 (test).

**Result** (12 seeds = seeds 1-6 and 7-12 as two halves):

| | main 18d9d03 | after |
|---|---|---|
| Cells inside 60-90 s, seeds 1-6 | 233 / 325 | 284 / 325 |
| Cells inside 60-90 s, seeds 7-12 | 225 / 325 | 284 / 325 |
| Out on both halves | 41 | 6 (each one under on one half, over on the other) |
| 12-seed estimate (geometric mean of the halves) inside | 237 / 325 | 323 / 325 |
| Wins, all cells, 12 seeds | 3353 / 3900 | 3379 / 3900 |

The two 12-seed estimates left over are Foundry Slagbinder t3 (72 / 106 s, gearless, 5 and 3 of 6 wins; a share of 0.58
read 63 / 158 s, pure seed swing, so 0.64 stays) and Coldmarrow Lumen t12 (88 / 96 s; 0.82 read 54 / 72 s, so 0.9 stays).
Both are inside on seeds 1-6.

**Gate cells** (`CHECK=1`, seeds 1-6, passes; baseline refreshed): Foundry Lumen t4 108 -> 81 s (the coordinator's 91 s
reading), Coldmarrow Emberwright t10 145 -> 113 s (5 -> 6 wins; seeds 7-12 read 62 after, so 12 seeds ~84), Coldmarrow Lumen
t10 117 -> 82 s, Wrackline Bulwark t13 155 -> 93 s (4 -> 5 wins), Glarewell Duskblade t7 63 -> 70 s, Wrackline Duskblade
t13 53 -> 57 s. The bot-party rows of the baseline (Ashvents, Pressworks, raids) moved too, but not from this change (a
solo share never touches a party): the old baseline was made on #1423, before #1432 (FILL_AIM) changed bot-filled trash.

**What a gearless tier means.** The sweep plays no gear under tier 4 (hero files start at hero-t4), so Foundry t2-3,
Glarewell t3 and Kiln t2-3 cells are a hero with nothing on. Glarewell t3 wins 1-4 of 6 for most classes; that is the floor
question, not a boss-length one, and it is left for the panel and step 14.

**Cells outside 60-90 s on seeds 1-6 after the change (41), each with its reason.** Every one reads inside 60-90 s when
seeds 7-12 are taken with it (the line's reason: a 6-seed median of a bimodal fight, not the boss's length):

| Place | Tier | Class | main 1-6 | after 1-6 | after 7-12 | wins 1-6 / 7-12 | reason |
|---|---|---|---|---|---|---|---|
| kiln | 2 | bulwark | 58 | 58 | 73 | 5 / 6 | pooled 65 s inside; 7-12 read 73 |
| kiln | 4 | lumen | 58 | 58 | 67 | 5 / 6 | pooled 62 s inside; 7-12 read 67 |
| kiln | 6 | emberwright | 97 | 97 | 66 | 5 / 5 | pooled 80 s inside; 7-12 read 66 |
| kiln | 7 | lumen | 104 | 104 | 67 | 3 / 4 | pooled 83 s inside; 7-12 read 67 |
| kiln | 8 | emberwright | 59 | 59 | 89 | 3 / 2 | pooled 72 s inside; 7-12 read 89 |
| kiln | 9 | emberwright | 91 | 91 | 61 | 3 / 4 | pooled 74 s inside; 7-12 read 61 |
| foundry | 2 | emberwright | 135 | 56 | 77 | 5 / 5 | pooled 65 s inside; 7-12 read 77 |
| foundry | 3 | bulwark | 119 | 119 | 51 | 3 / 2 | pooled 77 s inside; 7-12 read 51 |
| foundry | 5 | emberwright | 95 | 95 | 70 | 6 / 5 | pooled 81 s inside; 7-12 read 70 |
| foundry | 6 | slagbinder | 57 | 57 | 72 | 6 / 6 | pooled 64 s inside; 7-12 read 72 |
| foundry | 7 | bulwark | 93 | 93 | 58 | 4 / 3 | pooled 73 s inside; 7-12 read 58 |
| foundry | 7 | lumen | 57 | 57 | 96 | 6 / 5 | pooled 73 s inside; 7-12 read 96 |
| foundry | 7 | slagbinder | 59 | 59 | 81 | 6 / 6 | pooled 69 s inside; 7-12 read 81 |
| foundry | 8 | bulwark | 106 | 94 | 62 | 5 / 4 | pooled 76 s inside; 7-12 read 62 |
| foundry | 8 | emberwright | 102 | 102 | 56 | 6 / 6 | pooled 75 s inside; 7-12 read 56 |
| foundry | 9 | bulwark | 112 | 112 | 65 | 1 / 3 | pooled 85 s inside; 7-12 read 65 |
| foundry | 13 | emberwright | 82 | 107 | 65 | 6 / 6 | pooled 83 s inside; 7-12 read 65 |
| foundry | 15 | bulwark | 91 | 91 | 76 | 4 / 4 | pooled 83 s inside; 7-12 read 76 |
| glarewell | 3 | bulwark | 87 | 93 | 82 | 6 / 6 | pooled 87 s inside; 7-12 read 82 |
| glarewell | 6 | emberwright | 93 | 93 | 77 | 2 / 4 | pooled 84 s inside; 7-12 read 77 |
| glarewell | 8 | emberwright | 47 | 50 | 84 | 2 / 4 | pooled 64 s inside; 7-12 read 84 |
| glarewell | 8 | slagbinder | 70 | 95 | 65 | 6 / 6 | pooled 78 s inside; 7-12 read 65 |
| glarewell | 9 | bulwark | 49 | 51 | 89 | 3 / 4 | pooled 67 s inside; 7-12 read 89 |
| glarewell | 11 | emberwright | 110 | 110 | 63 | 5 / 6 | pooled 83 s inside; 7-12 read 63 |
| glarewell | 13 | lumen | 65 | 94 | 69 | 6 / 6 | pooled 80 s inside; 7-12 read 69 |
| glarewell | 14 | emberwright | 98 | 98 | 66 | 6 / 4 | pooled 80 s inside; 7-12 read 66 |
| coldmarrow | 4 | emberwright | 46 | 95 | 78 | 6 / 4 | pooled 86 s inside; 7-12 read 78 |
| coldmarrow | 8 | duskblade | 55 | 55 | 70 | 4 / 6 | pooled 62 s inside; 7-12 read 70 |
| coldmarrow | 9 | duskblade | 91 | 91 | 81 | 3 / 4 | pooled 85 s inside; 7-12 read 81 |
| coldmarrow | 9 | lumen | 207 | 104 | 69 | 2 / 4 | pooled 84 s inside; 7-12 read 69 |
| coldmarrow | 9 | slagbinder | 52 | 52 | 84 | 3 / 4 | pooled 66 s inside; 7-12 read 84 |
| coldmarrow | 10 | emberwright | 145 | 113 | 62 | 6 / 6 | pooled 83 s inside; 7-12 read 62 |
| coldmarrow | 11 | emberwright | 59 | 59 | 69 | 6 / 5 | pooled 63 s inside; 7-12 read 69 |
| coldmarrow | 12 | emberwright | 47 | 47 | 106 | 5 / 5 | pooled 70 s inside; 7-12 read 106 |
| coldmarrow | 14 | emberwright | 94 | 94 | 79 | 6 / 3 | pooled 86 s inside; 7-12 read 79 |
| wrackline | 7 | bulwark | 97 | 97 | 66 | 5 / 5 | pooled 80 s inside; 7-12 read 66 |
| wrackline | 13 | bulwark | 155 | 93 | 83 | 5 / 4 | pooled 87 s inside; 7-12 read 83 |
| wrackline | 13 | duskblade | 53 | 57 | 74 | 4 / 5 | pooled 64 s inside; 7-12 read 74 |
| wrackline | 14 | duskblade | 36 | 55 | 84 | 2 / 5 | pooled 67 s inside; 7-12 read 84 |
| wrackline | 14 | lumen | 94 | 94 | 61 | 3 / 4 | pooled 75 s inside; 7-12 read 61 |
| wrackline | 15 | emberwright | 119 | 95 | 57 | 5 / 5 | pooled 73 s inside; 7-12 read 57 |

Runs, probe (tools/pt/sw7.ts with SH= a share JSON), fit.py and the tables: /mnt/project-files/horders/classes/batch15-step7/.

## A hero a player has at tiers 2-3 (roadmap batch 16 step 3, 19 Dec 2026)
The sweep (`tools/matrix.ts SWEEP=1`) played every cell under tier 4 with a gearless hero, and batch 15 step 7 fitted the tier 2-3 boss shares to that hero. No player is gearless there: the opening gives a Rare, the next Kiln run 4-7 items, and the Forge is lit. Glarewell t3 read 2-6/6 wins (Emberwright 2) gearless and 6/6 with the tier-4 files.

**The files.** `tools/heroes/matrix/<class>/hero-t2.json` and `hero-t3.json`; `SWEEP_HEROES` is now `[2, 3, 4, 6, 10, 13]` (tier 1 stays the opening's gearless hero).
- Emberwright: real saves of the built game. `tools/firsthour.cjs` gained `SAVE_DIR=<dir>`, which writes the save as each delve starts (`go-<i>.json`). Run: `SAVE_DIR=/tmp/go7 DELVES=4 SEED=7 node tools/firsthour.cjs /tmp/fh7` (average-skill autopilot, ~5 min). The path was opening, Kiln t1, Foundry t2 (go-2 = hero-t2: level 2, 4 worn, item level 4.0, no talents), Quick Delve Kiln t2, Glarewell t3 (go-4 = hero-t3: level 3, 5 worn, item level 5.6, 2 talent points). Seeds 8 and 9 gave the same hero within 0.4 item levels.
- The other four classes: a second class is its own character (`switchClass`: own level, gear and tiers, from the Kiln t1 with nothing), so its first run is a plain Kiln run, not the opening. `tools/progression.ts SNAP=2,3 RUNS=4 CLS=<class>`, the way the t4-t13 files were made. Its Emberwright came out within one item level of the real saves (t2: 4 worn, 3.8; t3: 6 worn, 4.5).

**Re-sweep, seeds 1-6, gearless -> these files (before any share change):** wins 116 -> 145 of 150, and every cell is over the 60% floor (Glarewell t3 Emberwright 2/6 -> 5/6, Slagbinder 3/6 -> 6/6, Foundry t3 Bulwark 3/6 -> 6/6, Kiln t3 Bulwark 2/6 -> 5/6). Nine boss medians fell under 60 s (Foundry t2 Emberwright 43 s, t3 Lumen 48 s): step 7's cuts had been paying for the missing gear.

**Shares re-fitted** (`SOLO_TIER_SHARE`, same rule as step 7: only where both seed halves, 1-6 and 7-12, agree; fight ~ hp^1.3, the Kiln Mother ~ hp^0.55, Kiln steps damped by half; two rounds):

| Cell | Old share | New share | Boss s, seeds 1-6 / 7-12, files + old share | After |
|---|---|---|---|---|
| Foundry t2 Emberwright | 0.67 | 0.97 | 43 / 39 | 64 / 85 |
| Foundry t3 Emberwright | 0.7 | 0.92 | 55 / 33 | 87 / 65 |
| Foundry t2 Duskblade | 0.71 | 0.89 | 58 / 53 | 78 / 71 |
| Foundry t3 Duskblade | 0.87 | 1.07 | 63 / 51 | 76 / 66 |
| Foundry t2 Lumen | 0.6 | 0.73 | 72 / 46 | 101 / 50 (see below) |
| Foundry t3 Lumen | 0.65 | 0.91 | 48 / 48 | 74 / 78 |
| Glarewell t3 Duskblade | 0.74 | 0.96 | 54 / 52 | 76 / 71 |
| Glarewell t3 Lumen | 0.83 | 1.01 | 51 / 65 | 79 / 88 |
| Kiln t2 Emberwright | none | 1.25 | 59 / 57 | 90 / 75 |
| Kiln t2 Duskblade | none | 1.26 | 53 / 62 | 68 / 68 |
| Kiln t2 Bulwark | none | 1.21 | 62 / 58 | 64 / 62 |
| Kiln t2 Slagbinder | none | 1.18 | 64 / 59 | 79 / 71 |
| Kiln t3 Emberwright | none | 1.32 | 53 / 56 | 66 / 67 |
| Kiln t3 Lumen | none | 1.19 | 63 / 59 | 77 / 71 |

After: 24 of the 25 cells are 60-90 s on both seed halves; every cell is over the floor on both (lowest 4/6 against a best of 6/6). **Reason for the one left:** Foundry t2 Lumen reads 101 s on seeds 1-6 and 50 s on 7-12 (geometric mean 71 s, inside); the fight is bimodal by draft, as step 7 found for Foundry Lumen t7, so a 6-seed half can't be fitted. The gate (`CHECK=1` Kiln, Foundry, Glarewell) passes: gate tiers 1, 4 and 7 are untouched. Tables: project files horders/classes/batch16-step3/.

## A hero a player has at tiers 7-9 in the Hammerdeep (22 Dec 2026)
The sweep played `hero-t6` (gear score 7-9, level 4-5) in the Hammerdeep at tiers 7-9, so its parties lost and the fights they won were short. PR #1557 left those tiers for a fairer hero.

**The files.** `tools/heroes/matrix/<class>/hero-t7.json`, `hero-t8.json`, `hero-t9.json`.
- Emberwright: real saves of the built game, `SAVE_DIR=/tmp/go8 DELVES=22 MINUTES=75 WARP=60 SEED=8 node tools/firsthour.cjs /tmp/fh8`, go-10 / go-11 / go-12 (each the first delve with that tier open), items not worn dropped. Seeds 7, 8 and 9 gave gear scores 9.8 / 10 / 11 at tier 7, 11.5 / 12.2 / 12.7 at tier 8 and 11.7 / 13 / 13.3 at tier 9, level 5, 6 and 6; seed 8 is the middle one.
- The other four: `tools/progression.ts SNAP=7,8,9 CLS=<class>`, as for tiers 2-3. They came out at 9-11, 10.8-11.5 and 11.5-12.5, level 5-6, 6-7 and 7-8.

**The Iron Uncle.** `ENTRY_BOSS` rows at t7-9: health in the shape of the t10 row, hits 0.48. `tools/matrix.ts SWEEP=1 PLACES=hammerdeep TIERS=7-9`, seeds 1-12, boss median s (wins of 12), new files without and with the rows:

| Tier | | Emberwright | Duskblade | Bulwark | Lumen | Slagbinder |
|---|---|---|---|---|---|---|
| 7 | no row | 36 (11) | 33 (11) | 37 (12) | 38 (11) | 51 (5) |
| 7 | row | 70 (12) | 72 (12) | 71 (12) | 69 (11) | 81 (12) |
| 8 | no row | 33 (11) | 31 (12) | 31 (10) | 31 (10) | 55 (3) |
| 8 | row | 68 (12) | 64 (12) | 66 (12) | 61 (11) | 81 (11) |
| 9 | no row | 33 (11) | 36 (11) | 34 (12) | 30 (10) | 59 (4) |
| 9 | row | 68 (11) | 68 (11) | 76 (12) | 57 (12) | 81 (12) |

Wins 144 -> 175 of 180. One cell is just under 60 s (Lumen t9, 57 s); a cell swings about 20% between seed halves, so it was not chased.

**Fill with bots** (bots in stand-in gear, what a lone player gets), seeds 1-12, wins of 180: no row 77, the rows with hits 0.6 82 (but the four leads whose party has an Emberwright fell from 76 to 61 of 144), with hits 0.48 118 (those four 89, the Slagbinder 1 -> 29 of 36). Lead medians 50-101 s: the stand-in party is weaker, so the Slagbinder's (97-101 s) and Bulwark's (99 s) fights run long at t8-9.

**Solo places still played `hero-t6` at tiers 7-9 here**, because their boss shares were fitted to it (they moved to these files the same day: "Solo bosses after two fights before the boss"). On these files (seeds 1-3, five places, before any solo retune) wins go from 166 to 218 of 225 and class-by-tier boss medians under 60 s from 5 to 35 of 75. So solo bosses at those tiers are shorter for a player with the gear of the tier than the sweep says.

## Bosses after the shorter reach (24 Dec 2026)
PRs #1672 and #1673 cut the attacks of the Emberwright, the Lumen and the Slagbinder to 340 px, so nobody fires off screen; #1675 fixed the Slagbinder at the Kiln t3-5. This checks the rest: `tools/matrix.ts SWEEP=1` for the three classes at every tier of the five solo places (seeds 1-12) and of the Hammerdeep, Ashvents and Pressworks (seeds 1-6, average bot).

**Solo.** The 21 slowest cells were replayed on seeds 13-36, now and on the commit before #1672. Fitted only where the boss still ran over 90 s on seeds 1-36. Boss median s (wins of runs):

| Cell | Before the shorter reach, seeds 13-36 | With it, seeds 13-36 | With it, seeds 1-36 | Share | After, seeds 1-36 |
|---|---|---|---|---|---|
| Kiln t5 Lumen | 102 (20/24) | 91 (19/24) | 92 (29/36) | 1 -> 0.81 | 71 (32/36) |
| Kiln t6 Lumen | 93 (16/24) | 94 (19/24) | 94 (25/36) | 1 -> 0.78 | 76 (33/36) |
| Kiln t10 Lumen | 77 (21/24) | 88 (19/24) | 92 (30/36) | 1.15 -> 0.93 | 66 (33/36) |
| Glarewell t5 Slagbinder | 101 (21/24) | 101 (24/24) | 101 (35/36) | 1 -> 0.84 | 86 (36/36) |
| Glarewell t10 Emberwright | 119 (21/24) | 94 (20/24) | 94 (28/36) | 1.43 -> 1.26 | 83 (29/36) |
| Glarewell t14 Slagbinder | 87 (24/24) | 91 (24/24) | 91 (36/36) | 0.76 -> 0.69 | 79 (36/36) |
| Wrackline t6 Slagbinder | 86 (24/24) | 103 (24/24) | 99 (36/36) | 1.17 -> 1 | 83 (36/36) |

So the shorter reach plainly slowed the Wrackline t6 and Kiln t10 fights; most of the others were already long. The other 14 cells came out at 76-89 s and are unchanged.

**Hammerdeep.** Four leads bring a party with an Emberwright, and it shares one number per tier. All four leads pooled, seeds 1-18: t6 91 s (62/72), t12 97 s (61/72), t15 90 s (64/72; Emberwright and Lumen leads 94 and 100 s). `party.emberwright` 2 -> 1.85, 1.8 -> 1.55, 1.8 -> 1.6: now 82 (62/72), 82 (69/72), 80 s (70/72). Tiers 5, 7, 9, 11 and 14 pooled at 83-90 s and are unchanged; t11, at 90 s, is the next to look at.

No Ashvents or Pressworks boss ran over 85 s. The four raids were not replayed; the gate covers them at t12, and the nightly sweep plays every tier.

## Raid bosses under tier 15 (24 Dec 2026)
The check the section above left open: the raids, and the Hammerdeep at t11. Average bot, `tools/matrix.ts` playRun.

**The sweep played the wrong hero.** Its raid rows used hero-t13 (gear 22-28). Raid doors open at levels 15-18, and a hero of that level wears gear 30-34. So the nightly read the Emberwright's tier 15 Strongroom and Flue bosses at 125 and 142 s; with hero-l16 and hero-l18 they run 70 and 67 s. The sweep now plays hero-l15 to l18 for every class (`raidHero`). The gate's t12 rows still play hero-t13.

**Tier 15 needs no change.** Seeds 1-24, five leads, four raids: medians 55-82 s, none long. The Bulwark's Strongroom (55 s) and Smeltery (59 s) sit just under 60.

**Tiers 8-14 were too short**, not too long: #1603 gave its class shares to tier 15 only. `RAID_LEAD` gives one share per class and raid to every tier under 15, for the one real hero of a Fill with bots run. Boss median s (wins), all of a raid's tiers under 15 pooled; before on seeds 1-6, after on seeds 13-18, which no fit used:

| Lead | Crucible | Strongroom | Smeltery | Flue |
|---|---|---|---|---|
| Emberwright | 35 (42/42) -> 74 (42/42) | 28 (36/36) -> 81 (36/36) | 40 (30/30) -> 71 (24/30) | 31 (24/24) -> 83 (24/24) |
| Bulwark | 58 (42/42) -> 82 (38/42) | 42 (36/36) -> 83 (36/36) | 47 (30/30) -> 77 (25/30) | 39 (24/24) -> 65 (23/24) |
| Cutwick | 59 (41/42) -> 70 (39/42) | 52 (36/36) -> 74 (35/36) | 52 (30/30) -> 72 (27/30) | 50 (24/24) -> 71 (22/24) |
| Lumen, no share | 62 (42/42) | 60 (36/36) | 62 (30/30) | 58 (23/24) |
| Slagbinder, no share | 81 (39/42) | 82 (36/36) | 72 (23/30) | 60 (24/24) |

By single tier (6 seeds each) the changed cells run 58-92 s. Casual players: below. Not measured: parties of two or more real heroes, who keep the row.

**Casual players (24 Dec, later).** `tools/roomfeel.ts` MODE=group, PLAYER=casual, client Omens, week 2972, the same heroes. Here the Fill bots play at full skill, as they do in the game; `tools/matrix.ts` gives the bots average skill too, which is why it showed the Smeltery at 24 of 30 while a casual Emberwright wins 72 of 80. Without the class shares the three classes won all 120 runs there, but the boss lasted 38-48 s. Wins and boss median s, all of a raid's tiers under 15 pooled. "Before" is with the shares above, "after" is on other seeds:

| Cell | Before | After | Change |
|---|---|---|---|
| Crucible, Bulwark | 74/112, 92-94 | 51/56, 72 | health share 1.6 -> 1.3 |
| Crucible, Slagbinder | 56/80, 85-86 | 49/56, 79 | new: health 0.92, hits 0.85 |
| Strongroom, Emberwright | 48/48, 94 | 48/48, 86 | health 2.9 -> 2.5 |
| Strongroom, Bulwark | 44/48, 97 | 46/48, 88 | health 2.2 -> 1.9 |
| Strongroom, Cutwick | 46/48, 91 | 48/48, 72 | health 1.6 -> 1.38 |
| Smeltery, Bulwark | 68/80, 80 | 71/80, 73 | health 2 -> 1.8 |
| Smeltery, Slagbinder | 64/80, 74 | 69/80, 76 | new: hits 0.8, as at tier 15 |

The weakest single cells were the Slagbinder at Crucible t8 (5 of 16, now 6 of 8) and Smeltery t10 (13 of 24, now 11 of 16). Left alone: the Smeltery's Emberwright (72/80, 75 s) and Cutwick (76/80, 68 s), the Crucible's (54/56, 70 s; 49/56, 78 s) and all of the Flue (28-30 of 32, 64-86 s). The Lumen wins 77 of 80 at the Smeltery with a 58 s boss, 2 s short. The average bot's bosses after the change, seeds 19-24: 61-78 s in every changed cell, 247 of 252 won.

**Hammerdeep t11.** On fresh seeds 19-42 the Cutwick's party ran 94 s, the Emberwright's 88, the Lumen's 86, the Bulwark's 82. `party.emberwright` 1.75 -> 1.55, the t12 share: 82, 80, 77 and 77 s on the same seeds, wins 90 of 96 before and after.

## The Long Poker on bosses (25 Dec 2026)
Asked: why the Emberwright's Glass Heir fight at Glarewell t3 ran about 50 s (budget 60-90) and lost 14 of 72 runs. Average bot, `tools/matrix.ts` playRun, fresh seeds.

**Cause: which play-changer she drew, not the boss.** Boss median s (wins of the runs that reached the boss), t3, seeds 101-136, 201-236 and 301-372:

| Play-changer | Boss s | Won |
|---|---|---|
| Conflagration | 48 | 48/48 |
| Ring of Ash | 51 | 47/47 |
| Long Poker | 105 | 31/43 |

All 12 boss losses were Long Poker runs (6 more were lost in the rooms). It was the same in other places: at the Kiln t3 a Long Poker run won 4 of 12, at Coldmarrow t4 8 of 12, with fights 1.4 to 2 times as long. The poker did 75 every 2.5 s, 30 a second; the planted orbs (`PLANT`, 13 Dec) had since raised what Conflagration adds, and the poker was never raised with them.

**Fix.** `LONG_POKER.big` 3: a stab hits elites and bosses three times as hard, as Shield Wake does. Normal foes take what they did. Then the health shares of the cells this leaves short: Glarewell t3 0.74 -> 0.8, Foundry t2-6 0.97, 0.92, 1.1, 1, 0.81 -> 1.3, 1.27, 1.35, 1.25, 0.95.

| Cell | Before | After | Seeds |
|---|---|---|---|
| Glarewell t3 | 65 s, 60/72 | 71 s, 68/72 | 401-472, not used in the fit |
| Long Poker runs only | 104 s, 15/22 | 80 s, 23/24 | the same |

**Other tiers.** 26 cells over the five solo places, seeds 401-424, poker change only: Long Poker runs won 136 -> 194 of 208, all runs 514 -> 572 of 624. No cell won less. Only the Foundry's t2-6 fell under 60 s by a wide margin (35-54 s); it was already short for the other two play-changers. After its new shares, on seeds the fit did not use: t2 65 s (33/36), t3 70 s (33/36), t4 66 s (33/36), t5 67 s (33/36), t6 67 s (32/36).

**Casual player** (`tools/roomfeel.ts` PLAYER=casual, client Omens and Heat, week 2972, seeds 1-32), Emberwright wins before -> after: Foundry t2 26 -> 28, t3 22 -> 24, t4 24 -> 27, Glarewell t3 24 -> 26, t4 21 -> 22 of 32.

Left alone: long fights at Glarewell t10 (96 s, was 101), and Wrackline t8 at 59 s. The Cutwick's Glass Heir at t8 (53 s, 66/72 on seeds 301-372) is a different matter: all 6 losses were in the rooms, to Inkpots and the Kindled Dead Omen, and her fight is about as short with every Spark.

## Glarewell's ring rooms were all shadow (25 Dec 2026)
Asked: why the Cutwick loses rooms at Glarewell t8 (all 6 losses in 72 runs) while her boss falls in 53 s, under the 60 s floor. Average bot, `tools/matrix.ts` playRun.

**Cause: a bug, not a number.** A ring room's lens stands in the middle, on the island. `World.shadowed` drew its line from the middle, so the island blocked its own lens: 0% of a ring room's floor counted as lit (other shapes 73-87%). Inkpots take 30% of a hit in shadow, so in a ring room there was no light to pull them into, and no Glare ever landed there. In 3 of the 5 losses on the first seeds, 5-6 Inkpots she could barely hurt wore her down.

**Fix.** The light starts at the island's edge (`lightReaches`): ring rooms are 86% lit. Then `SOLO_TIER_SHARE` Glarewell Cutwick t8 1 -> 1.25.

| Cutwick t8 | Boss | Won | Lost in rooms | Seeds |
|---|---|---|---|---|
| Before | 56 s | 67/72 | 5 | 101-136, 201-236 |
| Light only | 53 s | 69/72 | 3 | the same |
| Light and 1.25 | 69 s | 69/72 | 3 | the same |
| Before | 54 s | 67/72 | 5 | 401-472, not used in the fit |
| Light and 1.25 | 69 s | 71/72 | 1 | the same |

**Every class, light only** (t3, 5, 8, 10 and 13, seeds 301-312, 300 runs): lost in rooms 14 -> 6, won 283 -> 289, boss median 74 -> 75 s. No cell won more than 1 fewer.

**Tier 7, the gate's own cell.** On its seeds the Bulwark fell to 55 s and the Slagbinder to 59 s. Fresh seeds 401-436, before -> light only -> with a share: Bulwark 58 -> 59 -> 69 s (1.12), Slagbinder 65 -> 66 -> 70 s (1.06). Wins 72/72 -> 71/72. The gate passes, no baseline refresh.

**Casual player** (light and the Cutwick's share; `tools/roomfeel.ts` PLAYER=casual, client Omens and Heat, week 2972, seeds 1-16, five classes), wins before -> after: t3 63 -> 61, t4 62 -> 59, t8 35 -> 32 of 80. The Lensbearer's Glare now lands in ring rooms, as it always did in the others. Most seen on the Lumen at t3: 43 -> 37 of 48 (seeds 1-48).

Left alone: the bot's `nearestShade` measures from the map's middle, not the room's, so on a Halls map it often finds no shade. Corrected, it made no clear difference (289 of 300 average and about the same casual wins), so it stays out of this change. Delver's Keys at Glarewell were not measured.

## The Glarewell for casual players (25 Dec 2026)
Asked: why a casual wins so little at Glarewell t8, whether the Lumen at t3 needs help, and why the Cutwick loses at the boss at t5. Casual = `tools/roomfeel.ts` PLAYER=casual, client Omens and Heat.

**Does a casual get to t8 in that gear?** Yes. 40 careers from a new hero (casual, weeks 2972 and 2973, the newest open place, the Forge between delves) all reached t8 after 7 to 17 delves, about 20 to 40 minutes, at level 5-6 and gear 10-13.5. The matrix's hero-t8 files are level 6-7, gear 10.8-12.2. At t5 the matrix plays hero-t4 (gear 4.7), but a Cutwick there has 7.5-9. "Career saves" below are the heroes from those careers.

**Cause 1, most of t8: the Kindled Dead Omen, in every place.** Its Fire Circle does 35, set in November. HARDER (12 Dec) then made every hit up to 2.2 times as hard, so at t6-10 one circle took 27-46% of max health from every class but the Emberwright (12-19%). Two or three tough foes die in a room. Week 2972, the week the low numbers were measured in, has it. Casual wins of 80, five classes, matrix heroes, no Omen / Kindled Dead alone:

| Place | No Omen | Kindled Dead | With the cap |
|---|---|---|---|
| Coldmarrow t7 | 78 | 22 | 59 |
| Glarewell t8 | 55 | 34 | 50 |
| Wrackline t7 | 57 | 33 | not run |
| Foundry t7 | 50 | 35 | not run |
| Kiln t7 | 40 | 26 | not run |

Fix: `OMEN_TUNING.kindledShare` 0.15. Alone, a circle costs at most 15% of max health (the door guard's Lob is 14%). 0.1 and 0.2 gave 65 and 49 at Coldmarrow, 55 and 50 at the Glarewell. Parties and Keys are unchanged.

**Cause 2: the Emberwright's boss from t8.** Her t7 row halves the Glass Heir's hits on her (clsHit 0.45); the t8+ curve had no such share, so hits rose about 2.5 times in one tier. It did not show on hero-t8, whose damage is 2.90 against 2.1-2.5 on career saves. Fix: `SOLO_TIER_HIT` 0.5 at t8 and t9, and her t8 health share 2.3 -> 2.

**Cause 3: the Cutwick between t4 and t8.** Her eased hits stopped at t4. Fix: clsHit 0.6 at t5 (0.75 won 40 of 64, 0.6 won 55, main 35), and her t3 share of all hits (0.6) at t6-8 (0.8, 0.7, 0.6 won 68, 71, 83 of 128; without 46).

**Before -> after**, casual, career saves, seeds from 2001:

| Cell | Before | After |
|---|---|---|
| t8, five classes, weeks 2972 and 2973 (causes 1 and 2) | 118/240 | 180/240 |
| Cutwick t8, weeks rotating (all three) | 13/32 | 26/32 |
| Cutwick t5 | 20/32 | 27/32 |
| Emberwright t9 | 9/32 | 25/32 |

**Average player**, `tools/matrix.ts` playRun, seeds 2401-2424: Cutwick t5 79 s, t6 75 s, t8 76 s, t9 69 s (95 of 96 won); Emberwright t8 62 s, t9 76 s (47 of 48).

**The Lumen at t3: no change.** 77 of 96 on fresh seeds (weeks 2972, 2973 and rotating). The 37 of 48 was no worse than that, and in line with the other classes there (51 of 64).

Left alone: the average player's Emberwright boss at t8 runs 97 s on career saves (108 before); on hero-t8 it is 62 s. The Bulwark on hero-t8 still loses to Quick Sweep (4 of 16 with Kindled Dead), but on career saves it won 40 of 48. Other places at t7 for a casual with no Omen: Kiln Cutwick 1 and Bulwark 4 of 16, Foundry 4 and 4 (matrix heroes). Average player at t8 with Kindled Dead: 76 -> 80 of 80 (matrix heroes, seeds 2501-2516).

## The Cutwick at the Kiln and the Foundry (25 Dec 2026)
Asked: are the Cutwick and the Bulwark's casual losses at Kiln t7 and Foundry t7 real (1 and 4 of 16, 4 and 4 of 16 on matrix heroes, one seed set)? Casual = `tools/roomfeel.ts` PLAYER=casual, client Heat, career saves (8 heroes a class and tier).

**The Cutwick yes, the Bulwark no.** Wins of 32 at t7, seeds from 3001, no Omen / a different week's Omens each seed:

| Place | Cutwick | Bulwark | Emberwright | Lumen | Slagbinder |
|---|---|---|---|---|---|
| Kiln | 9 / 4 | 19 / 12 | 19 / 15 | 21 / 20 | 20 / 16 |
| Foundry | 15 / 13 | 25 / 19 | 29 / 25 | 25 / 25 | 26 / 27 |

**Cause: a missing row.** `HARDER.hit` gives the Cutwick the Bulwark's 2.2 without its armour. A Crock's Ground Pound took 30% of the Cutwick's health at Kiln t7 (Bulwark 21%, Lumen 24%, Emberwright 11%, Slagbinder 10%), and 22 of 23 losses there were in the rooms. The Foundry t2-4 and the Glarewell t3 and t6-8 give the Cutwick 0.55-0.6 of the hits; the Kiln from t4 and the Foundry from t5 gave nothing.

**Fix:** `CUTWICK_MID`, 0.6 of the hits at Kiln t4-9 and Foundry t5-9. At t7 (seeds from 5001) shares of 1, 0.8, 0.7 and 0.6 won 8, 10, 14 and 18 of 32 at the Kiln and 16, 18, 22 and 23 at the Foundry.

**Before -> after**, casual Cutwick, no Omen, seeds from 7001, of 32:

| Place | t4 | t5 | t6 | t7 | t8 | t9 |
|---|---|---|---|---|---|---|
| Kiln | 9 -> 22 | 12 -> 20 | 10 -> 19 | 8 -> 16 | 7 -> 18 | 13 -> 21 |
| Foundry | - | 19 -> 30 | 16 -> 28 | 14 -> 27 | 16 -> 25 | 18 -> 32 |

**Average player** (`tools/matrix.ts` SWEEP, weeks rotating, seeds 1-24, hero files): boss medians within 2 s of before at every tier (Kiln 63-85 s, Foundry 55-78 s; Foundry t8 is 55 s before and after). Wins Kiln 137 -> 143 of 144, Foundry 118 -> 120 of 120.

Left alone: at Kiln t2 and t3 a casual Cutwick on career saves won 1 of 64, and there the Kiln Mother is half of it (Bulwark 9 of 32, Slagbinder 11 of 32, Emberwright 20, Lumen 23). A new player's newest door at those tiers is the Foundry and the Glarewell, not the Kiln. t10 was not measured, and neither were Delver's Keys at these tiers, which take the same share.

## Staying at the Kiln (25 Dec 2026)
Asked: does a real player play Kiln t2-3, where a casual on career saves won very little (section above)? **Yes.** In the built game a new class's first win, then "Delve again", starts Kiln t2 (it repeats the place just played, at the tier the win opened). For a class picked after the browser has already announced the Foundry, the hub's Delve button stays on Kiln 2 too. Quick Delve also plays the Kiln at one tier under the best when the day's place is still locked. An Emberwright whose first delve was the opening comes back to Kiln t1, so she only gets here by picking it.

Saves: a casual (0.5 s, half skill, forgets 90%) who stays, 8 a class: a fresh class wins t1, wears the best, forges, spends its talent (level 2, item level about 4). On these the Cutwick lost its first t2 delve in 8 of 8 careers and 5 of them stepped back to t1. Weekly Omens, client Heat, no Grit.

**Cause.** (1) Another missing row: the ease-in softens the Kiln Mother's hits for the Cutwick and the Bulwark, and one delve later `HARDER.hit` 2.2 lands whole. Her Swipe at t2 took 19% of a Cutwick's health (Bulwark 13%, Emberwright 5%). (2) The Cutwick's t2 fight had grown to 100-102 s for the average player, on these saves and on hero-t2 alike (24 of 32 wins), over the 90 s budget.

**Fix:** `KILN_STAY` in `HARDER.early` (share of the hits: Cutwick 0.6 at t1-3, Bulwark 0.7 at t2 and 0.65 at t3, Slagbinder 0.8 at t2-3) and `SOLO_TIER_SHARE` Cutwick t2 1.26 -> 0.9, t3 1.38 -> 1.3, Bulwark t3 2 -> 1.7. The opening, the ease-in delves, the Emberwright and the Lumen are unchanged.

**Before -> after, casual, fresh seeds** (t2 from 12001 on the saves above; t3 from 12101 on saves that come back from the Foundry at level 2), of 48:

| | Cutwick | Bulwark | Slagbinder |
|---|---|---|---|
| t2 wins | 7 -> 26 | 17 -> 30 | 20 -> 35 |
| t3 wins | 7 -> 20 | 18 -> 33 | 20 -> 29 |

For comparison on main at t2 (seeds from 9001): Emberwright 27 of 32, Lumen 29 of 32.

**Average player**, same saves, of 32 (before: seeds from 9301; after: from 12201):

| | t2 wins | t2 boss | t2 lowest health | t3 wins | t3 boss | t3 lowest health |
|---|---|---|---|---|---|---|
| Cutwick | 24 -> 32 | 100 -> 78 s | 42 -> 78% | 31 -> 32 | 68 -> 64 s | 68 -> 82% |
| Bulwark | 32 -> 32 | 76 -> 76 s | 57 -> 72% | 31 -> 32 | 84 -> 76 s | 48 -> 69% |
| Slagbinder | 31 -> 32 | 69 -> 66 s | 75 -> 85% | 31 -> 32 | 75 -> 73 s | 75 -> 83% |

The cost: an average player of these three classes ends those delves with more health to spare. Left alone: a casual Cutwick's t3 fight is still 96 s (104 before), and Quick Delve at the Kiln was not measured on its own.

## Solo bosses off their length (batch 19 step 2a, 25 Dec 2026)
Asked: the third polish scoring found 20 solo boss cells outside 60-90 s on two sets of seeds (1-6 and 101-106), before #1727, #1728 and #1729. Average bot, `tools/matrix.ts` playRun, on main with those three in.

**Rechecked first.** The 18 named cells outside the Glarewell or changed since, seeds 201-224: 11 still off. Every Glarewell cell from t3 to t15, the Cutwick at Kiln t2-9 and Foundry t5-9, and the Bulwark and Slagbinder at Kiln t2-3, seeds 201-212, the misses again on 213-236.

**Changed: ten cells.** Eight get more boss health, two less (`SOLO_TIER_SHARE`). Fitted on seeds 201-224 and 301-324; before and after on seeds 501-524, which no fit used:

| Cell | Share | Before | After | Won before -> after |
|---|---|---|---|---|
| Foundry t15 Emberwright | 0.74 -> 1 | 44 s | 74 s | 23 -> 23 of 24 |
| Foundry t8 Cutwick | 1 -> 1.19 | 55 s | 70 s | 24 -> 24 |
| Foundry t10 Cutwick | 1 -> 1.17 | 64 s (57 on 201-224) | 73 s | 24 -> 24 |
| Foundry t3 Lumen | 0.91 -> 1.11 | 56 s | 72 s | 24 -> 24 |
| Foundry t7 Lumen | 1 -> 1.24 | 46 s | 62 s | 23 -> 23 |
| Foundry t9 Lumen | 1 -> 1.3 | 47 s | 73 s | 22 -> 22 |
| Coldmarrow t11 Emberwright | 0.8 -> 0.99 | 56 s | 69 s | 24 -> 24 |
| Coldmarrow t15 Bulwark | 1.27 -> 1.07 | 93 s | 70 s | 24 -> 23 |
| Wrackline t12 Emberwright | 0.75 -> 0.93 | 61 s (48 on 201-224) | 76 s | 21 -> 21 |
| Wrackline t15 Bulwark | 0.79 -> 0.68 | 106 s | 70 s | 20 -> 21 |

**Left alone, with the reason.** Medians on main:

| Cell | Boss | Won |
|---|---|---|
| Foundry t7, t9 Emberwright | 61, 68 s | 23, 24 of 24 |
| Foundry t10 Lumen | 61 s | 24 of 24 |
| Coldmarrow t12 Bulwark | 85 s | 24 of 24 |
| Coldmarrow t12 Emberwright | 63 s | 70 of 72 |
| Wrackline t13 Cutwick, t15 Emberwright | 85, 67 s | 24, 22 of 24 |
| Glarewell t4 Cutwick, Lumen | 76, 67 s (12 seeds) | 12, 12 of 12 |
| Glarewell t13 Emberwright | 62 s | 81 of 84 |

The Glarewell's Emberwright (t3, 5, 7, 8, 13, 14), Cutwick (t11) and Slagbinder (t12) read 45-60 s on 12 seeds and 58-63 s on 60-84, so most of the miss was chance. More boss health was tried there: with 18% more the Emberwright won only 18 of 24 at t5; with 5-18% more and softer hits the medians rose to 64-78 s and wins stayed level (188 of 192 against 189). That is a small gain for a second change to fights #1727 had just fitted, so they stay. Emberwright t5 (59 s) and t7 (58 s) and the Cutwick's t11 (59 s) are a second or two under the floor.

**The 60% floor.** Both cells named under it are clear of it: Wrackline t15 Slagbinder 18 of 24 (best class there 22), Glarewell t13 Emberwright 81 of 84.

**Casual player** on career saves, seeds 1001-1048, before and after: Foundry Lumen t3 30 and 30 of 48, t7 35 and 35, t9 36 and 36, Cutwick t8 31 and 31. Their bosses go from 35-46 s to 46-55 s.

**Tier 15 elsewhere.** Delver's Key bosses read the tier 15 share, so the three old values stay for Keys (`KEYS.bossOwn`): health and hits are the same as before for every class and place at Keys 1, 10, 20 and 40. A first visit (`FIRST_TOP`, climb-t15, seeds 501-524) stays 67 s for the Foundry's Emberwright and 64 -> 66 s for the Wrackline's Bulwark, wins equal; the Coldmarrow's Bulwark goes 77 -> 66 s, 24 -> 23 of 24.

**Found, not changed: the Bulwark's boss time is mostly his play-changer.** Boss medians pooled over 18 cells (Kiln t2-3, Glarewell t3-15, Coldmarrow t12 and t15, Wrackline t15), all on the health before this change: Shield Wake 46 s, Warpath 88 s, Thornwall 98 s, nearly all won. A health share moves all three together, so his cells swing with the draw (the middle half of the Glarewell t3 fights ran 45 to 93 s). Bringing Shield Wake (`CAPSTONES_2.wakeBig` 3) and the other two together would settle them, but it moves every Bulwark cell, Key and party. The Emberwright's gap is smaller: Conflagration 47 s, Ring of Ash 54 s, Long Poker 76 s.

## Party bosses, by leader (25 Dec 2026)
Batch 19 step 2b. The third polish scoring listed 33 party cells outside 60-90 s and one under the 60% floor. Replayed on fresh seeds 301-324 (`tools/matrix.ts` playRun, average player and bots, damage counted per hero), then sorted by who leads.

**The Lumen had no share in a raid.** `RAID_LEAD` gave one to the Emberwright, Bulwark and Cutwick only. A real Lumen deals about 1,100 damage a second there, twice the Bulwark or Cutwick bot beside her, so her bosses fell in 50-60 s in every raid at every tier. She now has health shares of 1.15-1.35 with softer hits, tier 15 included.

**The Slagbinder's Pressworks party was sized for a weaker one.** It is the one party with no Emberwright, and the rows gave it 1/1.3 of the health (fitted 18 Dec). It now kills Cousin Stamp in 47-56 s, so the split is gone: every party meets the same health. The others keep theirs at t10-13. At t14 all parties ran short (53 s) under hits of 0.92, a spike between t13's 0.7 and t15's 0.8: more health there, and hits 0.6 at both t14 and t15.

**Smaller ones.** Flue Slagbinder t11-14 (56 s at t12-13) gets a share of 1.2. At tier 15 the Bulwark's Strongroom and Flue and the Cutwick's Strongroom (51-55 s) get more. Ashvents t12 `party.emberwright` 1.35 -> 1.25.

**Shield Wake is not the cause in parties.** The Bulwark deals 13-17% of the boss's health when he leads and 11-20% as a bot, whichever play-changer he has. With a Shield Wake bot the fight is 3% shorter; alone it is 46 s against 88-98 s. His two short cells at tier 15 come from the Emberwright bot, who does over a third of the damage. In a Fill party every hero's play-changer goes by the same seed, so these runs can't fully separate one from another.

**The Long Poker's rise (#1720) is a small part at most.** With `LONG_POKER.big` back at 1, the Lumen's Flue t12 reads 53 s (50) and her Crucible t11 56 s (55) on 12 seeds.

Average player, boss median s and wins. Tier 15, Pressworks and Ashvents: both columns on seeds 501-524, which no fit used. Other raid tiers: before on 301-324, after on 501-512, so only the lengths compare.

| Cell | Before | After |
|---|---|---|
| Crucible Lumen t10 / 11 / 14 | 57 / 54 / 57 | 64 / 61 / 64 |
| Strongroom Lumen t9 / 10 / 12 / 13 | 55 / 55 / 55 / 51 | 71 / 68 / 74 / 63 |
| Smeltery Lumen t12 / 13 | 59 / 60 | 68 / 60 |
| Flue Lumen t11 / 12 / 13 / 14 | 53 / 50 / 51 / 53 | 68 / 62 / 68 / 71 |
| Flue Slagbinder t12 / 13 | 56 / 56 | 66 / 66 |
| Crucible Lumen t15 | 59 (20/24) | 69 (23/24) |
| Smeltery Lumen t15 | 63 (17/24) | 66 (19/24) |
| Flue Lumen t15 | 61 (22/24) | 68 (24/24) |
| Strongroom Bulwark t15 | 58 (24/24) | 69 (24/24) |
| Strongroom Cutwick t15 | 59 (24/24) | 72 (24/24) |
| Flue Bulwark t15 | 61 (22/24) | 71 (24/24) |
| Pressworks Slagbinder t10 | 60 (24/24) | 83 (23/24) |
| Pressworks Slagbinder t11 (301-324, 325-336) | 52 (24/24) | 72 (12/12) |
| Pressworks Slagbinder t12 | 50 (24/24) | 70 (24/24) |
| Pressworks Slagbinder t13 | 51 (24/24) | 65 (22/24) |
| Pressworks Slagbinder t14 (301-324, 373-396) | 55 (19/24) | 69 (22/24) |
| Pressworks Lumen t14 (301-324, 373-396) | 53 (22/24) | 67 (24/24) |
| Pressworks Slagbinder t15 | 63 (19/24) | 74 (22/24) |
| Pressworks Lumen t15 | 68 (15/24) | 80 (21/24) |
| Ashvents Cutwick t12 | 95 (21/24) | 91 (22/24) |

**No change, on 24 fresh seeds.** Hammerdeep t6 Emberwright 71 s, t15 Emberwright 82, t10 Bulwark 75, t10 and t14 Lumen 83, t6 Slagbinder 63; Ashvents t7 Slagbinder 64; Smeltery t10 Emberwright 76. The sweep's 91-110 s were its few seeds. The Ashvents t12 Cutwick stays 1 s over: the Bulwark's party there reads 61 s with the same number. It won 37 of 48 before the change (16 and 21 of 24), so the floor miss was mostly luck.

**Casual player** (`tools/roomfeel.ts`, full-skill bots, client Omens, 16 seeds, before -> after): Crucible Lumen t15 16 -> 16 won, 59 -> 68 s; Strongroom Bulwark t15 16 -> 16, 62 -> 76; Flue Bulwark t15 14 -> 15, 62 -> 68; Flue Lumen t12 16 -> 16, 52 -> 70, and t15 28 -> 30 of 32, 61 -> 68; Smeltery Lumen t15 15 -> 14, 62 -> 69; Pressworks t14 Slagbinder 13 -> 12, Lumen 12 -> 16; t15 Slagbinder 11 -> 15, Lumen 13 -> 14; t10 Slagbinder 15 -> 16, 62 -> 86 s.

Not measured: parties of two or more real heroes. In raids they keep the row; in the Pressworks they meet the new health. At Smeltery t10 the average Emberwright wins only 13 of 24 here, with average-skill bots; not looked into.

## The Bulwark's play-changers (25 Dec 2026)
Batch 19 step 2a found that a solo Bulwark's boss lasted about twice as long with Warpath or Thornwall as with Shield Wake. Now the three end a boss in about the same time, so the pick is how you want to play: keep swinging, hold your ground and parry, or Charge in again and again.

**Why they were apart.**
- *Shield Wake* (43 s): 80 damage, tripled on big foes, on every Charge, and a pressed hit counts 1.9 times on a boss.
- *Warpath* (86 s): one 60-damage blast every fourth swing, an automatic hit (0.7 on a boss).
- *Thornwall* (96 s): three quarters of each hit. A boss lands about 10-20 blows a fight and they are soft, so all it gave back was about 2% of the boss's health.

**Now** (`CAPSTONES_2`).
- *Shield Wake*: the tripling on big foes (`wakeBig`) is gone. 80 damage and the stun, on every foe.
- *Warpath*: `warpathBig` 1.5, so 90 on elites and bosses.
- *Thornwall*: `thornBlow` 300. Each blow you take, or parry, also hits the elites and bosses around you for 300, at most once a second. The share it gives back is unchanged, and unblockable ticks (heat, lava) don't count.

**Solo, average player**, each play-changer forced (`SPARKS.bulwark.change`), 13 cells (Kiln t2/5/9, Foundry t4/8, Glarewell t3/8/13, Coldmarrow t5/12, Wrackline t7/13/15), seeds 711-718, which no fit used:

| | Warpath | Thornwall | Shield Wake | All |
|---|---|---|---|---|
| Boss before | 86 s | 96 s | 43 s | |
| Boss after | 77 s | 74 s | 73 s | |
| Won before | 98 of 104 | 90 | 104 | 292 of 312 |
| Won after | 102 | 100 | 96 | 298 |

Every cell's median over all three was 72-88 s and is 64-86 s. Shield Wake gives up some safety: it now loses at Kiln t9 (5 of 8) and Wrackline t15 (5 of 8), where the other two win 6 and 7-8.

**Casual player** on career saves, natural drafts, seeds 1001-1036, Kiln t4 and t7, Foundry t5, Glarewell t8, Coldmarrow t7: 125 -> 136 of 180 won, no place down by more than 2 of 36. By play-changer: Warpath 64 -> 59 s, Thornwall 101 -> 62 s (22 of 30 -> 33 of 33), Shield Wake 39 -> 60 s (40 -> 37 of 41).

**Delver's Keys**, `tools/keycareer.ts` seeds 7 and 8: Keys won in hours 14-20 112 of 174 (64%) -> 100 of 162 (62%), inside 55-75%.

**Parties he leads** (Crucible t10, Strongroom t12, Smeltery t12, Flue t13, Hammerdeep t6, Pressworks t12, Ashvents t9, seeds 801-809): 59 -> 61 of 63 won, bosses 61-76 -> 63-80 s. He deals 12-23% of the boss's health (13-27% before).

**Gate.** Every place passes but two party rows, refreshed here. On the gate's own seeds 1-6 the Pressworks Lumen reads 87 s (baseline 72) and the Crucible t15 Emberwright 58 s (baseline 86; already 66 without this change). On seeds 301-318 they go 80 -> 73 s and 72 -> 67 s, 17 -> 17 and 15 -> 18 of 18 won, so it is the six seeds, not the fights.

**The other classes**, same method, four cells (Foundry t4, Glarewell t8, Coldmarrow t12, Wrackline t7), seeds 901-908, boss s (mean over cells). Not changed:

| Class | | | |
|---|---|---|---|
| Emberwright | Conflagration 54 | Ring of Ash 69 | Long Poker 78 |
| Cutwick | Whirling Dusk (`bladeStorm`) 63 | Crimson Tide 70 | Killing Rhythm 66 |
| Lumen | High Noon 60 | Haven 84, and 26 of 32 won against 30 and 31 | Choir of Dawn 68 |
| Slagbinder | Twin Coat 65 | Breakpoint 77 | Slag Tide 86 (Foundry and Glarewell only) |

The Cutwick is even. The Lumen's Haven was the one worth a step: slowest and least safe. Done, next section.

## The Lumen's play-changers (25 Dec 2026)
Batch 19 step 2d. A solo Lumen's boss took 85 s with Haven, against 59 with High Noon and 67 with Choir of Dawn, and Haven lost the most rooms.

**Why.** Haven only counts inside the Sanctuary, and the Lumen stood in it for 13% of a boss fight. Sanctuary cost 60 light and Radiant Burst 25, so a hurt Lumen's Burst spent the light first: the circle sat ready and unpaid for in 76% of a room fight. At 30 light it was still never raised in the lost rooms; it has to cost less than the Burst.

**Now** (`CAPSTONES_2`, `LUMEN_CAPS`).
- *Haven*: Sanctuary costs a third (`havenCost`, 20 light) and lasts 6 s longer (`havenLast`, 12 s in all). Inside, hits land 35% harder (`havenDmg`, was 25%). The 30% cut is unchanged. The Lumen now stands in it for 37% of a boss fight.
- *High Noon*: 1.1 damage per point of stored light (`noonPer`, was 1.5).
- *Choir of Dawn*: unchanged.

**Solo, average player**, each play-changer forced, 13 cells (Kiln t2/5/9, Foundry t4/8, Glarewell t3/8/13, Coldmarrow t5/12, Wrackline t7/13/15), seeds 3001-3008, which no fit used. Boss is the geometric mean of the cells' medians:

| | High Noon | Choir of Dawn | Haven | All |
|---|---|---|---|---|
| Boss before | 67 s | 70 s | 88 s | |
| Boss after | 71 s | 71 s | 76 s | |
| Won before | 98 of 104 | 100 | 86 | 284 of 312 |
| Won after | 99 | 100 | 92 | 291 |

Haven is safer but still the least safe of the three; its losses are in rooms, most of them at Wrackline.

**Three boss shares went up** (`SOLO_TIER_SHARE`, Lumen): Foundry t4 0.82 -> 0.88, Coldmarrow t5 1.18 -> 1.36, t10 0.88 -> 0.94. With natural drafts on 24-48 fresh seeds they read 73, 64 and 66 s. Coldmarrow t12 stays: 58 s on 24 seeds of the table, 65 s on 24 others.

**Casual player** on career saves, natural drafts, seeds 4001-4036, Kiln t4 and t7, Foundry t5, Glarewell t8, Coldmarrow t7: 126 -> 130 of 180 won, no place down. (Taken before the three shares.) Their bosses are short, 48 s before and after.

**Delver's Keys**, `tools/keycareer.ts`, Keys won in hours 14-20: 124 of 157 (79%) before, on seeds 7 and 8. The change alone gives 114 of 156 (73%). Key foes' hits now grow 1.3 times as fast for the Lumen (`LUMEN_KEYS` in sim/content/keys.ts, the Slagbinder's numbers): 113 of 171 (66%) on the same seeds and 110 of 150 (73%) on seeds 9 and 10, so 69% over the four.

**Parties led by a Lumen** (Crucible t10, Strongroom t12, Smeltery t12, Flue t13, Hammerdeep t6, Pressworks t12, Ashvents t9, seeds 4101-4112): 83 -> 82 of 84 won, bosses 65-71 -> 63-75 s.

**Gate.** Every place passes with one party row refreshed: the Crucible t15 Emberwright, 58 -> 75 s on the gate's six seeds. On seeds 5101-5118 it reads 81 s before and 82 after, 18 of 18 won both times.

## The Emberwright's play-changers (25 Dec 2026)
Batch 19 step 2e. A solo Emberwright's boss took 49-52 s with Conflagration, 56-62 with Ring of Ash and 78-80 with Long Poker (three sets of seeds on main 6de9e6a).

**Now.**
- *Conflagration*: the blast hits the orb's own target for 1.5 times the orb's damage (`conflagSelf`, was 2). The blast on foes beside it is unchanged.
- *Long Poker*: a stab hits elites and bosses 5 times as hard as normal foes (`LONG_POKER.big`, was 3).
- *Ring of Ash*: unchanged.

**Solo, average player**, each play-changer forced, 13 cells (Kiln t2/5/9, Foundry t4/8, Glarewell t3/8/13, Coldmarrow t5/12, Wrackline t7/13/15), seeds 6501-6508. Boss is the geometric mean of the cells' medians:

| | Conflagration | Ring of Ash | Long Poker | All |
|---|---|---|---|---|
| Boss before | 49 s | 56 s | 78 s | |
| Boss after | 60 s | 58 s | 66 s | |
| Won before | 95 of 104 | 97 | 97 | 289 of 312 |
| Won after | 95 | 97 | 102 | 294 |

The poker's last step (4 to 5) was chosen on these seeds, after 4 read 74 s; Conflagration's 1.5 was chosen on others. Conflagration at 1.3-1.4 ran 66-71 s but lost more bosses (87 of 104 won against 90 at 1.5 and 92 before, seeds 6101-6108). A single cell and play-changer is 8 runs, too few to read alone.

**Four boss shares went up** (`SOLO_TIER_SHARE`, Emberwright), read with natural drafts. The table above has the first two but not the last two.

| Cell | Share | Boss before the share -> with it | Seeds |
|---|---|---|---|
| Foundry t8 | 2.2 -> 2.4 | 57 -> 61 s | 24, then 48 |
| Wrackline t13 | 1 -> 1.22 | 53 -> 67 s | 24, then 48 |
| Foundry t4 | 1.35 -> 1.52 | 55 -> 65 s | 48, then 32 fresh |
| Coldmarrow t5 | 1 -> 1.25 | 50 -> 74 s | 48, then 32 fresh |

(The first two were read with the poker at 4.) Glarewell t8 stays at 2: 57 s on 48 seeds, all won, but a casual's fight there runs about 100 s, and 2.15 cost them 3 wins of 36. Neighbouring tiers on 24 seeds: 61-68 s, but Coldmarrow t6 57 and Glarewell t5 52; not changed, 24 seeds move a median by 10 s or more.

**Casual player** on career saves, natural drafts, seeds 7001-7036, Kiln t4 and t7, Foundry t5, Glarewell t8, Coldmarrow t7: 137 -> 136 of 180 won, boss 66 s before and after. (None of these cells' shares changed.)

**Delver's Keys**, `tools/keycareer.ts` seeds 7 and 8, Keys won in hours 14-20: 111 of 146 (76%) -> 94 of 134 (70%), inside 55-75%.

**Parties led by an Emberwright** (Crucible t10, Strongroom t12, Smeltery t12, Flue t13, Hammerdeep t6, Pressworks t12, Ashvents t9, seeds 7101-7112): 77 -> 80 of 84 won, bosses 74-84 -> 73-81 s.

**Gate.** Every place passes with one row refreshed: the Foundry t4 Emberwright, 52 -> 63 s, from under the 60 s floor to inside it.

## The last ten boss lengths (25 Dec 2026)
Batch 20 step 4. The fourth polish scoring left ten boss cells outside 60-90 s. Replayed on main with #1746 (the Emberwright's play-changers) and #1751 (Key bosses) in, `tools/matrix.ts` playRun, average player. A cell counts as off when 48 unused seeds say so. Design call, open to Steve's veto.

**Two of the ten needed nothing or shared a cause.** Glarewell t5 Emberwright reads 65 s since #1746. The Hammerdeep's three t7 cells are one: every lead but the Slagbinder brings the same party (Bulwark, Lumen, Cutwick, Emberwright), and it took 86-93 s whoever led.

**The Emberwright's other solo tiers** were played too (12 seeds a tier, then 48 on the fifteen that looked near or past an edge), because #1746 moved her. Nine more were short and one, Kiln t10, long; nearly all are in the Foundry.

| Cell | Knob | Before | After | Won before -> after |
|---|---|---|---|---|
| Hammerdeep t7, party with an Emberwright | share 1.98 -> 1.7 | 96 / 86 / 86 / 87 s | 76 / 75 / 71 / 73 s (Bulwark / Lumen / Cutwick / Emberwright leads) | 191 -> 192 of 192 |
| Ashvents t15 Bulwark lead | new `lead` 0.85 | 96 s | 79 s | 47 -> 48 of 48 |
| Coldmarrow t14 Cutwick | 0.83 -> 0.69 | 94 s | 74 s | 48 -> 48 |
| Coldmarrow t4 Lumen | 1.22 -> 1.38 | 57 s | 64 s | 48 -> 48 |
| Glarewell t4 Lumen | 1 -> 1.16 | 52 s | 67 s | 48 -> 48 |
| Wrackline t12 Lumen | 1 -> 1.13 | 59 s | 63 s | 41 -> 41 |
| Kiln t10 Emberwright | 0.96 -> 0.7 | 79 s (100 on the seeds it was fitted on) | 64 s | 43 -> 47 |
| Wrackline t15 Emberwright | 0.8 -> 0.92 | 61 s (56 on the fitting seeds) | 75 s | 41 -> 41 |
| Foundry t3 Emberwright | 1.27 -> 1.45 | 53 s | 65 s | 42 -> 42 |
| Foundry t5 Emberwright | 1.25 -> 1.5 | 50 s | 66 s | 44 -> 43 |
| Foundry t12, t13 Emberwright | 0.72 -> 0.8, 0.76 -> 0.86 | 54, 53 s | 63, 63 s | 88 -> 87 of 96 |
| Foundry t6 Emberwright | 0.95 -> 1.08, hits x0.8 | 57 s | 72 s | 41 -> 42 |
| Foundry t7 Emberwright | 1.67 -> 1.95, hits x0.8 | 52 s | 69 s | 48 -> 48 |
| Foundry t8 Emberwright | health stays 2.4, hits x0.8 | 69 s | 69 s | 46 -> 46 |
| Foundry t9 Emberwright | 2.2 -> 2.55, hits x0.8 | 59 s | 73 s | 47 -> 47 |
| Foundry t10, t14 Emberwright | 0.86 -> 1.22, 0.76 -> 0.96 | 46, 57 s | 75, 80 s | 85 -> 84 of 96 |

Fitted on seeds 3001-3048; before and after on seeds 8001-8048, which no fit used. The last five rows are on 9001-9048: they were changed again after 8001-8048 (t10 and t14 read 59 and 57 s there; t6-9 for the casual player below).

**Casual player** on career saves. With only more health a casual Emberwright won 134 of 192 at Foundry t6-9 (143 before, seeds 8001-8048), the losses at the boss. So her boss hits 20% softer there (`SOLO_TIER_HIT`): seeds 9001-9048, 136 -> 153 of 192 won (t6 42 -> 42, t7 33 -> 41, t8 25 -> 31, t9 36 -> 39 of 48). Foundry t3 and t5, Glarewell t4 and Coldmarrow t4 Lumen: 177 -> 175 of 192. A casual's fights at Foundry t8-9 are long, 97 and 104 s (87 and 93 before).

**Unchanged.** Delver's Key bosses: health and hits identical for every class and solo place at Keys 1, 10, 20 and 40 (`KEYS.bossOwn` keeps the Wrackline Emberwright's 0.8). First visits to Wrackline t15: `FIRST_TOP` 0.6 -> 0.52 keeps her at 64 s (65), 20 of 24 won before and after. No gate cell is among them.

**Left alone, with the reason.** Glarewell t8 Emberwright, 53 s: all 48 won, but a casual's fight there runs about 100 s and more health cost them wins ("The Emberwright's play-changers"). Coldmarrow t13 Emberwright: 60 s, on the floor. Foundry t8 Emberwright's health: 56, 62 and 69 s on three sets of 48 seeds, 63 s together; more of it (x1.06-1.16) cost a casual time and won nothing.

## The Slagbinder's play-changers (25 Dec 2026)
The last class whose three play-changers were uneven. Batch 19 read 65 / 77 / 86 s for Twin Coat / Breakpoint / Slag Tide on a few cells; on 936 runs the first two are level (75 and 73 s) and only Slag Tide is slow (84 s). Design calls, open to Steve's veto.

**Why.** Slag Tide's wave broke where Recoil lands, and Recoil leaps 150 px away from the foes, so the wave (120 px) hit almost nothing (docs/design/fusions.md saw the same on 11 Dec). The bot only pressed Recoil when badly hurt in a crowd. The card did next to nothing in a boss fight.

**Now.** The wave breaks where the leap began. The numbers are the same: 60 damage and a 1 s stun within 120 px. The bot leaps off a big foe or a crowd when it holds the card. Twin Coat and Breakpoint are unchanged. More damage (100 and 130) was tried and read the same boss time, so it stays at 60.

**Solo, average player**, each play-changer forced, 13 cells (Kiln t2/5/9, Foundry t4/8, Glarewell t3/8/13, Coldmarrow t5/12, Wrackline t7/13/15), seeds 1-8, 101-108 and 201-208. Boss is the geometric mean of the cells' medians:

| | Twin Coat | Breakpoint | Slag Tide |
|---|---|---|---|
| Boss before | 75 s | 73 s | 84 s |
| Boss after | the same | the same | 78 s |
| Won before | 306 of 312 | 300 | 305 |
| Won after | the same | the same | 307 |

On seeds 201-208 alone, which no choice was made on, Slag Tide went 83 -> 80 s, so the gap left is 3-5 s.

**His bosses at every solo tier**, natural drafts, 65 cells on 12 seeds, then the 14 near or past an edge on 48 more: 60-88 s but for Glarewell t7, 59 s. Its share went 1.06 -> 1.18: 68 s on 48 fresh seeds, all won. Glarewell t15 sits on the floor (60 s) and was left alone, because that share also sizes Key bosses and first visits.

**Hammerdeep t4** with a Slagbinder in the party read 59 s in the gate and 62 s on 48 other seeds, with and without this change. The row has a `party` share for him now (1.12): 67 s on 48 fresh seeds, all won, 70 s in the gate.

**Casual player** on career saves, natural drafts, seeds 9101-9136, Kiln t4 and t7, Foundry t5, Glarewell t8, Coldmarrow t7: 125 -> 137 of 180 won, no place down. Runs that reached the boss with Slag Tide: 27 of 35 won -> 39 of 40. Glarewell t7 with its new share: 31 -> 29 of 36, boss 59 -> 68 s.

**Delver's Keys**, `tools/keycareer.ts` seeds 7, 8, 2007 and 3007, Keys won in hours 14-20: 164 of 267 (61%) -> 155 of 265 (58%), inside 55-75%; single careers 49-68%. The bosses ran 68-99 s before and 79-94 s after (medians by career), so some were already past 90 s.

**Parties he leads** (Crucible t10, Strongroom t12, Smeltery t12, Flue t13, Hammerdeep t6, Pressworks t12, Ashvents t9, seeds 9201-9212): 80 -> 81 of 84 won, bosses 61-69 -> 61-68 s.

**Gate.** Every place passes, no baseline refresh.

**Seen, not changed.** A casual with the Blueprint play-changer Cinder Hail takes 115 s on a boss (27 of 36 won), against 65-88 s with the other three.
