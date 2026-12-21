# Fewer, bigger fights (21 Dec 2026)

Steve's 20 Dec playtest asked "Why are we killing anything in the dungeon? What does it get us?". On the decision card
(21 Dec) he picked **Fewer, bigger fights**: two harder rooms before the boss instead of four, each still a Spark and a
heal, so runs get shorter. The pick covers the whole game: the Kiln run (delve 2 on) went first, and every other place follows one at a time (roadmap.md batch F).

## What changed

- **The map** (`genKilnRun`, sim/halls.ts): R1 (A) and R3 (B) are gone. The entrance R0 is always Round and opens
  straight onto the fork, so the run is R0, the fork (R6 the hard door, R4 the easy door with its job), R5 the door guard,
  then the boss door. The chest side room hangs off R0. The walk is ~3,200-3,400 (checker `HALLS_GEN.runWalk` 2,800-3,800;
  other maps keep 3,600-5,600). Fork rooms still roll Round, Hall or Twin.
- **Bigger rooms:** the door guard brings an escort, the trash of a room the run no longer has (`KILN_ESCORT`: route[1]'s
  opener at size 1, trash health, standing 1.5x further out). The Kiln's visitors (V5) join that escort. The hard door is
  the named foe and the easy door the job room, as before.
- **A Spark at the entrance** (`KILN_RUN.startSparks` 1): the first fight is now the fork, a job room or a named foe, and a
  level 1 Emberwright died in 4 of 6 Break the seals rooms there. Each clear still gives one Spark and a 30% heal, so a hero
  reaches the boss at level 4 (was 5).
- **Boss shares** (sim/world.ts): Emberwright `KILN_SOLO` 0.36 -> 0.45, Bulwark t3 0.8 -> 0.95; ease-in Emberwright
  `KILN_EASE_IN` 0.5 -> 0.6, `KILN_EASE_IN_HIT` 1.3 -> 1.1.
- **Bots:** in Break the seals, a bot closes a Wall Crack before running seal to seal (unless a Ward is late). Fork Twin
  rooms ring their seals round the pack's half (`sealSpots(..., half)`): a seal in the far half left bots stuck for minutes.
  Both also happened on main (Slagbinder seeds 128 and 196 took 218-248 s in the seal room).

## Measured (geared heroes, average skill, Omens rotated, seeds 1-12; tools in project files horders/design/fewer-fights-21dec/)

Median seconds from the start to the boss, main -> this change:

| Class | t1 | t2 | t3 |
|---|---|---|---|
| Bulwark | 80 -> 63 | 87 -> 72 | 97 -> 79 |
| Duskblade | 78 -> 63 | 85 -> 72 | 86 -> 69 |
| Emberwright | 99 -> 67 | 115 -> 80 | 114 -> 84 |
| Lumen | 92 -> 71 | 107 -> 77 | 128 -> 95 |
| Slagbinder | 80 -> 59 | 82 -> 62 | 97 -> 63 |

Wins t1-3 (all classes, 180 runs): main 170, this change 167 (Bulwark t3 on 36 seeds 33, main 34). Boss fights stay
inside 60-90 s apart from Emberwright t2 (98 s, main 98 s too). Ease-in delves (no gear, delves 2-3): every class 15-16 of
16. `CHECK=1 PLACES=kiln tools/matrix.ts`: gate pass. Never-lose Kiln boss kill: pass.

## F1: the Foundry (batch F, 21 Dec 2026)

- **The map** (`genOnce` in sim/halls.ts, for every place in `TWO_FIGHTS`, now `['foundry']`): R1 (A) and R6 (C) are
  gone. The walk is R0, R3 (B, the trash room with the place's job) and R5 (E, the door guard), then the boss door. The
  side rooms stay optional: S hangs off R0, D stays off R3. The walk is 2,700-3,850 (checker `HALLS_GEN.twoWalk`
  2,600-4,000; the full map keeps 3,600-5,600), and the first roll passes on every seed tried (1-300).
- **Bigger fights:** the door guard brings route[0]'s trash (the dropped A) as an escort, as the Kiln's does
  (`KILN_ESCORT`), and the place's visitors (V5) join B's room or that escort. B stays the trash job room at every tier: on
  a two-fight map the tier 4+ named gate does not move onto the path (H4a), it stays in the optional side room S. The
  named C is gone from the run (the hard fight is the door guard and its escort).
- **A Spark at the entrance** (`KILN_RUN.startSparks`), on any two-fight map (`twoFightMap`): a hero meets the boss at level
  4, not 5.
- **Boss shares** (`MAELRA_SOLO`, sim/world.ts, now one share or one per tier): Emberwright 0.85 -> 1.35/1.28/1.23/1.19/0.95
  at t2-6 (her fight had grown to 94-145 s), Slagbinder t2/t5/t6 1.5/1.45/1.15 (116/116/92 s), Lumen t3/t5/t6
  1.3/1.1/1.2 (108/91/95 s), Bulwark t3/t4 1.1/1.2 (the fast gate's t4 cell read 95 s).
- **Shared for F2-F4:** a place joins by adding its id to `TWO_FIGHTS` (tests/twofights.test.ts loops over the list).
  halls.test.ts and kilntrash.test.ts empty `TWO_FIGHTS` while they run, so they keep testing the full map the group
  dungeons still roll.

Measured (geared heroes, average skill, Omens rotated, seeds 1-12; probe project files horders/design/fewer-fights-21dec/foundry/frun.ts).
Median seconds from the start to the boss, main -> this change, then the boss fight with the retune:

| Class | t2 | t3 | t4 | t5 | t6 | boss fight t2-6 |
|---|---|---|---|---|---|---|
| Bulwark | 82 -> 57 | 92 -> 59 | 104 -> 58 | 106 -> 61 | 98 -> 57 | 63 / 77 / 65 / 73 / 77 |
| Duskblade | 91 -> 57 | 87 -> 59 | 103 -> 61 | 112 -> 65 | 115 -> 61 | 77 / 79 / 82 / 85 / 82 |
| Emberwright | 100 -> 76 | 102 -> 66 | 107 -> 69 | 105 -> 69 | 123 -> 83 | 69 / 70 / 66 / 87 / 67 |
| Lumen | 101 -> 76 | 105 -> 82 | 116 -> 78 | 121 -> 82 | 138 -> 90 | 78 / 72 / 85 / 80 / 73 |
| Slagbinder | 89 -> 63 | 90 -> 64 | 96 -> 62 | 98 -> 65 | 98 -> 61 | 68 / 84 / 87 / 73 / 80 |

Wins t2-6 (all classes, 300 runs): main 285, this change 289 (no class more than 2 under main). `CHECK=1 PLACES=foundry
tools/matrix.ts`: the t4 Lumen and Slagbinder boss cells (85 and 79 s, inside 60-90) ran over 20% slower than the old
baseline (67 and 62 s: the hero now meets her a level lower), so the Foundry's baseline cells were refreshed with
`UPDATE=1 PLACES=foundry` (only the Foundry's five cells changed; door-guard fight 20-34 s, was 12-21 s; whole delve
129-156 s, was 154-184 s); gate pass.
