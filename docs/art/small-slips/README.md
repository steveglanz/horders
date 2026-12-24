# Small slips the fresh testers named (batch 18 step 12, 24 Dec 2026)

Pictures: `before-after.jpg`. Finds: `docs/art/look-again/`.

| Find | What changed |
|---|---|
| A half-hidden sun behind "Back to town" (3 of 3) | The old hub's furnace arch no longer shows on the town's inner pages, and the sun carved in its keystone is gone. The rising embers stay |
| The villager's crate floats above their head (2) | The porter holds it against the chest, a hand on each side |
| Every raft is one disc with two sticks (2) | Three makes: roped boards, lashed logs, a ship's hatch cover. All fill the same circle, because standing in it is what keeps you safe. The wake is broken foam, not two straight lines |
| Rafts on a dry wooden floor, "wood on wood" (1) | The planks under a quay room's rafts are flooded (one more draw at most). Only the look: the tide works as before |
| Flame Wave and Combustion share a picture in pause (2) | In the pause list no two moves of one class share a picture, options included. The buttons still show the kind of move (Steve, 20 Dec) |
| Blurred lumps past the floor's edge (2) | No barrels, crates, coins, ice or pots between the camera and a boss room's near edge. The Wrackline's quay strip lost its amber lines, which blurred into yellow lumps |
| Set bonus lines on the end screen, small and round-cornered (from step 13) | They use the same style as in Bags |

"else." alone on a line and "Stronger stats than your worn ring, but iLvl 13 to 11" are on the reward screen and went with step 8.

**Checks.** `node tools/slips18s12.cjs <out>` (the hub page, the porter's round trip, pause for all five classes),
`PLACES=wrackline KINDS=room,boss node tools/floors18s4.cjs <out>` (rafts), `tests/slips-18s12.test.ts`. Boss rooms draw 67 to 77
of 96 with four heroes at 390x844.

**Not checked:** a real phone; the 2D look's rafts, which keep one picture but get the new wake.
