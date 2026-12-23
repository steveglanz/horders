# Fill with bots (21 Nov 2026)

**Steve's call (21 Nov 2026):** "Fill with bots might be ok but I'm concerned they will make it too easy to farm/win." This is the version with guardrails against that.

## What it does
A hero with no online party can pick a group dungeon (the Hammerdeep or the Ashvents) and press **Fill with bots** on the delve screen. Bots fill the party up to 4: a tank (Bulwark) and a healer (Lumen) first if the hero is neither, then damage (Duskblade, then Emberwright). A Slagbinder's role comes from its stance, as in `roleOf`. The bots are the same party bots the balance tables use (`botInput`, full skill). Code: `sim/content/botfill.ts`, plus `fillParty()` in `client/hub.ts` and the `fill` block in `client/main.ts`.

## The guardrails
1. **Bots are weaker than real players.** Each bot wears stand-in gear: copies of the player's own equipped items at **80% of their stats** (`BOT_FILL.gearScale`). The copies have no Mythic, no class weapon effect and no set tag. So a bot is never better geared than you, and it never gets Deepguard or Ventwalker bonuses.
2. **No bots in the raid or the Pressworks.** In the Pressworks, taking turns is the whole fight and bots never miss a turn, so a bot fill won as often as a real party (group-dungeons.md, the Pressworks).
   **The raid:** The Crucible needs four real heroes (`botFillBlocker`). The raid's hits count triple toward the world boss, and the raid is the social goal at the top of the game.
3. **A bot-filled run pays less per minute than the best solo dungeon** (see Loot per minute). It also gets no extra group item from the boss.
   **Per run:** Every hero in a group dungeon normally gets a second Rare-or-better boss item. A bot-filled party doesn't (`WorldOptions.fillBots`). Everything else is unchanged: the normal boss item (and the first-clear Epic), set drops, XP, the tier ladder and season marks. The hero still has a reason to play, but a real party pays better.

Bot skill was tried as the knob first and rejected, because it barely changes anything. With a Bulwark player at tier 8, bots at skill 1, 0.7 and 0.5 won 18, 19 and 19 of 40 in the Hammerdeep, and 36, 35 and 32 of 40 in the Crucible.

## Loot per minute (21 Nov 2026, after QA's farming check)
QA found that bot fills were the fastest loot farm, even though each run paid like a solo one. A bot fill clears a group dungeon in about 4.2 to 4.8 minutes, against 5.1 to 7.1 for a solo dungeon, and drops as many or more items. Per minute, that beat every solo dungeon by 1.3 to 2.7 times. The win-rate tables didn't show it.

**Fix:** a bot-filled run keeps only **40% of its in-run drops** (`BOT_FILL.lootShare`). That covers clear bags, elite and named drops, and quest items. Boss items and the end chest aren't thinned. The thinning uses its own dice (`fillKeeps` in `sim/world.ts`), so the fight plays out the same.

**Measured** with the new `tools/lootrate.ts`: tools/heroes hero files, no Omens, seeds 1 to 20. Items per minute / Rare or better per minute:

| Tier 6 (hero-t6) | Best solo (the Kiln) | Hammerdeep + bots, before | Hammerdeep + bots, now | Ashvents + bots, before | Ashvents + bots, now |
|---|---|---|---|---|---|
| Bulwark | 1.74 / 0.82 | 2.46 / 0.98 | 1.20 / 0.55 | 1.90 / 0.89 | 1.09 / 0.54 |
| Emberwright | 1.36 / 0.62 | 2.22 / 1.03 | 1.11 / 0.47 | 1.88 / 0.96 | 0.97 / 0.49 |
| Lumen | 1.36 / 0.64 | 2.28 / 0.93 | 1.10 / 0.53 | 2.04 / 1.13 | 1.02 / 0.53 |

| Tier 8 (hero-t8), now | Best solo (the Kiln) | Hammerdeep + bots | Ashvents + bots |
|---|---|---|---|
| Bulwark | 1.71 / 0.74 | 0.99 / 0.40 | 0.84 / 0.40 |
| Lumen | 1.32 / 0.65 | 0.95 / 0.44 | 0.63 / 0.35 |

Every bot-fill cell is now below the best solo dungeon in both items and Rare or better per minute: at most 82% of it in items (Lumen, Hammerdeep tier 6) and at most 86% in Rare or better (Bulwark, Hammerdeep tier 6). The other solo dungeons (the Foundry and the Glarewell) pay 0.89 to 1.16 items a minute, so a bot fill now sits about level with them. That's the intent: bots let a solo hero play the group dungeons without beating the best solo farm. A real party still gets its full drops and the extra group boss item.

