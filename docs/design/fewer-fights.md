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

## F2: the Glarewell (batch F, 21 Dec 2026)

- **The map:** the Glarewell joins `TWO_FIGHTS` (F1's shared shape): R0, R3 (B, the trash room with its job), R5 (E, the
  door guard and its escort), then the Lens Mother. The named fight C and the trash room A are gone from the run.
- **Per-place tuning** (`TWO_FIGHT_TUNE`, sim/halls.ts; the Foundry uses none of it). Each one fixed a measured loss:
  - `sparks: 2` at the entrance (not 1): with one, a hero met the Lens Mother at level 4 and her fight ran 99-129 s for
    the Emberwright and Slagbinder; with two the levels at the door guard (4) and the boss (5) are main's.
  - `visitB`: the visitors join B, never the door guard's escort. With them in the escort the guard was 11 foes (Lens and
    four Shades, the escort, two visitors) and a Duskblade died there in 6 of 12 runs at t12.
  - `escortSkip: ['lampeye']`: an escort Lampeye stood behind the Lens and Shades and its Searing Look hit a melee hero for
    ~200 (40% of their health) a cast, while they couldn't reach it.
  - `heal: 0.6`: a room clear gives back 60% of max health, not 30%. With no room between B and the door guard, a melee hero
    walked into the guard at about half health (main: full, after A and C).
  - `guardRare`: the door guard pays one extra roll on the rare loot table (as the Kiln's hard door does). On main the
    named fight on the path (C, and B from tier 4) dropped gear mid-run; without it the Duskblade lost the boss on seeds it
    won on main (gate cell 11/24 -> 15/24 with this).
- **Boss shares:** unchanged (2 Sparks keep the boss level at 5).

Measured (geared heroes, average skill, Omens rotated, seeds 1-12; probe project files
horders/design/fewer-fights-21dec/glarewell/gwrun.ts). Median seconds from the start to the boss, main -> this change:

| Class | t3 | t7 | t12 | boss fight t3 / t7 / t12 |
|---|---|---|---|---|
| Bulwark | 73 -> 44 | 88 -> 53 | 97 -> 58 | 61 / 65 / 65 |
| Duskblade | 64 -> 40 | 89 -> 57 | 93 -> 66 | 72 / 71 / 70 |
| Emberwright | 89 -> 69 | 116 -> 69 | 116 -> 74 | 71 / 106 (main 117) / 88 |
| Lumen | 86 -> 74 | 118 -> 88 | 135 -> 106 | 92 / 83 / 88 |
| Slagbinder | 74 -> 54 | 85 -> 51 | 90 -> 57 | 82 / 71 / 80 |

Wins t3/7/12 (all classes, 180 runs): main 171, this change 171 (Duskblade 24 vs 28, Emberwright 32 vs 30, Lumen 35 vs 35).
`PLACES=glarewell SEEDS=1-24 tools/matrix.ts` (the gate cell, t7): wins main 99/120, this change 104/120 (Emberwright
13 -> 20, Lumen 18 -> 24, Duskblade 21 -> 15, Bulwark 23 -> 23, Slagbinder 24 -> 22). The fast gate's 6 seeds then read
the Bulwark boss 57 s and the Lumen door guard 47 s (24-seed medians 67 and 38 s), so the Glarewell's five baseline cells
were refreshed with `UPDATE=1 PLACES=glarewell`; gate pass. Never-lose Glarewell boss kill: pass.

Open: the Duskblade is the one class below main at the Glarewell (t7 15/24 vs 21/24 on 24 seeds); its losses are the door
guard's Lens and Shades and the boss. If a later check finds it under the 60% floor, a Duskblade boss share or a smaller
escort for the Glarewell (`TWO_FIGHT_TUNE.escort`) is the knob.

## F3: the Coldmarrow (batch F, 21 Dec 2026)

- **The map:** the Coldmarrow joins `TWO_FIGHTS`: R0, R3 (B, the trash room with its job), R5 (E, the door guard and its
  escort), then the Banked Queen. The trash room A and the named fight C are gone from the run.
- **Per-place tuning** (`TWO_FIGHT_TUNE.coldmarrow`): the Glarewell's set without `visitB` (the Coldmarrow's visitors,
  Hounds and Spouts, stay in the door guard's escort).
  - `sparks: 2`: with one (first try, TWO_FIGHTS alone), heroes met the Banked Queen at level 4 (main 5), wins t4/10/13 fell
    160 -> 153 of 180 and 13 runs died in a room (main 17).
  - `escortSkip: ['dimhorn']`: in that first try the Dimhorn (the place's twist, a charging brute) came with the escort, and
    4 of the 13 room deaths (Lumen, Slagbinder) were at the door guard with a Dimhorn in it.
  - `heal: 0.6` and `guardRare`: as the Glarewell (no room between B and the guard; no named fight on the path to drop gear).
    Not measured one by one: with 2 Sparks alone wins were 175/180, but the gate cell's Bulwark and Lumen bosses ran 91 and
    101 s; with the whole set every gate boss was 73-81 s.
- **Boss shares:** unchanged.

Measured (geared heroes, average skill, Omens rotated, seeds 1-12; probe project files
horders/design/fewer-fights-21dec/glarewell/gwrun.ts with D=coldmarrow). Median seconds from the start to the boss, main ->
this change, and the boss fight (average) main -> this change:

| Class | to boss t4 | t10 | t13 | boss fight t4 / t10 / t13 |
|---|---|---|---|---|
| Bulwark | 73 -> 47 | 85 -> 51 | 97 -> 55 | 52 -> 64 / 73 -> 79 / 74 -> 78 |
| Duskblade | 74 -> 45 | 91 -> 52 | 89 -> 53 | 69 -> 67 / 80 -> 87 / 97 -> 102 |
| Emberwright | 87 -> 52 | 104 -> 57 | 99 -> 58 | 99 -> 96 / 72 -> 80 / 71 -> 72 |
| Lumen | 91 -> 54 | 114 -> 65 | 113 -> 60 | 77 -> 78 / 83 -> 94 / 112 -> 101 |
| Slagbinder | 82 -> 53 | 96 -> 60 | 97 -> 57 | 70 -> 79 / 89 -> 80 / 72 -> 71 |

Wins t4/10/13 (180 runs): main 160 (17 room deaths), this change 177 (1 room death). Gate cell (`CHECK=1 PLACES=coldmarrow`,
t10, seeds 1-6): main wins 23/30, bosses Ember 55, Dusk 91, Bul 92, Lumen 131 (Lumen 2/6, under the floor), Slag 68 s;
this change wins 29/30, bosses 73 / 77 / 81 / 81 / 76 s. The Emberwright boss moved 55 -> 73 s (more than the 20% rule 4
allows, into the 60-90 band), so the Coldmarrow's five baseline cells were refreshed with `UPDATE=1 PLACES=coldmarrow`
(no other place's cells changed); `CHECK=1 PLACES=foundry,glarewell,coldmarrow` passes.

Open: boss fights over 90 s on the probe at t13 (Duskblade 102, Lumen 101; main 97 and 112) and t10 Lumen 94 (main 83).
Never-lose Coldmarrow is left to CI.

## F4: the Wrackline (batch F, 21 Dec 2026)

- **The map:** the Wrackline joins `TWO_FIGHTS`: R0, R3 (B, the trash room with its job), R5 (E, the door guard and its
  escort), then Aunt Ebb. The trash room A and the named fight C are gone from the run.
- **Per-place tuning** (`TWO_FIGHT_TUNE.wrackline`): the Glarewell's whole set, with the Conchblower (the place's twist)
  kept out of the escort: `sparks: 2`, `heal: 0.6`, `visitB`, `escortSkip: ['conchblower']`, `guardRare`.
  - First try (the Coldmarrow's set, visitors in the escort): wins 110/120 (main 109), but 4 of the 8 room deaths were at the
    door guard with the visitors (Kettles, `ashbuck`) in its escort, and the gate cell's Bulwark and Lumen bosses ran 100 and
    98 s. With `visitB` (the visitors join B instead): wins 112/120, 6 room deaths (main 11), 2 at the guard.
- **Boss share:** `ENTRY_BOSS.wrackline[13].cls.lumen` 0.8 -> 0.74. With 0.8 the gate cell's Lumen boss ran 108 s (main 73).
  This knob is steep on the fast gate (0.8: 108 s, 0.76: 92, 0.74: 87, 0.72: 65, 0.65: 41); 0.74 puts it at 87 s on the gate
  and 65 s on the probe (seeds 1-12, 10/12 wins, main 92 s and 10/12).

Measured (geared heroes, average skill, Omens rotated, seeds 1-8, tiers 5/10/13; probe project files
horders/design/fewer-fights-21dec/glarewell/gwrun.ts with D=wrackline). Median seconds from the start to the boss, main ->
this change, and the boss fight (average) main -> this change (Lumen t13 here is before the 0.74 share):

| Class | to boss t5 | t10 | t13 | boss fight t5 / t10 / t13 |
|---|---|---|---|---|
| Bulwark | 87 -> 49 | 101 -> 58 | 121 -> 62 | 60 -> 76 / 64 -> 66 / 77 -> 80 |
| Duskblade | 78 -> 48 | 92 -> 62 | 104 -> 62 | 91 -> 83 / 70 -> 68 / 70 -> 78 |
| Emberwright | 100 -> 53 | 108 -> 58 | 110 -> 63 | 78 -> 73 / 72 -> 72 / 77 -> 78 |
| Lumen | 110 -> 66 | 153 -> 90 | 149 -> 80 | 93 -> 91 / 74 -> 73 / 84 -> 71 |
| Slagbinder | 80 -> 50 | 105 -> 56 | 102 -> 62 | 66 -> 64 / 65 -> 63 / 66 -> 77 |

Wins t5/10/13 (120 runs): main 109 (11 room deaths), this change 112 (6 room deaths). Gate cell (`CHECK=1 PLACES=wrackline`,
t13, seeds 1-6), this change: wins 26/30, bosses Ember 90, Dusk 74, Bul 74, Lumen 87, Slag 69 s (main Ember 78). Seeds churn
on the new map, so the Wrackline's five baseline cells were refreshed with `UPDATE=1 PLACES=wrackline` (no other place's cells
changed); full `CHECK=1` passes. `tests/ebb-restless.test.ts` moved from seed 4 to 6 (seed 4's bot fight now has a Flood
Tide of 10 circles, under the test's 11).

Open: the gate's Emberwright boss sits at 90 s, the top of the band; Lumen t5 boss 91 s on the probe (main 93). Never-lose
Wrackline is left to CI.

## F5: the Hammerdeep (batch F, 21 Dec 2026, group)
The first group place. Same map as F1 (`TWO_FIGHTS`: R0, R3 (B), R5 (E), side rooms S and D optional), with what a place
without trash packs needs (`TWO_FIGHT_TUNE.hammerdeep`):

- **No trash, so B is a full pack.** The Hammerdeep's packs are its own encounters (hammerdeep-foes.md), not trash, and it
  has no job rooms. With B a plain opener (the F1 rule) the party lost most boss fights: from tier 4 its full map puts the
  named gate on the path, and the Anvil Guards' Brute chests are free drafts for every hero. Without them each hero met the
  Iron Uncle 1-2 drafts short (Slagbinder t10, seeds 1-6: 5-8 drafts against main's 7-9).
- `namedB`: from tier 4 B stays the named gate (as on the full map); S keeps the steady fight.
- `escortFull` (new): the door guard brings route[0]'s whole pack (the dropped A) at full health, since there is no trash
  to bring. So the two fights are the Brute room and a doubled door guard.
- `sparks: 2` at the entrance, as F2/F3 (level 5 at the boss, as on main).
- **Boss share:** ENTRY_BOSS hammerdeep t4-6 hp 1.1/1.0/0.96 -> 0.85/0.78/0.75 (x0.77): with the map alone his fight ran
  84-106 s.

Measured (each lead with the party `tools/matrix.ts` gives it, average skill, Omens rotated, seeds 1-6, t4/6/10; probe
project files horders/design/fewer-fights-21dec/hammerdeep/hdrun.ts). Wins out of 90:

| Try | Wins | Boss fight (median) |
|---|---|---|
| main | 87 | t4 68-82, t6 69-95, t10 31-77 s |
| map only (1 Spark) | 28 | t4 92-175 s |
| + 2 Sparks | 46 | t4 100-130 s |
| + 2 Sparks + a bag and rare roll per room (dropped) | 48 | t4 87-133 s |
| + 2 Sparks + namedB | 64 | t4 84-106 s |
| + boss x0.77 (t4-6 only) | 55/60 at t4-6 | 66-97 s |
| **as built** (+ escortFull) | **82** | t4 71-82, t6 69-90, t10 37-87 s |

Median seconds from the start to the boss, main -> as built: t4 135-156 -> 72-77, t6 161-210 -> 75-96, t10 138-194 ->
72-95. Wins by tier, main -> as built: t4 29 -> 29, t6 29 -> 25, t10 29 -> 28 (of 30). No room deaths either way.

Gate: `CHECK=1 PLACES=hammerdeep tools/matrix.ts` passes with the baseline as it is (t4 bosses 66-82 s, wins 29/30,
named 28-39 s). Never-lose Hammerdeep is left to CI.

Open: t10 has no ENTRY_BOSS row, and the Iron Uncle there dies in 25-32 s on main (12 seeds) and 37-52 s on this change (the Slagbinder's party, no Emberwright, 87 s),
under the 60 s floor; not in the gate (it plays t4). t6 wins 25/30 vs 29 on six seeds. F6/F7 (Pressworks, Ashvents) have
no trash packs either: start from this tune.

## F6: the Pressworks (batch F, 21 Dec 2026, group)
Same as F5: `TWO_FIGHTS` gets the Pressworks and `TWO_FIGHT_TUNE.pressworks` is the Hammerdeep's set as it is
(`sparks: 2`, `namedB`, `escortFull`). So the two fights are the tier 10+ named room (B) and the door guard with the
dropped opener's whole pack round it; side rooms stay optional.

- **Boss share:** with the map alone Oskel's fight ran 92-102 s at t10 and the party lost more at him (no room deaths
  either way), so every ENTRY_BOSS pressworks row's health is x0.8 (t10-13 1, 0.75, 0.72, 0.85 /1.3 -> 0.8, 0.6, 0.576,
  0.68 /1.3; t14-16 0.75 -> 0.6). x0.9 at t13-16 only won 39/60 there (x0.8: 50/60), so one factor for every tier.

Measured (each lead with the party `tools/matrix.ts` gives it, average skill, Omens rotated, seeds 1-6, t10/13/16; probe
hdrun.ts with D=pressworks, runs in project files horders/design/fewer-fights-21dec/pressworks/). Wins out of 90:

| Try | Wins (t10 / t13 / t16) | Boss fight (median) |
|---|---|---|
| main | 74 (28 / 26 / 20) | t10 78-100, t13 55-107, t16 50-108 s |
| map + Hammerdeep tune, old share | 63 (25 / 20 / 18) | t10 92-102, t13 53-72, t16 72-115 s |
| + x0.8 t10-12, x0.9 t13-16 | t13/16 39/60 | t13 56-64, t16 65-108 s |
| **as built** (x0.8 every tier) | **76 (26 / 27 / 23)** | t10 67-77, t13 46-64, t16 58-82 s |

Median seconds from the start to the boss, main -> as built: t10 144-179 -> 79-103, t13 146-184 -> 74-92, t16 182-213 ->
93-117. Whole run t10 226-282 -> 151-180 s.

Gate: `CHECK=1 PLACES=pressworks tools/matrix.ts` passes on the old baseline (t10 Lumen lead 3/6, baseline 2/6; boss 63 s,
was 85; delve 2:42, was 4:04). Never-lose Pressworks is left to CI.

Open: t13 Oskel 46-64 s (main 55-107), under the 60 s floor for four of five leads; not in the gate (it plays t10).
Six seeds per cell, so a cell's 3/6 vs 5/6 is noise-sized.

## F7: the Ashvents (batch F, 21 Dec 2026, group)
The Hammerdeep's tune as it is (`TWO_FIGHT_TUNE.ashvents = { sparks: 2, namedB: true, escortFull: true }`): the Ashvents
has no trash packs or job rooms either, opens at tier 7 (so B is the named gate at every tier it offers, S the steady
fight), and the door guard brings route[0]'s whole pack. Boss share: every ENTRY_BOSS ashvents row (t7-16) x0.85.

Measured (each lead with the party `tools/matrix.ts` gives it, average skill, Omens rotated, seeds 1-6, t7/10/13, hero-t10
at t7 as the matrix plays it, hero-t10/13 above; probe project files horders/design/fewer-fights-21dec/ashvents/). Wins
out of 90:

| Try | Wins | Boss fight (median) |
|---|---|---|
| main | 89 | t7 72-82, t10 57-75, t13 63-74 s |
| Hammerdeep's tune, boss as main | 81 | t7 75-94, t10 53-79, t13 57-87 s |
| + boss x0.85 t7-9, x0.92 t10+ | 55/60 at t10/13 | t10 53-70, t13 57-79 s |
| **as built** (boss x0.85 every tier) | **87** | t7 58-80, t10 48-68, t13 60-69 s |

Every loss was in Cousin Fork's fight; no room deaths either way. Median seconds from the start to the boss, main -> as
built: t7 110-119 -> 54-66, t10 128-164 -> 62-82, t13 130-147 -> 68-78. Whole run 185-241 s -> 120-148 s.

Gate: `CHECK=1 PLACES=ashvents tools/matrix.ts` passes on the old baseline (t9 Lumen bot-fill cell 4/6 wins vs 3/6, boss
68 s vs 66, delve 2:11 vs 3:24). Never-lose Ashvents is left to CI.

Tests moved by the new map: tests/twofights.test.ts (the gearless solo walk uses seed 5 at the Ashvents: a level-1 hero
alone dies at the door guard on seed 3, and on 4 of seeds 1-8 of the full map too), tests/door-assist-5zn.test.ts (an
Ashvents run opens on the entrance Sparks after a tick, and seed 2268's entrance room is no longer a hall: seed 2),
tests/fork-fury.test.ts (seed 4 -> 6; its hero-t6 party is under the door's level and loses some seeds),
tests/entry-boss-party.test.ts (Ashvents rows x0.85).

Batch 16 step 5zzi (22 Dec 2026): the door guard now brings one foe of route[0]'s pack (`escortLast: 1`), not the whole
pack, because it ended most runs played by hand (fight-danger.md, "Step 5zzi").

Open: Emberwright t10 boss median 48 s and Duskblade t10 53 s (main 64 / 57), under the 60 s floor; not in the gate (it
plays t9).

## F8: the raids (batch F, 21 Dec 2026)
**The call: two fights fit a raid, so all four raids get them.** A raid's map had three fights before the boss (A an
opener, B the named gate from tier 4, C the named fight guarding the door), and its time to the boss at t12 was 86-123 s,
longer than any place after F1-F7 (the group dungeons now 54-117 s). The party arrives with four heroes, so a bigger door
fight is still a team fight; nothing about a raid needs the third room.

Built: the raids join `TWO_FIGHTS`. `genRaid` drops R1 (A): the walk is R0, R3 (B), R5 (C) and the door; S hangs off R0
(indexes 0 R0, 1 R2, 2 R3, 3 R5, 4 the door alcove; walk 2,765-3,879 on seeds 1-300, in `HALLS_GEN.twoWalk`). The door
guard (C here, not E) brings route[0]'s whole pack at full health (`escortFull`, the group dungeons' recipe), B stays the
named gate (`namedB`; raids open at tier 8+, so always). `TWO_FIGHT_TUNE` for each raid `{ sparks: 1, namedB: true,
escortFull: true }`. One Spark, not the group dungeons' two: three clears made a hero level 4 at the boss on main, and one
Spark plus two clears does too. Boss shares unchanged.

Measured (each lead with its bot party as `tools/matrix.ts` plays it, average skill, Omens rotated, hero-t13, t12, seeds
1-6; probe project files horders/design/fewer-fights-21dec/raids/). Wins out of 30 per raid:

| Try | Crucible | Hoard | Smeltery | Flue | Boss fight (median) | To the boss (median) |
|---|---|---|---|---|---|---|
| main | 27 | 30 | 21 | 29 | 58-95 s | 86-119 s |
| 2 Sparks | 29 | 30 | 25 | 29 | 47-86 s (level 5: most under 60) | 56-85 s |
| **as built** (1 Spark) | **25** | **30** | **18** | **29** | 55-85 s | 63-93 s |

Crucible and Smeltery again on seeds 7-12 (main 29 / 26, as built 30 / 27): on 12 seeds 100/120 vs main 103, so the
seeds 1-6 dip is noise-sized. No room deaths either way. Whole run ~30-40 s shorter.

Gate: `CHECK=1 PLACES=crucible,hoard,smeltery,flue tools/matrix.ts` passes on the old baseline (Lumen lead 4/6, 6/6,
4/6, 6/6 vs 5, 6, 3, 5; boss 66-72 s; named 36-44 s with the escort, was 26-34; delve 2:15-2:44, was 2:36-2:59).

Tests moved: tests/twofights.test.ts (raid maps R0, S, R3, R5, door; C the guard with its escort; the walk clears B and C),
tests/door-assist-5zn.test.ts (Flue seed 959's R3 moved with R1 gone: the push starts from R3's middle, same spot).
