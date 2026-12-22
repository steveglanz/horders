# Every place against the Kiln (batch 14 step 6, 18 Dec 2026)

Polish bar lines P1-P8 (docs/design/polish.md, section 3), checked on main 774bc15 for all 12 places. For each place, one
shot of a trash room (map room 1), the named room (the named gate, else pack C) and the boss room, 390x844, 3D, HUD
hidden, the Kiln as the bar.

- `sheet-solo.jpg`: Kiln, Foundry, Glarewell, Coldmarrow, Wrackline, Hammerdeep (rows), trash / named / boss (columns).
- `sheet-group-raid.jpg`: Ashvents, Pressworks, Crucible, Strongroom (hoard), Smeltery, Flue.
- `kit-foes.jpg`: close-ups of the foes that still read as stock animals or figures (see 6a below).
- `flue-before-after.jpg`: the fix in this PR (named room before, after; trash room before, after).
- Full-size shots, one row per place, the frame list per foe set and the log: project files
  `horders/design/batch14-step6/`.

Re-make: `npm run build && OUT=/tmp/pp bash docs/art/place-polish/run.sh` (about 4 minutes, 4 browsers at once).

## Fixed in this PR

**The Flue's chimney hid the fight by the boss door.** The Flue stack (fix 7p / 1d) leans back from the camera and runs up
the whole picture, so anything behind its foot is drawn under it. On the raid map the named fight (pack C, Beadle and
Crier) stands by the boss door, behind the chimney of its room: in the shot neither foe nor the hero could be seen. Now
the stacks hide while the hero is beside a foot and behind its front face, up to as far as the stack reaches back
(`FLUE_STACK.hideX`/`hideZ`, `flueStackHides` in client/hd2d/landmarks.ts; one `visible` switch, no new draw, no shader
change). The foot, its soot fan and the falling soot stay, so the room still reads as the Flue. Trash room unchanged
(hero in front of the foot). tests/flue-stack.test.ts.

## Place x line table

Pass = meets the line as the Kiln does. Draws = `hd2d.stats().calls` in these shots (390x844; 4 heroes in group places
and raids), all under the 96 bar.

| Place | P1 own look | P2 material / glaze | P3 nothing from 2D | P4 foe frames | P5 song | P7 draws (trash/named/boss) | P8 every room a fight |
|---|---|---|---|---|---|---|---|
| Kiln (bar) | pass (place naming 17 Dec) | pass | pass (batch 13 6a-6c) | Wall Crack, Sherds, Taster: no hit frame (6c) | own + boss | 71 / 67 / 70 | pass |
| Foundry | pass | **fail**: Kettle a brown wolf, Ballast an upright beast (6a) | pass | pass | own + boss | 72 / 64 / 70 | pass |
| Glarewell | pass | **fail**: plain black pillars and flat navy floor wedges (6b); Inkpots blue rats, Kettles wolves (6a) | pass | Twin Lamp, Court Seal: no idle or hit (6c) | own + boss | 64 / 67 / 66 | pass |
| Coldmarrow | pass | **fail**: two plain grey boxes and plain white posts (6b) (Rimehounds are hounds, as the Kiln's Hounds are: pass) | pass | pass | own + boss | 71 / 64 / 65 | pass |
| Wrackline | pass | **fail**: Kettles as wolves in the trash room (6a) | pass | Bilge Pot: no hit (6c) | own + boss | 62 / 56 / 61 | pass |
| Hammerdeep | pass | **fail**: plain box benches and anvils (6b); Anvil Guards are horned bull-men (6a) | pass | Andiron, Anvil Guard, Iron Uncle: no hit; Scrap Bin: no idle or hit (6c) | own + boss | 73 / 67 / 67 | pass |
| Ashvents | pass | **fail**: plain crates (6b); Cousin Fork, a red-haired snake-woman, reads as a stock figure (6a, a judgment) | pass | Smoker: no hit (6c) | borrowed (Steve's list) | 80 / 70 / 69 | pass |
| Pressworks | pass | **fail**: pale plain blocks and frames (6b) | pass | Cousin Stamp: no idle or hit (6c) | borrowed (Steve's list) | 70 / 65 / 70 | pass |
| Crucible | pass | pass | pass | Grandmother Slag (raid), Slaglings: no idle or hit (6c) | borrowed (Steve's list) | 65 / 70 / 72 | pass (shrine side room) |
| Strongroom | pass | pass | pass | pass | own + boss | 65 / 67 / 65 | pass (shrine side room) |
| Smeltery | pass | pass | pass | pass | borrowed (Steve's list) | 66 / 70 / 72 | pass (shrine side room) |
| Flue | pass | pass | pass | Furnace Regent: no idle (6c) | borrowed (Steve's list) | 69 / 70 / 80 | pass (shrine side room); named fight was hidden: **fixed here** |

How each line was checked:
- P1: the place-naming panel, last run 17 Dec (137 of 144 right, polish.md), plus these shots by hand.
- P2: these shots by hand. Foes listed in 6a are drawn by the free-sprite kit (client/hd2d/kit*.ts via `kitAll`, e.g.
  `KETTLE_KIT`, `INKPOT_KIT`, `BALLAST_KIT`, `ANVILG_KIT`, `FORK_KIT`); the Kiln's own foes were given clay
  shapes on 11-12 Dec (Crock, Urn Warden, Censer, Sherds) and the later places' trash is drawn in code as clay. The
  Kiln's Hounds are a free wolf sprite too, washed pale: so a hound drawn as a hound passes. What fails is a foe whose
  name is a clay thing drawn as an animal (the Kettle is a brown wolf, the Inkpot a blue rat) or an upright stock beast
  (Ballast, Anvil Guard).
- P3: batch 13 steps 6a-6c (PRs #1378, #1380, #1382) ported the last borrowed textures.ts pictures; their probe found none
  left in 3D. Not re-run here.
- P4: every foe set's frame names, read from the built sets (`frames.cjs` in project files). No set has a "die" frame:
  every foe dies by the clay shatter (client/feel.ts), the Kiln's too.
- P5: client/audio/tracks.ts `PLACE_SONG` / `BOSS_SONG`; the borrowed ones are all in docs/design/songs-wanted.md, which
  polish.md says doesn't fail the line.
- P6 (fight budgets) and F-lines were not measured here: CI `fight-budget` and batch 13's tier sweep own them.
- P8: every map's pack list (log): every main and side room has a pack, except the raids' shrine side room (side rooms
  optional, Steve 11 Dec).

Two Kettles (ashbuck) were in the Glarewell (tier 7) and Wrackline (tier 13) trash rooms; their encounters don't list
them, so a tier rule or Omen added them. Not traced further.

## Also seen (no line in polish.md)

Every boss, the Kiln Mother too, stands about 1 to 1.5 hero heights tall in these shots (the Kiln Mother about 70 px of
844). The vision's camera line says "a boss at least a third of the screen". polish.md has no boss-size line, so this
fails nothing; step 8's scorecard should decide whether it needs one.
