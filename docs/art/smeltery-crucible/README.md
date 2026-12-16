# Smeltery and Crucible you can name (batch 6 fixes 7i and 7j, 16 Dec 2026)

The place-naming second re-run (playtesters/reports/2026-12-16-places-rerun2) had both at 0 of 4 on both shots:
the Smeltery read as the Hammerdeep (blue-grey steel floor, and the cast leg lying flat read as "an iron cannon"),
and the Crucible's cauldron read as a flat orange disc (Kiln heat, a vent).

What changed:

- **Standing landmarks** (`SOLID` and `solidMesh()` in `client/hd2d/landmarks.ts`). Low-poly solids in the place ramps,
  each face snapped to a ramp step and lit from the top left like the pixel kit, glow faces lit by a `glow` attribute.
  One instanced draw (+1 shadow pass) for a whole map or boss room.
  - **Crucible:** Grandmother Slag's pot. Iron belly with its outside wall showing, rolled lip, two ring handles, a pour
    spout with molten iron run down its outside, three stub legs, and a crust of cooled slag inside broken by bright
    cracks and bubbles. Its floor piece is now a black slag spill with a molten pool under the spout (no swirl disc).
  - **Smeltery:** the Colossus's cast-iron foot and shin stump standing in the sand mould, side on, rust toe plates and
    bands. (A whole leg standing up was tried first and read as a pillar.) Its floor piece is the mould: sand, scorch,
    pour cup and runner, sprues.
- **Where they stand.** Map rooms: 60% of the way from the middle to the back wall, facing the camera (further back sat
  in the blurred top band); on a Ring room's island, on the plinth. Boss rooms: on the west, north and east pieces; the
  south piece, between the camera and the fight, stays flat.
- **Smeltery floor warm.** New `castiron` ramp (brown-black cast iron with a rust bloom) for its floor
  (`PLACE_LOOK.smeltery`), boss floor colour, rim and ring (`PLACE_PIT.smeltery`): no more blued steel.

Draws, 4 heroes at 320x568 (budget 96): Crucible trash 63 -> 65, boss 68 -> 70; Smeltery trash 63 -> 65, boss 70 -> 72.

Shots: `before-after-trash.jpg`, `before-after-boss.jpg` (390x844, 3D, HUD hidden, the panel's set-up). Re-make with
`bash docs/art/smeltery-crucible/run.sh <dist> <outDir>`. The panel re-run (6 testers, new shuffle) judges whether
each now passes 3 of 4.
