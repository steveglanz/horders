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
