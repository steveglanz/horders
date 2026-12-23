# Props that stand up (batch 18 step 2, 23 Dec 2026)

![Before and after](before-after.jpg)

Steve, 23 Dec: "Weird awkward environment details". The audit found props with height painted flat on the floor, in the middle of the fight. All 12 places were looked at again (a first room, a named-foe room, and the boss room in 10 of them; the Coldmarrow's and Wrackline's boss rooms were not shot).

| Place | Was | Now |
|---|---|---|
| Strongroom | a chest, gold and coal drawn on the floor | a built coffer, lid open, gold spilling out, a coal heap either side |
| Hammerdeep | an anvil seen from above inside a chain | an anvil on a banded oak block, a sledge leaning on it, a chain round its foot |
| Smeltery | a lava stream cut off straight at the sides | runs from a tap block (boss room: the furnace) to two iron-rimmed casting pits; moulds and sprues are solids |
| Pressworks boss | four flat press beds in the ring | two press beds on feet at the back wall |
| Flue | fallen bricks painted on the soot | solid bricks |

Left as they are, because they are flat things: the Wrackline's rafts and the floor grilles.

- **Where they stand.** Map rooms: against the far wall, clear of doorways and the wall's own props (`landmarkplace.ts`). Ring rooms: on the island. Boss rooms: two at the back wall, outside the ring (`STAND_BOSS`).
- **Pixel surface.** `solidgeo.ts` gives a part `grain` (1 iron, clay or stone, 2 oak, 3 coins). Parts without it are unchanged, so step 3 can turn it on for the Colossus's legs and the Crucible's pot.
- **Checks.** `tests/landmarkplace.test.ts` (50 maps); `node tools/standing18s2.cjs <out>` (pictures, draws); `PLACES=hoard,hammerdeep,pressworks,smeltery,flue node tools/bosshidden17s11k.cjs <out>`: 0 of 121 spots hidden in each, at most 81 draws of 96.
- **Trade-off.** The middle of the Strongroom, Hammerdeep and Pressworks boss rooms is now bare floor, so mid-fight the place shows less. The next place-naming panel should look at those three.
