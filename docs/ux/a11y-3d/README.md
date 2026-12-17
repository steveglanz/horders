# Batch 9 step 7: accessibility pass on the 3D build (17 Dec 2026)

Tool: `tools/a11yshots.cjs` (rewritten for 3D: serves all of dist/ so the 3D view loads), then `tools/cbsim.py` for the
deuteranopia / protanopia / tritanopia sheets (`*-cbsim.png`). Phone sizes 320x568 and 390x844, deviceScaleFactor 2,
settings: Danger colours Colour-blind, Text size Large, Shake (and flashes) Off, Graphics Full. Hero: tools/heroes/matrix/emberwright/hero-t10.

- project files horders/design/batch9-step7/before/: the same tool on main d5374cd. 9 fails (`before/results.txt`).
- `after/`: the branch. 3 fails, all one cause (the 320 px buff chip), fixed, then `after-320-rerun/` (Kiln Mother + Glass Heir at 320x568): ALL PASS.
- `compare-390-*-before-after.png`: the colour-blind setting on, main left, branch right.

## Pass / fail list

| Check | Main (before) | Branch (after) |
|---|---|---|
| Colour-blind palette reaches the 3D telegraphs | FAIL: 3D always drew standard red/gold (renderer had its own hard-coded colours) | PASS (Okabe-Ito purple / yellow / sky blue, repainted on change) |
| Telegraph told by colour only | FAIL: attack and soak circles had the same hatch and dashed ring; a bloom drew exactly as an attack | PASS: attack = one hatch, bloom = cross-hatch, soak = no hatch + arrows pointing in (all palettes) |
| Foe swing wedge and your danger ring | colour-blind setting ignored | follow the palette |
| Shake Off: camera shake / boss-kill zoom | PASS (0) | PASS (0) |
| Shake Off: screen flashes (boss-kill and Glare washes, Crack, hurt and frost flashes) | FAIL: wash 0.57 at 390 (0.14 at 320), 3 CSS flashes | PASS: wash 0, no CSS flash (setting renamed "Shake and flashes"; Reduced halves the washes) |
| Large text: town, Settings, Bags, end screen | PASS | PASS |
| Large text: boss HUD line (Kiln Mother, Dowager Bellows, Glass Heir) | PASS at 390; FAIL at 320 (a long buff chip ran off the right edge) | PASS (chip wraps) |
| openingcheck with Large text + colour-blind + shake off | not run | ALL PASS at 390x844 and 320x568 |

Control: with Shake Full the same check sees shake 1.7-4.0, wash 0.33-0.57 and 3 CSS flashes, so the Off check can fail.

Not changed (noted): foes' own small white hit flash (70-80 ms, on the foe only) stays with Off. Red foe / green ally rings
still differ by colour, but also by outline, sprite and nameplate; not a telegraph, so outside this step.

In this folder: compare-390-maelra-before-after.png (colour-blind on; main left, branch right) and 320x568-kilnMother-cb-colorblind-cbsim.png (branch, as seen with three kinds of colour blindness). Every shot is in project files horders/design/batch9-step7/.
