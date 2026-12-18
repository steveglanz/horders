# Foes that read as stock animals, redrawn as clay (batch 14 fix 6a)

Batch 14 step 6 (docs/art/place-polish) found four foes still wearing free-kit animals against polish.md P2's material
rule (the Court's creatures are fired clay, Wick's things are iron): the Foundry's **Kettle** (a brown werewolf) and
**Ballast** (a minotaur), the Glarewell's **Inkpot** (a blue rat) and the Hammerdeep's **Anvil Guard** (a horned
bull-man). Fix 6a gives each a clay shape, one place per PR. This is the **Foundry** PR (the Kettle also turns up in the
Glarewell's and the Wrackline's trash rooms, so those change too).

No free sprite was searched again: the 12 and 15 Dec searches (memory horders-clay-shapes, docs/art/smeltery-flue-foes)
found no free kettle, diving-suit or pot creature at this size that isn't AI-made, paid or a 3D render, and the later
places' foes have been drawn in code since. So these are drawn in code by the new `tools/kit/beastsdrawn.py`, on
tools/kit/raidsdrawn.py's helpers and terms (glaze palette, top-left light, glaze sheen, 1 px ink outline, one pixel grid,
facing right), each after the body its old 2D sheet already describes (client/textures.ts drawKettle / drawBallast):

- **Kettle** (`ashbuck`, charger): a clay kettle on four stubby legs, its spout thrust forward like a horn along the lane
  it charges; rust glaze over its top half running in drips, a riveted verdigris hoop, the handle arched over its back
  with clay spines, a lid that rattles on a slit of fire, slit ember eyes and a fanged crack of a mouth. Wind-up: it rears
  back, the lid jumps and steam builds; strike: it charges head down, steam jetting off the spout. 22 frames (walk 8,
  idle 4, wind 3, atk 3, hit 2).
- **Ballast** (`ballast`, brute): a clay hulk in an iron diving shell: a round helmet with one porthole for a face (two
  ember eyes in the dark glass, verdigris rim and bolts), an air hose, a clay barrel body in verdigris hoops, a chain over
  its shoulder, iron-capped fists and lead boots. The 3D view still hangs its anchor beside it. Wind-up: both fists up;
  strike: both fists down on the floor in sparks and dust. 20 frames (walk 8, idle 4, wind 2, atk 2, hit 2).

Wired in client/hd2d/foes48.ts (kitAll of `KETTLE_CLAY_KIT` / `BALLAST_CLAY_KIT` from client/hd2d/beastsdrawn.ts). The
old `KETTLE_KIT` / `BALLAST_KIT` stay in kitsprites.ts unused (that file is only rebuilt with the packs; esbuild
drops them: a frame string of the old Kettle is not in dist/hd2d.js). The 2D look keeps its drawn sheets. docs/art/credits.md says the two packs no longer draw them.

## Checks

- `before-after-foundry.jpg`: top row step 6's shots (main), bottom row this branch, same script (`run.sh`): Foundry
  named room (Ballast), Glarewell and Wrackline trash rooms (Kettles). Each now reads as a clay or iron thing.
- Draw calls (390x844): Foundry named 63 (was 64), Glarewell trash 62, Wrackline trash 60; all under 96.
- `foundry-frames.png` (every frame, 3x) and `foundry-key-frames.png` (walk 0, idle0, wind, atk, hit0 at 6x).
- `npx tsc --noEmit -p .`, `npx vitest run` 1965/1965, `npm run build` (incl. never-lose) pass.

Left for 6a: the Glarewell's Inkpot and the Hammerdeep's Anvil Guard, one PR each, appended to beastsdrawn.py.
