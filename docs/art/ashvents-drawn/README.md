# The Ashvents' last four foes, drawn in code (15 Dec 2026)

teams/visuals.md item 26, part 2 (part 1 was PR #1232: Clinker and Smoker from free sprites). No free sprite fitted
Chimney Pot, Fire Screen, Firebox or Split Pot (searches in `docs/art/ashvents-clay/README.md`), so they are pixel art
drawn by `tools/kit/ashventsdrawn.py` -> `client/hd2d/ashventsdrawn.ts`, on the kit's Kiln terms: the glaze palette
(tools/kit/glaze.py: clay body, iron trim, ember only for fire, eyes and danger), light from the top left with a little
ordered dither between steps, a glaze sheen on the lit edge, ember cracks, a 1 px ink outline, facing right, and full
frame sets (walk 0-7, idle0-3, wind0-2, atk0-2 or atk0-1, hit0-1). In 3D, REGLAZE `pix` then gives them the Ashvents'
sulphur glaze like the other four, so the place reads as one set. The 2D flat view still re-glazes the old sheets.

- **Chimney Pot** (`chimneyPot`, fights as the Spout): a tall terracotta chimney pot on three stubby feet, rolled lip
  round a sooty mouth with fire in its throat, two raised bands, slit ember eyes and a cracked grin. Wind: it squats and
  the fire climbs; strike: it stretches and spits a coal out of its top in a puff of smoke.
- **Fire Screen** (`fireScreen`, fights as the Glass Warden): a three-panel folding fire screen, clay in iron frames,
  a clay mask in the arch, the middle panel pierced in a sunburst with the fire behind it, iron claw feet. It waddles
  panel to panel; for Mirror Ward it throws its wings open and a ring of glints shows the ward.
- **Firebox** (`firebox`, fights as the Crock, the big one): a squat brick firebox on four legs, domed top, iron corner
  straps, a stovepipe smoking off its back, draught holes for eyes and its iron door for a jaw over a grate of teeth.
  Ground Pound: rears up with the door gaping, then slams down in sparks and ash.
- **Split Pot** (`splitPot` / `splitPotB`, fights as the Twin Jug): one pot broken top to bottom, each half walking on
  its own with the dark inside, the fire at its heart and two eyes in the dark showing through the break. Half A keeps
  the handle, half B the pouring lip. It rears back with the break blazing, then lunges and spits embers.

Draws unchanged (Ashvents map room 1, tier 9, the whole roster spawned round the party):
- solo, 430x932: 73 / 73
- 4 heroes, 320x568: 83 / 83

Shots: `before-after.jpg` (solo, left before, right this branch), `before-after-party.jpg` (4 heroes),
`key-frames.png` (walk, idle, wind, strike, hit for each, 4x, before the 3D sulphur glaze), `contact-sheet.png` (every
frame). Re-make: `npm run build && DUNGEON=ashvents node docs/art/ashvents-drawn/shots.cjs dist <out> <tag>` (env
PARTY=1, VW/VH, TIER). Rebuild the art: `python3 -I tools/kit/ashventsdrawn.py client/hd2d/ashventsdrawn.ts <sheet.png>` (no packs needed).

Note: Steve turned down code-drawn sprites on 01 Dec ("Not close at all") and called code art "just not great looking"
on 11 Dec. These follow the kit's look closely, but if he dislikes them the swap is one line each in client/reglaze.ts
(drop `pix`), back to the re-glazed Kiln/Foundry bodies.
