# Blueprints (vision v2, Checkpoint 4)

*Design and engineering, 29 Nov 2026. Pillar 3: short, fair, and it always pays. Plan of record: roadmap.md ("Blueprints (new)"), vision.md section 3 and section 9, unlock-curve.md rows "First Blueprint" and "Blueprints (the word and the pool view)". World line (world.md): "Plans you steal from bosses and named foes. Each adds a Spark, Relic or Fusion to your pool for good."*

## What a Blueprint is

A plan stolen from the Court. Each one adds a card to your pool for good, so later delves can offer it. It is the unlock engine for hours 1 to 20: every boss might widen what you can find, and the first kill of each boss always does.

Rules (the simplest that meet the plan):

1. **First kill of each boss pays one, always.** One boss per place, counted for the whole account (`HeroProfile.bpBosses`, keyed by dungeon). The opening's Kiln Mother counts, so every player finds their first Blueprint in the first five minutes.
2. **After that, sometimes.** A won run pays one 20% of the time; a lost run that felled a named elite pays one 10% of the time (`BLUEPRINT_DROP`). At most one a run. Seeded like the end chest (`rollBlueprint` in sim/hero.ts).
3. **The daily bounty pays none** (it is a side run).
4. **It is for the class you played**, the next one in that class's order. A class that holds all of its own gets none, and the boss's first-kill one stays unpaid for the next class that kills it.
5. **Held by the account** (`HeroProfile.blueprints`), so starting a class over keeps them. Each card only ever reaches its own class.
6. **No new card, name or number.** Step 1 uses Sparks that the CP2 cut kept in code. Each Blueprint must change a run when held (tools/bpdead.ts).
7. **Never sold** (vision section 6, "Never" row).

## Step 1 (this PR): Spark Blueprints

Six per class, in this order. The first is always a play-changer, so the first Blueprint is a big moment. Play-changers join the class's play-changing Sparks (still one per delve); the rest join the plain Sparks.

| Class | 1 (changer) | 2 | 3 | 4 (changer) | 5 | 6 |
|---|---|---|---|---|---|---|
| Emberwright | Cinder Tide | Ember Rain | Searing Focus | Searing Bloom | Heat Sink | Cinder Skin |
| Cutwick | Riposte | Hemorrhage | Precision | Open Veins | Flow | Counterstep |
| Bulwark | Grudge | Shield Echo | Riveted Plates | Unbreakable | Rancor | Broad Shoulders |
| Lumen | Chorus | Lampglow Care | Noon Flash | Martyr's Halo | Long Note | Steady Halo |
| Slagbinder | Cinder Hail | Searing Shell | Slag Scales | Clinker Heart | Deep Coat | Wide Spatter |

Searing Focus and Precision only add crit chance, so the draft leaves them out for a hero already at 100% crit (22 Dec 2026, `CRIT_ONLY`). Their last rank is still offered, because reaching it adds the Maxed +5% damage.

Left out because they did nothing for today's kits (tools/bpdead.ts, Foundry t4, seeds 1-2): Shrapnel, Fast Ladle, Dense Glob (Slag Lob cards; the Slagbinder fires a cannon now), Plough Through and Blessed Ground (the bots never used the ability). Martyr's Halo reads "DEAD" there only because no killing blow landed in those runs; it is kept.

**What the player sees.** The end screen says "A new Spark for your pool: Cinder Tide". From the second Blueprint on it says "Blueprint found: Ember Rain, a new Spark for your pool" (the word arrives with the second one, unlock-curve.md). The opening's home card shows the same line under the embers. The new card then turns up in drafts like any other Spark.

