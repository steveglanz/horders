# The Hearthkeeper's lines (CP6)

Pillar 5 (one world, one voice). Vision section 3 and [world.md](world.md) part 2 ask for about 30 Hearthkeeper lines that react to progress (vision section 9, Checkpoint 6, design task). This is that batch. Steve may veto any line; work doesn't wait for it (Steve 27 Nov 06:00Z "don't wait on me").

## Where she speaks

Seven lines already live where they belong:

| Where | Line | Code |
|---|---|---|
| Wake screen | The Court took the fire. Go down and take some back. | client/opening.ts WAKE_LINES |
| Wake screen | Take this coal. It's the last one in Wick. | client/opening.ts WAKE_LINES |
| Opening, first Quench | It fears water. Of course it does. | sim/content/firstdelve.ts OPENING_LINES.firstQuench |
| Opening's Home card | Bring more. | client/opening.ts HOME_LINES.keeper |
| Journal, first open | I wrote down what you brought back. Read it when you like. | sim/journal.ts |
| Weekly Cache, first open | Wick keeps a store for those who come back winning. Take your share. | sim/content/cache.ts |
| Notice Board, first open | One run is posted for all of Wick today. The fastest names go up here. | sim/noticeboard.ts |

The new 29 (36 in all) show as one line on the hub's Delve tab, under the hero strip, after a delve: `Hearthkeeper` in gold, then her line in italics.

## Rules (design ruling 30 Nov, simplest option)

1. Each line is said **once**, never again (said ids in localStorage `horders.ui.keeper`; no save change, so a new browser can hear lines again, which is harmless).
2. **At most one line per hub visit.** A visit ends when the next delve is saved (`savedRuns` changes); the line stays through tab switches and re-renders.
3. When several are due, the **first in the table wins**: a loss is answered first, then a door that opened, then a boss that fell, then things found and done. The rest come on later visits.
4. **Old saves:** the first time a browser meets the lines, a save past the opening (more than 1 delve) counts every line already due as said, so nobody gets twenty stale lines. A new save starts empty.
5. **Not on the home hub** (after the opening), which has its own next-goal line, so the hub stays at Play plus 2 new things.
6. Triggers read the whole save: tiers and Keys from any class (they are per class), bosses from `bossesFelled` (sim/journal.ts), losses as runs minus wins over every class, "just lost" as Grit set on the class in play.

## The lines (sim/keeper.ts KEEPER_LINES, in priority order)

| id | Line |
|---|---|
| `loss1` | You came back. That's the part that counts. The embers help. |
| `loss3` | Three in a row. A tier lower is no shame. Nobody counts. |
| `loss2` | Everyone falls down there. The ones I like get up again. |
| `classes` | Others in Wick want to go down too. Lend one your coal. |
| `tier2` | She'll be hotter next time. That's how you know she noticed. |
| `tier3` | From here the Court bends its rules. Read the Omens first. |
| `openFoundry` | Bellows' flooded foundry is open. Wipe your feet. |
| `openHammerdeep` | The Hammerdeep takes a group. Bring a shield and a healer. |
| `openGlarewell` | The Glarewell is open. Whatever she shows you, don't stare. |
| `openColdmarrow` | The Coldmarrow is open. Your coal is all the warm you'll get. |
| `openWrackline` | The Wrackline is open. What floats ends up there. Try not to. |
| `tier15` | Tier fifteen, as deep as the Court digs. Mind the bottom step. |
| `downFoundry` | Dowager Bellows is quiet. Wick's pipes stopped knocking. |
| `downHammerdeep` | The Iron Uncle is down. Thank whoever went down with you. |
| `downGlarewell` | The Glass Heir won't be looking at anything for a while. Good. |
| `downColdmarrow` | Warmth, out of the Coldmarrow. I didn't know it kept any. |
| `downWrackline` | Aunt Ebb lets go of nothing. You pried her fingers open. |
| `forge` | The smith's Forge is warm now. Don't tell her I said thanks. |
| `blueprint` | A new Spark in your pool. Try it before you hate it. |
| `treasure` | That one has a name. Somebody down there will want it back. |
| `treasure3` | That one's at its last rank. It knows your hands now. |
| `title` | A title. Wear it if you like. Nobody in Wick will call you it. |
| `quick` | Your name went up on the board. Pell read it out twice. |
| `twoClasses` | Two of you have brought fire home now. Wick's starting to talk. |
| `key` | A Key makes the door meaner each turn. Stop when you like. |
| `named` | Ten of their named ones. The Court must be short of names. |
| `quench` | A hundred casts Quenched. They'll gargle for a week. |
| `maxLevel` | You've learned all a body can. The rest is gear and nerve. |
| `allClasses` | Every trade in Wick has been down. I never thought I'd see it. |

