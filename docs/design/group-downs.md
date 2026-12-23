# Being down in a group fight (batch 6 step 5, 15 Dec 2026)

Pillar 1 (a dungeon night in your pocket: roles, and a party that needs you). The batch 5 panel's veteran lay down about 30 s in the Pressworks with nothing to do, and the bots won anyway: "my death was nearly free".

## The rules (design calls, Steve may veto)
- **A boss-fight pick-up takes 4 s** (was 9 s), and the party gets **3 per boss fight** (was 1). Outside a boss fight it stays 3 s, no limit (`REVIVE_RULES`, sim/world.ts).
- **A bot goes for you first.** With Fill with bots, the rescuer is always a bot (never left waiting for the real hero to walk over), the nearest one not holding the boss. Only staying alive comes before it (a Glare, the Ebb, slag, the Summons, the Brimming and the like), plus its own Downstroke turn.
- **You see who is coming and when.** Down, the health bar reads "Cutwick: 4 s" (a bot on its way, walk plus pick-up), and the phone banner says "Stay put: Cutwick is on the way" (client/ui.ts, `rescuerOf` in sim/bot.ts).
- **The cost: the Downstroke goes round in turns** (`DOWN_TURNS`). Each plate is one hero's turn, fixed when it appears: the non-tank hero who had one longest ago (never first, then the nearest). Bots never take another hero's turn, so a turn nobody takes is a missed plate. A hero who lets their turn go by gets the next plate again ("Final notice"), and each miss in a row by them makes that plate hit everyone x1.3 harder if it is missed again (at most x2.9; it was x2, at most x16, until batch 17 step 2, fight-danger.md). A downed hero keeps their turn while the party has pick-ups, so a fall in the Pressworks costs a plate unless a bot gets you up in time. The HUD says whose turn it is: "Downstroke: your turn, stand under it!" / "Downstroke: Cutwick's turn, stay out".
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

**Raids, measured on top of batch 6 step 1 (PR #1243 merged into this branch locally; hero-t13 files, as step 1 used):**
| Raid | Lead | #1243 alone | #1243 + this PR |
|---|---|---|---|
| Crucible t8 | Lumen average | 6/8 | 6/8 |
| Crucible t8 | Lumen idle, down median | 22.7 s | 5.4 s |
| Strongroom t9 | Lumen average | 8/8 | 8/8 |
| Strongroom t9 | Lumen idle, down median | 24.1 s | 8.3 s |

On main alone the entry-tier raid bosses die in 14-28 s, so an idle lead never falls there; that is step 1's fix.

Gate: one cell moved. Hammerdeep t4 Emberwright seed 3 lost on main and now wins at 128 s after a pick-up, so the cell goes 5/6 -> 6/6 and its boss median 86 -> 95 s; baseline updated for that cell (the other five seeds are unchanged). Probe and outputs: project files horders/design/batch6-step5/.
