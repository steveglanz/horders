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
| Omens (round HUD icons) | First fight with the Omen row showing | "The round icons up top are this delve's Omens: extra rules for this run. Tap one to read it." |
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
- The run HUD's level badge: fix 7b.
- Other words testers named once (Gear score beyond the iLvl line, Salvage, Mythic, Trinket, Refire, Grit, Brood,
  Warded, Par): not on the 7f list; the step 8 re-check panel says whether any still stops a player.
