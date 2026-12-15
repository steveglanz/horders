# Being down in a group fight (batch 6 step 5, 15 Dec 2026)

Pillar 1 (a dungeon night in your pocket: roles, and a party that needs you). The batch 5 panel's veteran lay down about 30 s in the Pressworks with nothing to do, and the bots won anyway: "my death was nearly free".

## The rules (design calls, Steve may veto)
- **A boss-fight pick-up takes 4 s** (was 9 s), and the party gets **3 per boss fight** (was 1). Outside a boss fight it stays 3 s, no limit (`REVIVE_RULES`, sim/world.ts).
- **A bot goes for you first.** With Fill with bots, the rescuer is always a bot (never left waiting for the real hero to walk over), the nearest one not holding the boss. Only staying alive comes before it (a Glare, the Ebb, slag, the Summons, the Brimming and the like), plus its own Downstroke turn.
- **You see who is coming and when.** Down, the health bar reads "Cutwick: 4 s" (a bot on its way, walk plus pick-up), and the phone banner says "Stay put: Cutwick is on the way" (client/ui.ts, `rescuerOf` in sim/bot.ts).
- **The cost: the Downstroke goes round in turns** (`DOWN_TURNS`). Each plate is one hero's turn, fixed when it appears: the non-tank hero who had one longest ago (never first, then the nearest). Bots never take another hero's turn, so a turn nobody takes is a missed plate. A hero who lets their turn go by gets the next plate again ("Final notice"), and each miss in a row by them doubles what that plate does to everyone if it is missed again (at most x16). A downed hero keeps their turn while the party has pick-ups, so a fall in the Pressworks costs a plate unless a bot gets you up in time. The HUD says whose turn it is: "Downstroke: your turn, stand under it!" / "Downstroke: Cutwick's turn, stay out".
- Bot fix found on the way: Cousin Stamp's Afterstroke rings (Fury, from 80%) reused the plate's own slot as it landed, so a taken Downstroke also hit the whole party as a miss.

Why this cost: it is the smallest change that makes the Pressworks' "take turns" true for the player. Raids have no turn move yet; there, a fall costs a pick-up (3 a fight) and 4 s of a bot's time.

## Measured (8 seeds, Fill with bots, average-skill lead, hero-t10 files, Pressworks t10)
| Lead | main wins | now wins | Lead's down time (median) |
|---|---|---|---|
| Lumen, average | 6/8 | 6/8 | |
| Lumen, idle at the boss | 5/8 | 4/8 | 23.7 s -> 5.6 s |
| Lumen, skips every Downstroke | 6/8 | 2/8 | |
| Cutwick, average | 4/8 | 6/8 | |
| Cutwick, skips every Downstroke | 4/8 | 1/8 | |
| Cutwick, idle at the boss | | 0/8 | 5.3 s |

Raids at their entry tier (Crucible t8, Strongroom t9) end in 14-28 s on main, too short for an idle lead to fall (batch 6 step 1 lengthens them). With step 1-like boss rows as a stand-in (`ENTRY_BOSS` crucible 8 hp 3 hit 0.55, hoard 9 hp 3 hit 0.6): Crucible idle Lumen down 13.0 s -> 7.2 s, average lead 8/8 both; Strongroom 8/8 both, one fall.

Gate: one cell moved. Hammerdeep t4 Emberwright seed 3 lost on main and now wins at 128 s after a pick-up, so the cell goes 5/6 -> 6/6 and its boss median 86 -> 95 s; baseline updated for that cell (the other five seeds are unchanged). Probe and outputs: project files horders/design/batch6-step5/.
