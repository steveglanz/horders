# First-sight lines (batch 14 fix 7f, 18 Dec 2026)

The all-8 panel (playtesters/reports/2026-12-18-batch14, issue 6) met these words with no line the first time they
showed: Heat's bare number, Temper, iLvl, Spark before the first card, Omens and their HUD icons, the Planted and
Shielded chips, "Stops cast", Tier. Each now gets **one plain line the first time it shows**. Several already had
hold-to-read tips; testers didn't hold them, so these lines come unasked, once.

**Words open to Steve's veto.** Change a line in the file named; the check is `tools/firstsightshots.cjs`.

## In a fight (the coach line, once per browser: `client/coach.ts` WORD_LINES)

| Word | When it shows | Line |
|---|---|---|
| Heat (the resource bar's number) | First fight outside the opening with 10+ in the bar | "Your skills cost Heat. The number is how much you have, up to 100. From 80, your fire hits twice as hard." (other classes name their own bar and drop the last sentence) |
| "Stops cast" / "Stuns" (the F tile) | First foe cast it could stop, outside the opening | ""Stops cast": tap Quench while a foe's blue bar fills, and its move never lands." Lumen and Slagbinder: ""Stuns": tap X to stun a foe. A stun also stops its blue cast bar." |
| Omens (the HUD chip) | First fight with the Omen chip showing (Omens, or only the floor's rule) | "The chip under your health holds this delve's extra rules. Tap it to read them." (batch 15 step 13e; was "The round icons up top are this delve's Omens...", but since step 3 it is one chip and it can hold only the floor's rule: the kid's "clock icon") |
| Shielded (chip) | First time it shows (after a roll, Blink and some Sparks) | "Shielded: while it shows, most hits can't hurt you." |
| Planted (chip, Wrackrider set) | First time it shows | "Planted: you stood still, so your Wrackrider set cuts the damage you take. It ends 1 s after you move." |

The opening keeps its own lines (it already says what Heat and Quench are); these come after it. One line at a time,
after the older tips (red, gold, plant, Parry, no interrupter), 6 s each.

## Off a fight (once per hero, `hero.tipsSeen`; text in `sim/content/help.ts` FIRST_SIGHT)

| Word | Where | Line |
|---|---|---|
| Spark (before the first card) | The first draft a hero sees that isn't the opening's (a save from before it, a skipped opening), lit where the hold hint goes | "Sparks are power-ups for this delve. Pick one. Hold a card to read more about it." (the opening's own first draft already says it; it marks the word seen) |
| iLvl and gear score | Over the first loot rows on an end screen, lit | "iLvl is item level: the higher, the stronger. Your gear score is the average iLvl of what you wear." |
| Temper (and the Forge's numbers) | Under the first item opened in the Bags, lit in place of the grey line; the costs also wear a small ember | "The numbers on the buttons are embers. Upgrade raises the item's iLvl. Temper rerolls its weakest bonus stat." |
| Tier | The Delve sheet's Difficulty line (always; it is the row's own line) | "Tier is how hard a place is: higher tiers, tougher foes and better loot." then "Win your top tier to open the next." (or, at tier 1, "Beat the Kiln Mother to unlock tier 2 and the Drowned Foundry.") |

## Not here
- The run HUD's level badge: fix 7b, then batch 16 step 5a ("Run Lv" over the number, fills with XP; "Run level" on the
  draft header, "Run Lv" on the end screen tile; the first draft says "Run level 2: a Spark"; `tools/levelbadgecheck.cjs`).
- Other words testers named once (Gear score beyond the iLvl line, Salvage, Mythic, Trinket, Refire, Grit, Brood,
  Warded, Par): not on the 7f list; the step 8 re-check panel says whether any still stops a player.

## Batch 15 step 13e (panel 19 Dec 2026, W2): one pass over the words the six testers named

Each word the panel met with no explanation, and what was done. Words open to Steve's veto. Check:
`node tools/wordshots.cjs <hero.json> <out>` (frame, heat, Bags, world boss card at 320x568 and 430x932) and
`tools/coopcheck.cjs` (party count); `tests/words-13e.test.ts`.

| Word (testers) | Done | Now reads |
|---|---|---|
| Heat (5) | Word change on the bar: "fuels skills" said what it is for, not what the number is | "HEAT skills spend it 40"; Overheat "fire hits ×2!" (was "double damage!"); the coach's first-sight line unchanged |
| CHARGER / CASTER / BRUTE on the foe frame (new player, kid) | The job word becomes what the foe does and the answer (`JOB_LINE`, sim/content/help.ts; the sim's `title` stays the job) | Charger "Charges: step aside", Brute "Big hits: keep clear", Caster "Casts: stop its blue bar", Spitter "Hits from afar: keep moving", Mender "Heals foes: break it first", Swarm "Comes in numbers", Bomber "Bursts: lead it away", Shielder "Shield in front: go round". Titles that already say what to do ("Break it first") stay |
| The clock icon under health (kid) | It is the Omen chip holding only the floor's rule (Stone Floor). The first-sight line now names the chip and fits a chip with no Omen | see the Omens row above |
| Relic (kid: "Relic: Kiln Wash") | The short line says where a Relic comes from | "New door guard Relic: Kiln Wash" (Home card and short end screen; the long line already said "It can now be offered when a door guard falls") |
| iLvl, Gear score (new player, kid, min-maxer) | A lit first-sight line under the Bags' Equipped row the first time a hero opens the Bags (phones), until the Bags close (`FIRST_SIGHT.bags`) | "Gear score is the average iLvl of what you wear: the higher, the stronger." |
| Item tile icons (min-maxer: house, wave, shield) | They are set marks: the same Bags line adds a sentence when a tile carries one; a tile's spoken label names the set | "The small mark in a tile's corner is a set: wear 2 or 3 pieces of one set for its bonus." |
| Grit ×1 (min-maxer) | The short end screen line says what it adds (the hub and More lines already did) | "Grit ×1: +5% damage and health" (was "+5% on your next try") |
| Temper (new player, kid) | Reason: the Forge sheet's lit first-sight line already says it ("Temper rerolls its weakest bonus stat"); the new player found it there. No change | |
| "Walk in" by a foe at a room door (survivors fan) | Word change: the tag on a sealed room's grate while your party (bots or friends) fights inside | "Join your party" |
| "1 of 4" with 3 bots (co-op duo) | The host's count takes the bots that fill seats in this delve | "4 of 4 (3 bots)"; "1 of 4" in a solo place |
| "World boss −4,000" in red (small phone) | It is what your delve took off the boss, not a loss: says so, in gold | "You hit 4,000" |
| A foe named on the loss screen, never seen named (Spout, Kindled Dead) | The blow says what kind of foe it was, or that it was an Omen (only when the line still fits one 320 px line, else the name alone); an Omen's blow teaches its rule as the loss lesson | "Felled by Spout, a ranged foe"; "Felled by Kindled Dead (an Omen)" + lesson "Kindled Dead: Tough foes (gold or blue health bar) leave a fire circle where they die. Step away after a kill." |

Not chosen: making the Heat bar a button that shows the coach's line (the word change is smaller), and renaming iLvl
or Gear score (they show on every item tile and sheet; one line is smaller than a rename).