**Co-op.** Each hero brings their own Blueprints (`HeroOptions.blueprints`; guests send theirs in the hello, the sim keeps only their class's). Fill bots have none. Resume replays the same options, so a resumed delve has the same pool.

**Balance (smallest test).** tools/matrix.ts with `BLUEPRINTS=all` (every hero holds all six), Kiln t1 and Foundry t4, seeds 1-6, average skill, against main with none. Every cell still wins 6/6 and every boss median stays inside the 60-90 s ceiling (Kiln none/all: Emberwright 39/55, Cutwick 51/53, Bulwark 54/58, Lumen 59/61, Slagbinder 50/53; Foundry: 34/52, 48/47, 56/58, 51/50, 63/60). The first Slagbinder list (with the Lob cards) pushed his Foundry boss to 99 s, which is why it changed. The merge gate plays fresh heroes, so it does not move. Runs saved in /mnt/project-files/horders/design/blueprints/.

## Next steps (one thread each, in order)

2. **The pool view and the draft mark.** BUILT 29 Nov. When the account holds two (`BLUEPRINT_VIEW_AT`), a "Blueprints" list sits under the bags on the Bags & Forge screen (`blueprintsHtml` in client/hub.ts, `blueprintBook` in sim/hero.ts): per class, found ones by name (hold or hover for the card; play-changers in gold) and the rest as "?", three a row on phones, the played class first, a class with none found on one line. In the draft, a held Blueprint's card carries a small mark until it has been picked once (`blueprintMark`): "Blueprint", or "New" while the account holds only one, since the word arrives with the second. `applyRun` records held Blueprints the run picked in `HeroProfile.bpPicked` (a Blueprint found that same run is not counted). Shots: tools/blueprintshots.cjs.
3. **The fork's hard door pays a Blueprint chance.** BUILT 29 Nov. A run that cleared the hard door (felled its named fight) sets `RunSummary.forkHard`, and its Blueprint chance is `BLUEPRINT_DROP.hardDoor` = 50%, on a win or a loss, in place of the 20% / 10%. It keeps its rare roll. A boss's first kill still pays its sure one first; the bounty has no fork. The fork sign and the end-screen chip don't name Blueprints yet (the word arrives with the second one, and they are drawn without the hero's profile); the sting step (5) can add it. Check: bots at average skill, Kiln t2, Bulwark, seeds 1-10 (odd seeds take the hard door), after the Kiln first kill: 10/10 wins, hard door 3 of 5 runs found one, easy door 0 of 5 (scratch tools file /mnt/project-files/horders/design/blueprints/step3/forkhard.ts). No fight changed, so no balance grid.
4. **Relic Blueprints.** BUILT 29 Nov. PR #934 grew Relics to 12. Every hero's Relic pick now draws from the 4 starters (`STARTER_RELICS`: Spare Wick, Loose Lid, Fire Brick, Slip Glaze) plus the Relic Blueprints the account holds (`relicPool` in sim/content/relics.ts). The other 8 come only from Blueprints, in `RELIC_BLUEPRINTS` order: Kiln Wash, Crackle Jar, Warming Pan, Wet Rag, Thin Wall, Wet Clay, Deep Pocket, Sand Glass (plainest first; the two that only bend a boss clock or the trip home last). **Sparks and Relics take turns, a Spark first** (`rollBlueprint`): the next Blueprint is a Relic while the account holds fewer Relic Blueprints than the played class holds Spark Blueprints, or once the class has all six Sparks. So a one-class player finds Spark, Relic, Spark, Relic... (14 in all); the opening's Kiln Mother still pays the play-changing Spark, and the second Blueprint is the first Relic. Relic Blueprints are held in the same `HeroProfile.blueprints` list (ids never clash with Spark ids), shared by every class (`Player.relicBps`, party heroes keep their own; co-op hello now carries up to 40 ids, was 12, which could cut a full account's list). End screen: "Blueprint found: Kiln Wash, a new Relic for your pool". The Forge list gets a "Relics" row after the played class (`relicBook`), and a found Relic's card in the Relic pick carries the same "Blueprint" mark until picked once (`bpPicked` now also records `RunSummary.relic`). Check: unit tests (tests/relic-blueprints.test.ts), full suite, and the fight-budget gate (`CHECK=1 tools/matrix.ts`, all 6 places, seeds 1-6) pass; fresh bots now see only the 4 starters, which is the pool main had before #934. A full pool is #934's measured state (`BLUEPRINTS=all` in tools/matrix.ts now includes the 8 Relics). Note: scratch force.ts from #934 (splices `RELIC_IDS`) no longer forces a non-starter Relic on its own; pass the Relic as a Blueprint too.
5. **Sound and the event log.** BUILT 29 Nov. A Blueprint sting (`blueprint` in client/audio/sounds.ts: a plan sheet unrolls, a soft iron tap, then D, A, B rising; level with `unlock` on a phone) plays on the end screen when `RunRewards.blueprint` is set, right after any achievement, so the three-chime cap never drops it (client/audio/rewards.ts). Finds are logged as a `blueprint` field on `run_end` (the id, only when one was found) rather than a new event: `data` is free jsonb, so no migration and no live database change. The privacy page's Delves line now names "any Blueprint found"; docs/design/event-log.md "As built" says the same. Still open: the fork sign and end-screen chip naming Blueprints (step 3).
6. **Fusions** wait for pick-rate and win-rate data from the event log (vision section 3).
