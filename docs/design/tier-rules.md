# Tier rules from tier 3 (Checkpoint 5)

Design, 29 Nov 2026. The plan of record keeps 15 tiers, and from tier 3 "each tier adds a rule (an Omen or a new behaviour)" ([roadmap.md](roadmap.md), "What changes"; [vision/vision.md](vision/vision.md) section 9, "Tiers 1 to 10 with a rule from tier 3"). Before this pass a tier added foe health x1.22 and damage x1.12, and an Omen at tiers 3, 6 and 10 only, so 10 of the 13 steps from tier 3 added only numbers ([omens.md](omens.md), last section).

Pillar 2 (read it, answer it) and the vision's "ladder of rules": each step asks for a new habit, not just more health.

## The ladder

Omens take tiers **3, 6, 9, 12 and 15** (1 to 5 Omens, the week's rotation, `OMEN_TIERS` in sim/content/omens.ts). Every tier in between adds **one fixed rule**, the same every week, and keeps it on every tier above (`TIER_RULES` in sim/content/tierrules.ts). So from tier 3 every step adds exactly one thing (a test checks it).

| Tier | Adds | What it does | Tip (the reaction) |
|---|---|---|---|
| 3 | Omen 1 | the week's first Omen | |
| 4 | **Named Hunt** | Every delve has a named foe (today about half do) | Read its mark |
| 5 | **Early Boil** | Bosses boil over 15 s sooner (the plate counts down to it) | Save your burst for the boss |
| 6 | Omen 2 | | |
| 7 | **Wide Circles** | Red circles cast by non-boss foes are 20% wider | Step farther out |
| 8 | **Restless Packs** | Lunging foes lunge about 30% more often | Keep your roll ready |
| 9 | Omen 3 | | |
| 10 | **Hard Casts** | A foe's cast can't be stopped in its first 0.5 s; its bar turns blue when it can | Stop it a beat later |
| 11 | **Named Ward** | The named foe also shields itself below half, whatever its mark | Save a big hit for its shield |
| 12 | Omen 4 | | |
| 13 | **Lean Clears** | Clearing a pack heals 15% instead of 30% | Catch your breath between pulls |
| 14 | **Long Lunges** | Lunge lanes run a third farther | Roll to the side, not back |
| 15 | Omen 5 | | |

With 8 Omens, tier 15 still leaves 3 unseen each week, so the top of the ladder keeps changing. Delver's Keys go on from the tier's Omens as before (one more every two key levels, up to all 8) and keep the tier's rules.

### Why these

Each rule follows the Omen rules in [omens.md](omens.md) ("The rule for an Omen"): one reaction, drawn before it hurts, never heals or shields a boss, data in `TIER_RULE_TUNING`. Each one is built on a system the bots and the client already know, so there is no new art, sound or bot work:

- **Named Hunt / Named Ward**: the C2 named foe, its mark banner and the Warded shield bar (`planNamed`, `rollNamed`). The chance is still drawn first, so tiers 1 to 3 don't move.
- **Early Boil**: the Boil-over countdown on the boss plate (`boilAfter`), stacking with Loose Lid and Sand Glass.
- **Wide Circles**: foe-owned `hit` circles only (`addTelegraph`); soaks, blooms, hazards, Omen rings and a boss's own circles keep their size, so no boss's safe spots move.
- **Restless Packs / Long Lunges**: the FOE_AI lunge (`runLunge`). The cap of 2 at once and the 0.6 s red lane stay, so the floor stays readable on a phone.
- **Hard Casts**: `canStop` (the same check the cast bar, the F hint and the bots read), so the bar's colour is the tell.
- **Lean Clears**: the clear heal in `clearEncounter`; the Halls "Catch breath" rest is untouched, so the answer is to rest.

Rules apply where Omens do: every delve at that tier, solo, group and raid, but never the opening or a stress run. Co-op guests get `rules` with the snapshot (netsync ARRAYS).

### Shown

Under the tier row in the hub, one line: "Tier N adds *Rule*: what it does. Tip." and "Also: the earlier rules" by name (an Omen tier says "one more Omen"). Nothing below tier 3.

## Not in this pass: halving number growth

The roadmap also halves per-tier growth (about x1.10 health and x1.06 damage). That moves every place's unlock-tier tuning (`PLACE_HP`, the boss tables), the gear files the matrix plays (tools/heroes, heroes-r2) and the loot curve, so it needs the full matrix and its own thread. The rules here are measured on today's growth; when growth is halved, the rules are what keeps the top tiers hard.

## Grid (29 Nov 2026)

`tools/matrix.ts` fast subset: seeds 1-6, average skill, Halls maps, Omens rotating one week per seed, the five classes in each place at its unlock tier. "Before" is the branch without this change (old Omen count, no rules); "after" has the new Omen count and the tier's rules. The Kiln at tier 1 has no rules and doesn't move.

| Place | Class | Wins before -> after | Named s | Boss s |
|---|---|---|---|---|
| foundry (t4) | emberwright | 6/6 -> 6/6 | 23 -> 23 | 45 -> 44 |
| foundry (t4) | duskblade | 6/6 -> 6/6 | 26 -> 27 | 57 -> 51 |
| foundry (t4) | bulwark | 6/6 -> 6/6 | 21 -> 21 | 57 -> 46 |
| foundry (t4) | lumen | 6/6 -> 6/6 | 35 -> 42 | 52 -> 50 |
| foundry (t4) | slagbinder | 6/6 -> 6/6 | 10 -> 10 | 58 -> 56 |
| hammerdeep (t4) | emberwright | 6/6 -> 6/6 | 28 -> 28 | 17 -> 17 |
| hammerdeep (t4) | duskblade | 6/6 -> 6/6 | 27 -> 31 | 17 -> 17 |
| hammerdeep (t4) | bulwark | 6/6 -> 6/6 | 29 -> 30 | 19 -> 18 |
| hammerdeep (t4) | lumen | 6/6 -> 6/6 | 30 -> 32 | 19 -> 18 |
| hammerdeep (t4) | slagbinder | 6/6 -> 6/6 | 23 -> 27 | 15 -> 15 |
| glarewell (t7) | emberwright | 5/6 -> 6/6 | 20 -> 25 | 67 -> 62 |
| glarewell (t7) | duskblade | 6/6 -> 5/6 | 24 -> 26 | 73 -> 74 |
| glarewell (t7) | bulwark | 6/6 -> 6/6 | 16 -> 17 | 63 -> 81 |
| glarewell (t7) | lumen | 6/6 -> 6/6 | 35 -> 33 | 90 -> 82 |
| glarewell (t7) | slagbinder | 6/6 -> 6/6 | 11 -> 10 | 72 -> 62 |
| coldmarrow (t10) | emberwright | 6/6 -> 6/6 | 23 -> 23 | 49 -> 49 |
| coldmarrow (t10) | duskblade | 6/6 -> 6/6 | 22 -> 22 | 66 -> 55 |
| coldmarrow (t10) | bulwark | 6/6 -> 6/6 | 14 -> 15 | 51 -> 50 |
| coldmarrow (t10) | lumen | 5/6 -> 5/6 | 33 -> 34 | 55 -> 48 |
| coldmarrow (t10) | slagbinder | 5/6 -> 6/6 | 13 -> 14 | 49 -> 51 |
| wrackline (t13) | emberwright | 6/6 -> 6/6 | 20 -> 27 | 42 -> 49 |
| wrackline (t13) | duskblade | 6/6 -> 5/6 | 22 -> 24 | 63 -> 64 |
| wrackline (t13) | bulwark | 6/6 -> 6/6 | 24 -> 24 | 76 -> 78 |
| wrackline (t13) | lumen | 6/6 -> 6/6 | 36 -> 40 | 56 -> 61 |
| wrackline (t13) | slagbinder | 6/6 -> 6/6 | 14 -> 15 | 45 -> 50 |

- Wins outside the Kiln: 147 of 150 before, 147 of 150 after (the three misses move between cells, one each, inside 6-seed noise). No class falls under the 60% floor in any place.
- No median goes over a ceiling (trash 30, named 45, boss 90). The longest is the Lumen's named fight in the Foundry, 42 s (was 35 s): Named Hunt puts a named foe in every delve, so more of the slow named fights are counted.
- Fight-budget gate `CHECK=1`: **pass**.
- What this grid can't show: the bots at average skill win nearly every one of these runs, so it shows the rules break no budget and no floor, not how much harder the tiers feel. That is for the playtest panel and cold testers.

`tools/matrix.ts` takes `RULES=` (`tier`, `none` or ids) to force rules in a grid. Raw output: /mnt/project-files/horders/design/tier-rules/.

## Names

Plain English phrases (Steve's 21 Nov rule). Searched 29 Nov 2026 on warcraft.wiki.gg, wowpedia and wowhead: none of the eight is a page title there (the nearest hits were unrelated pages such as "Wild Hunt" and "Wey'nan's Ward"). Steve can veto any name; design then brings one searched alternative.