## Measured
I used `tools/botfill.ts`: one player hero with its own heroes-r2 file, plus the bots `fillClasses` picks, in stand-in gear, all at skill 1. The "real party" column is `tools/group.ts`: Bulwark, Lumen, Duskblade and Emberwright, each in its own heroes-r2 file. Seeds 1 to 80, main 9c9d11b. Wins out of 80:

| | Real party | Bulwark + bots | Lumen + bots | Duskblade + bots | Emberwright + bots |
|---|---|---|---|---|---|
| Hammerdeep tier 6 (hero-t6-0) | 75 | 67 | 78 | 59 | 75 |
| Hammerdeep tier 8 (hero-t8-0) | 43 | 30 | 16 | 25 | 36 |
| Ashvents tier 6 (hero-t6-0) | 70 | 71 | 72 | 57 | 71 |
| Ashvents tier 8 (hero-t8-0) | 50 | 31 | 22 | 47 | 44 |

The real-party cells come from skills (docs/skills.md, on main 4dd9163), except the Ashvents tier 6, which I ran myself on main 9c9d11b.

- **Tier 8**, where the group dungeons are a challenge: every bot-filled party wins less than the real party, by 3 to 28 wins of 80. On average a bot fill wins 27 against 43 in the Hammerdeep, and 36 against 50 in the Ashvents.
- **Tier 6**, where everyone wins: bot fills sit near the real party. Two cells are 1 to 3 wins above it, within the ±5 noise of an 80-seed cell. Nothing there is worth farming, because the loot is a tier 6 solo run's.
- **A Lumen player does worst with bots,** because a Lumen bot's heals carry a party and a Lumen player's damage doesn't. That's the wanted direction: playing the healer yourself is the reason to find a real party.

**The raid, before it was ruled out (40 seeds, tier 8, hero-t8-0).** The real party (own gear) won 26 of 40.

| Bot gear | Bulwark + bots | Lumen + bots | Duskblade + bots | Emberwright + bots |
|---|---|---|---|---|
| 100% | 36 | 18 | | 37 |
| 80% | 21 | 19 | 30 | 35 |
| 60% | 8 | | | |

Bots made the raid as easy as 37 of 40 (93%), above the 70% ceiling, and how easy depended heavily on the player's class. No single gear scale fixes that.

**The 80% gear scale.** At 100%, bot fills in the Hammerdeep at tier 8 won 18 (Bulwark) and 30 (Emberwright) of 40, against the real party's 21.5. At 80%, they won 16 and 16, below it in every class.

## The Strongroom takes bots (top ten step 12, 11 Dec 2026)
The launch raid, the Strongroom, now takes bots (`BOT_FILL.raids`, `botFillBlocker`); the Crucible, the Smeltery and the Flue still needed four real heroes, and so did the Pressworks (all of them take bots since batch 5 step 3, below). Same guardrails as the group dungeons (80% stand-in gear, 40% of in-run drops, no extra group boss item), plus one more: **a bot-filled raid counts once toward the world boss, never triple**, even in its boss's week (`raidCountsTriple(dungeon, boss, bots)`; the end card says why). A bot-filled Hammerdeep or Ashvents still counts triple, as before.