## The six later doors (batch 7 step 2, 15 Dec 2026)

Roadmap batch 7 step 2: the Hearthkeeper didn't know the Ashvents, Pressworks or any raid existed. Each now has a door line (`openX`, after `openWrackline`, dropped once that place has been delved, like the Foundry's) and a felled line (`downX`, after `downWrackline`). Steve may veto any line.

These doors open by hero level as well as tier (`openLevel`, `placeOpen` in sim/hero.ts), so a door line waits for **one class** that has both; until then the Delve sheet shows "Level N" on the door and she says nothing.

These twelve were written when the town bubble was one line below 700 px tall (about 25 characters after "HEARTHKEEPER" at 320x568), so they are short; since 16 Dec the bubble wraps to two rows (below). Each door line is the place's name and the one thing to bring or do; each felled line is one dry remark.

| id | Line | Why |
|---|---|---|
| `openAshvents` | The Ashvents. Split up. | Cousin Fork's two vents need a hero each, and the Embers punish standing together |
| `openPressworks` | Pressworks. Take turns. | Cousin Stamp's Downstroke: nobody takes two in a row |
| `openCrucible` | Crucible. Bring three. | The first raid: four heroes (bots fill the rest) |
| `openStrongroom` | Strongroom. Stay lean. | Uncle Glut swallows heroes |
| `openSmeltery` | Smeltery. Work his back. | The Colossus's front is plated |
| `openFlue` | The Flue. Mind the soot. | The chimney, the top of the furnace |
| `downAshvents` | Fork's vents are cold. | |
| `downPressworks` | Cousin Stamp is flat out. | |
| `downCrucible` | Slag has set, at last. | Grandmother Slag, slag setting like clay |
| `downStrongroom` | Glut's lost his appetite. | |
| `downSmeltery` | The Colossus is scrap. | |
| `downFlue` | The Regent fell. Breathe. | The Furnace Regent, up the chimney |

**The town bubble on small phones (16 Dec 2026).** Below 700 px tall the bubble runs "HEARTHKEEPER" inline and wraps to at most **two rows** (a third is clipped), and the foot under the scene gives up 6 px of gaps to pay for the second row, so the scene keeps its x2 scale at 320x568 (client/clay.css). One row had cut all 29 older lines with "…". Every line must fit two rows at 320x568 with 12 px less room per row (an iPhone's font is not this machine's): `npx vite build && node tools/keeperfit.cjs`, which also checks the home-hub and Long Hall lines and the scene's x2. To fit, 21 lines were trimmed on 16 Dec, keeping each one's point (the old text is in git history; Steve may veto any): loss3, openFoundry, openHammerdeep, openGlarewell, openColdmarrow, openWrackline, classes, tier3, tier15, downFoundry, downHammerdeep, downColdmarrow, downWrackline, forge, blueprint, key, named, quench, maxLevel, allClasses, and the home hub's town line in client/opening.ts. A new line about 60 characters or longer will likely fail.

## Voice checks

tests/keeper-lines.test.ts holds all 36 to world.md: 15 words or fewer, no exclamation marks, em-dashes or ellipses, no banned words or shapes (-heart, -breaker, -sworn, shadow-, ...), no repeats. No new proper names: Pell is from world.md's Wick first names; places and bosses use their shipped names.

## Checks

- tests/keeper-lines.test.ts (9 tests, batch 7 adds: every place but the Kiln has both lines; a level-gated door waits for one class with tier and level): count and voice, fresh save says nothing, a loss first then the next due line, three-in-a-row, place doors from any class and boss lines, old-save backfill.
- tools/keeperfit.cjs (`npx vite build && node tools/keeperfit.cjs [hero.json]`, batch 7): every line in the town bubble at 320x568, two rows at most with 12 px spare, and the scene still x2 (`ONLY=id,id` for some).
- tools/keepershots.cjs (`npm run build && node tools/keepershots.cjs <out>`): backfill shows nothing, a loss shows `loss1`, it stays for the visit, a reload moves on, no sideways scroll, no errors; PASS at 320x568, iPhone 15 Pro Max, desktop. Shots: /mnt/project-files/horders/design/keeper-lines/.

## Later

- The line moves to the Hearthkeeper's hearth when Wick becomes a town (visuals).
- Read the event log for which lines players see in hour 1-5; trim any that never come up.