**One tap.** Fill with bots is on by default for a hero alone (the hub's `fillBots`), so a party place starts with its bot party when you press Start; the chip turns it off. It sits above the invite line. The host of an online party still opts in (`hostFill`), so real guests don't lose drops to bots they didn't ask for.

**Measured** (probe /mnt/project-files/horders/design/raid-bots/raidfill.ts: average skill `reactBot` like tools/matrix.ts, the client's bot party = `fillClasses` + `standInGear` + `botTree`, rotating Omens, Strongroom tier 9, seeds 1-20). Wins out of 20, then the main hero's items / Rare or better per minute:

| Gear (tools/heroes/matrix) | Real party | Bulwark + bots | Cutwick + bots | Emberwright + bots | Lumen + bots | Slagbinder + bots |
|---|---|---|---|---|---|---|
| hero-t6 (the 28 Nov raid reference) | 11 · 1.69 / 0.44 | 7 · 0.72 / 0.20 | 10 · 0.78 / 0.32 | 14 · 0.84 / 0.35 | 10 · 0.69 / 0.24 | 15 · 0.92 / 0.37 |
| hero-t10 | 20 · 3.03 / 1.11 | 20 · 1.83 / 0.79 | 20 · 1.67 / 0.67 | 20 · 1.44 / 0.63 | 20 · 1.55 / 0.52 | 20 · 1.65 / 0.65 |

Best solo place at tier 9, hero-t10, same probe: the Kiln Bulwark 4.15 / 1.40, Lumen 2.35 / 0.76; the Glarewell Bulwark 3.64 / 1.11.

- At the raid's reference gear the bot fills win 35-75% (average 56%) against the real party's 55%, about the 40-70% band. The Bulwark (35%) and the Slagbinder (75%) sit one noise step outside it; as on 21 Nov, the player's class moves it most.
- With tier-10 gear everyone wins every run, the real party too: that is the raid's own tuning at that gear, not the bots.
- Loot per minute: every bot-filled cell is under the best solo place in items and in Rare or better (at most 57% of the Kiln's items for the Bulwark), so the raid with bots is not a farm.

## Bots fill every raid and the Pressworks (batch 5 step 3, 15 Dec 2026)
Batch 4 step 6c opened the Pressworks (level 12) and the raids (levels 15-18) by hero level, so a solo hero met doors they couldn't walk through. Now every group place takes bots: `BOT_FILL.raids` lists all four raids, and the Pressworks' "Taking turns needs real heroes" is gone. The guardrails are the same as the Strongroom's: 80% stand-in gear, 40% of in-run drops, no extra group boss item, and a bot-filled raid counts once toward the world boss, never triple (`raidCountsTriple`). The 21 Nov reason for leaving the Pressworks out ("a bot fill wins as often as a real party") was a win-rate guardrail; the loot guardrails above now carry it, as they do in the Strongroom.

The bots already knew each place's must-do (sim/bot.ts): the Crucible's cooling islands, the Craw in the Strongroom, the Colossus's open back, passing the Regent's Decree, and Downstroke turns in the Pressworks. No new bot code.

**Tier 15.** A hero holds tier 15 when these doors open (step 6d's 5-hour run). There the raid bosses died in 16-46 s and the Strongroom won 39 of 40, while the Pressworks' Cousin Stamp wiped the bot party (7 of 40). Each gets a tier-15 `ENTRY_BOSS` share (sim/world.ts): more boss health with softer hits for the raids, less of both for the Pressworks.

Measured with an average-skill lead (`reactBot` like tools/matrix.ts) plus the client's bot party (`fillClasses`, `standInGear`, `botTree`), tools/heroes/matrix hero-t13, rotating Omens, seeds 1-8. Wins of 8 by lead class, then the boss fight's length in won runs:

| Tier 15 | Bulwark | Cutwick | Emberwright | Lumen | Slagbinder | Total, before | Boss s, before -> after |
|---|---|---|---|---|---|---|---|
| Crucible | 3 | 6 | 7 | 5 | 2 | 23/40 (31) | 20-46 -> 48-84 |
| Strongroom | 4 | 6 | 7 | 7 | 4 | 28/40 (39) | 16-46 -> 50-101 |
| Smeltery | 3 | 5 | 6 | 3 | 3 | 20/40 (19) | 30-60 -> 55-80 |
| Flue | 3 | 5 | 6 | 5 | 3 | 22/40 (28) | 23-63 -> 55-154 |
| Pressworks | 4 | 7 | 7 | 5 | 6 | 29/40 (7) | 78-177 -> 41-220 |

- Every place sits at 50-73% overall. The Bulwark and Slagbinder leads sit lower (2-4 of 8): their hero-t13 files are the weakest (gear score 22 and 24, levels 13 and 14, against 27-28 and 16-19 for the others), and the bots copy the lead's gear and level. The 5-hour hero had gear score 30-32 at levels 16-18, so those cells are a low bound. 8 seeds swing about 1-2 wins a cell.
- Loot per minute stays under the best solo place: the best bot-filled cell paid 1.15 items and 0.75 Rare or better a minute (Crucible, Cutwick), against the Kiln at tier 15 (same probe, solo) 1.97-2.59 and 1.03-1.48.
- Boss length: the 60-90 s boss budget (fight-budgets.md) and the whole raid run 2.5-5 min. The Pressworks boss runs long on some seeds (its Downstroke turns).
- Only tier 15 is tuned. At tiers 13-14 the bosses are still short; a hero meets these doors at 15.

## Real parties pay more (21 Nov 2026)
- **The party quest** (weekly-quests.md) pays 1.5 times a normal weekly quest for 2 group wins with another real hero. Bot fills don't count toward it, so a real party now pays more than bots in two ways: the group boss item and this quest.
- **The `?botparty=` loophole is closed.** That URL switch (for tools/partyperf.cjs) built a bot party without marking it as bots, so it got full drops and the group boss item. It now sets `fillBots`, so it gets the same limits as Fill with bots.

## Open
- The bots' ally names show as "Lumen (bot)" and so on.
- Online co-op (V7, 21 Nov 2026): the host of a party of 2 or 3 can Fill with bots up to 4. The bots join after the real guests, wear the host's stand-in gear, and the host runs them; guests see them through the snapshots. The run keeps `fillLootShare(bots)` of its in-run drops: 3 bots 40%, 2 bots 60%, 1 bot 80% (`1 - (1 - lootShare) × bots / 3`). Check: `tools/coopbotscheck.cjs`.

**Measured (game design, 21 Nov 2026), on #270's head.** The main hero's loot per minute in a party of 4, where the first N heroes are real (each in its own heroes-r2 file) and the rest are bots in stand-in copies of the main hero's gear. All are bot-driven at full skill, seeds 1 to 20, no Omens. Items per minute / Rare or better per minute:

| | 4 real | 3 real + 1 bot | 2 real + 2 bots | 1 real + 3 bots (solo fill) |
|---|---|---|---|---|
| Hammerdeep tier 6 (hero-t6-0) | 2.64 / 1.20 | 1.95 / 0.85 | 1.55 / 0.65 | 1.22 / 0.63 |
| Ashvents tier 6 (hero-t6-0) | 2.16 / 1.25 | 1.59 / 0.77 | 1.24 / 0.65 | 0.93 / 0.43 |
| Hammerdeep tier 8 (hero-t8-0) | 1.94 / 1.03 | 1.39 / 0.62 | 1.04 / 0.46 | 0.66 / 0.22 |

Every row steps down as bots replace real heroes, so each real player added pays more, and a mixed party never out-farms a full real one. The full real party is also the only one that gets the extra group boss item. Wins at tier 8 (of 20): 10, 6, 9 and 4. The 6 for "3 real + 1 bot" against 9 for "2 + 2" is within the noise of 20 seeds. A 3 real + 1 bot party out-farms the best solo dungeon (Hammerdeep 1.95 items a minute against the Kiln's 1.74 in the table above, though that used the tools/heroes files). That's intended, because three of the four are real people.

## With skills' party cards (#241)
Party cards let bots draft party-only cards too, so I re-measured tier 8 on #241's head (7dcf076), with the same seeds and heroes. The real-party numbers are skills' measurements on #241.

| Tier 8, of 80 | Real party | Bulwark + bots | Lumen + bots | Duskblade + bots | Emberwright + bots |
|---|---|---|---|---|---|
| Hammerdeep | 42 | 34 | 12 | 25 | 30 |
| Ashvents | 53 | 37 | 16 | 49 | 47 |

Every bot-filled party still wins less than a real party.

## Bot pings (top ten step 12 part 2, 11 Dec 2026)
A bot shows a small badge when it does a party job, so a solo player can read their stand-ins without words (client/botpings.ts):

| Ping | When | Look |
|---|---|---|
| Interrupt | its Player.interrupts goes up (a Kick or Quench landed) | blue ring split by a strike (the Spellsnuffer mark) |
| Taunt | a foe's threat table is newly forced onto it (sim/threat.ts taunt: Charge, Called Out, Gather, Clout, Anvil kick) | orange shield with a "!" |
| Heal | its Player.healsGiven goes up (World.healAllies landed on someone else; new counter, no gameplay effect) | green plus with rays |
| Low health | under 30% health, alive (stays and pulses until healed) | red cracked heart |

One ping per bot at a time, 1.4 s; an interrupt beats a taunt beats a heal. The same bot shows a taunt at most every 4 s and a heal every 5 s (Charge taunts every foe it hits, and a Lumen heals every second or two). Only Fill with bots stand-ins get pings, never real heroes. 2D: an image over the bot's name. 3D: drawn on the label overlay canvas beside the bot's shoulder, sized off the hero's height on screen (no three.js draws, renderer.ts untouched). Measured over 3 Hammerdeep t4 bot runs (160-206 s each): taunts 9-21, heals 7-16, kicks 7-10 per run, about one ping every 4 s for the party.

## Bots have names (batch 18 step 6, 23 Dec 2026)
A bot is one of the Wick folk (world.md), the same person for a class every time: Brenna (Bulwark), Edda (Lumen), Pell (Cutwick), Tam (Emberwright), Ossie (Slagbinder); Abe, Nell, Ruth, Wyn and Mags stand in when a party needs two of a class. `BOT_NAMES` / `botNames` in sim/content/botfill.ts. The bot mark stays on the class tile and by the name over the hero, the Group tab's seat says "Bot · Bulwark, tank", and the sheet after a delve says Bot. The name itself still ends in "(bot)" in the sim. Open to Steve's veto.
